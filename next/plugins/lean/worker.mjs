import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { materializeNativeWorker } from "./native-worker.mjs";
import { compileLean, pinnedToolchain, version } from "./toolchain.mjs";

const scalar = fileURLToPath(new URL("Scalar.lean", import.meta.url));
const worker = fileURLToPath(new URL("Worker.lean", import.meta.url));
export const scalarProtocol = 1;
export const scalarFragment = "unvibe-scalar-v23";
const unknown = diagnostic => ({kind:"unknown",diagnostic});
const validUnits = value => Array.isArray(value)
    && value.every(unit => Number.isInteger(unit) && unit >= 0 && unit <= 65535);

function validScalarAtom(value) {
    if (!Array.isArray(value)) return false;
    const [tag, data] = value;
    if (tag === "unit" || tag === "null") return value.length === 1;
    if (value.length !== 2) return false;
    if (tag === "int") return typeof data === "string" && /^(?:0|-?[1-9][0-9]*)$/u.test(data);
    if (tag === "bool") return typeof data === "boolean";
    return tag === "string" && validUnits(data);
}

function validCode(value,depth = 96) {
    if (!Array.isArray(value) || depth === 0) return false;
    const [tag,data] = value;
    if (tag === "empty") return value.length === 1;
    if (tag === "int-interval") return value.length === 3
        && value.slice(1).every(bound => bound === null || validScalarAtom(["int",bound]));
    if (value.length === 2) {
        if (tag === "primitive") return ["int","bool","string"].includes(data);
        if (tag === "universe") return typeof data === "string" && /^(?:0|[1-9][0-9]*)$/u.test(data);
        if (tag === "quote") return validCode(data,depth-1);
    }
    return validScalarAtom(value);
}

function validAtom(value) {
    if (Array.isArray(value) && value[0] === "code") return value.length === 2 && validCode(value[1]);
    return validScalarAtom(value);
}

function validFiniteItem(value) {
    if (!Array.isArray(value) || value[0] !== "record") return validAtom(value);
    const fields = value[1];
    return value.length === 2 && Array.isArray(fields) && fields.length === 2
        && fields.every((field,index) => Array.isArray(field) && field.length === 2
            && field[0] === ["first","second"][index] && validAtom(field[1]));
}

function validPoint(value) {
    if (Array.isArray(value) && value[0] === "list") {
        return value.length === 2 && Array.isArray(value[1]) && value[1].every(item =>
            validScalarAtom(item) && item[0] === "int" && Number(item[1]) >= 0 && Number(item[1]) <= 65535);
    }
    if (!Array.isArray(value) || value[0] !== "set") return validAtom(value);
    return value.length === 2 && Array.isArray(value[1]) && value[1].length <= 4096
        && value[1].every(validFiniteItem);
}

function validOutcome(value) {
    switch (value?.kind) {
    case "point": return validPoint(value.value);
    case "contract": {
        const {observation,satisfied,witness} = value;
        if (typeof satisfied !== "boolean") return false;
        if (observation === undefined) return satisfied ? witness === undefined : validAtom(witness);
        if (!validPoint(observation)) return false;
        if (satisfied) return witness === undefined;
        return validPoint(witness) && JSON.stringify(witness) === JSON.stringify(observation);
    }
    case "true": case "false": case "undefined": return true;
    case "invalid": return ["invalid-formation","invalid-recursion","invalid-linked-judgment","invalid-argument"].includes(value.diagnostic);
    case "unknown": return ["finite-budget","recursion-budget","linked-budget","formation-required","call-admission-required","structured-judgment-required"].includes(value.diagnostic);
    default: return false;
    }
}

function decodeRecordPoint(value,depth) {
    if (depth === 0 || !Array.isArray(value) || value.length !== 2 || !Array.isArray(value[1])) return;
    const fields = [];
    for (const field of value[1]) {
        if (!Array.isArray(field) || field.length !== 2 || !validUnits(field[0])) return;
        const label = field[0].map(unit => String.fromCharCode(unit)).join("");
        if (fields.length && fields.at(-1)[0] >= label) return;
        let point = field[1];
        if (point?.[0] === "record") point = decodeRecordPoint(point,depth-1);
        else if (!validAtom(point)) return;
        if (!point) return;
        fields.push([label,point]);
    }
    return ["record",fields];
}

function decodeOutcome(result) {
    if (result?.kind === "point" && result.value?.[0] === "record") {
        const value = decodeRecordPoint(result.value,96);
        return value && {...result,value};
    }
    if (validOutcome(result)) return result;
}

export async function openLeanScalarWorker(toolchainRoot,{
    manifestPath = process.env.UNVIBE_LEAN_NATIVE_MANIFEST,
    manifestSha256 = process.env.UNVIBE_LEAN_NATIVE_MANIFEST_SHA256,
} = {}) {
    let toolchain;
    try { toolchain = await pinnedToolchain(toolchainRoot); }
    catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
    if (!toolchain) {
        return {
            identity:undefined,
            evaluate:async () => ({result:unknown("tool-unavailable")}),
            close:async () => {},
        };
    }

    const directory = await mkdtemp(join(tmpdir(),"unvibe-scalar-"));
    let identity, native;
    try {
        const correspondence = createHash("sha256").update(await readFile(scalar)).digest("hex");
        const transport = createHash("sha256").update(await readFile(worker)).digest("hex");
        const sourceIdentity = {name:"Lean",version,fragment:scalarFragment,protocol:scalarProtocol,
            binary:toolchain.binary,runtime:toolchain.runtime,correspondence,transport};
        if (manifestPath !== undefined || manifestSha256 !== undefined) {
            native = await materializeNativeWorker({manifestPath,manifestSha256},directory,sourceIdentity);
        } else {
            await compileLean(toolchain,["--root=" + fileURLToPath(new URL(".",import.meta.url)),
                "-o",join(directory,"Scalar.olean"),scalar],directory);
        }
        identity = Object.freeze(native ? {...sourceIdentity,
            nativeManifest:native.manifestSha256,nativeBinary:native.workerSha256} : sourceIdentity);
    } catch (error) {
        await rm(directory,{force:true,recursive:true});
        throw error;
    }

    let current, tail = Promise.resolve(), sequence = 0, generation = 0, closed = false;
    function discard(state) {
        if (current === state) current = undefined;
        state.child.kill("SIGKILL");
        state.lines.close();
    }

    function start() {
        const child = spawn(native?.executable ?? toolchain.executable,native ? [] : ["--run",worker],{
            cwd:directory,stdio:["pipe","pipe","pipe"],
            env:{HOME:directory,LANG:"C",PATH:"/usr/bin:/bin",LEAN_SYSROOT:toolchain.root,LEAN_PATH:directory},
        });
        const lines = createInterface({input:child.stdout,crlfDelay:Infinity});
        const state = {child,lines,generation:++generation,pending:undefined};
        const failed = () => {
            state.pending?.finish({result:unknown("tool-failure")},true);
            if (current === state) discard(state);
        };
        child.on("error",failed);
        child.stdin.on("error",failed);
        child.on("close",failed);
        child.stderr.resume();
        lines.on("line",line => {
            if (!state.pending) return;
            let response;
            try { response = JSON.parse(line); }
            catch { failed(); return; }
            const result = decodeOutcome(response?.result);
            if (response?.protocol !== scalarProtocol || response.id !== state.pending.id
                || typeof response.cached !== "boolean" || !result) {
                failed();
                return;
            }
            state.pending.finish({result,trace:{
                worker:state.generation,reused:response.cached,
            }});
        });
        current = state;
        return state;
    }

    function dispatch(payload,signal,deadline) {
        if (closed) return {result:unknown("tool-closed")};
        if (signal?.aborted) return {result:unknown("cancelled")};
        const remaining = deadline - performance.now();
        if (remaining <= 0) return {result:unknown("timeout")};
        const id = String(++sequence);
        let request = JSON.stringify({...payload,protocol:scalarProtocol,id}) + "\n";
        if (Buffer.byteLength(request) > 131072) {
            if (payload.judgment !== "general") return {result:unknown("request-budget")};
            request = JSON.stringify({
                key:payload.key,judgment:"general",expression:null,protocol:scalarProtocol,id,
            }) + "\n";
            if (Buffer.byteLength(request) > 131072) return {result:unknown("request-budget")};
        }
        const state = current ?? start();
        return new Promise(resolve => {
            const cancel = () => finish({result:unknown("cancelled")},true);
            const timer = setTimeout(() => finish({result:unknown("timeout")},true),remaining);
            function finish(result,restart = false) {
                if (state.pending?.id !== id) return;
                state.pending = undefined;
                clearTimeout(timer);
                signal?.removeEventListener("abort",cancel);
                if (restart) discard(state);
                resolve(result);
            }
            state.pending = {id,finish};
            signal?.addEventListener("abort",cancel,{once:true});
            if (signal?.aborted) cancel();
            else state.child.stdin.write(request);
        });
    }

    return {
        identity,
        evaluate(payload,{signal,timeoutMs = 10000} = {}) {
            if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) {
                throw new RangeError("Scalar timeout must be between 1 and 30000 ms");
            }
            const deadline = performance.now() + timeoutMs;
            const result = tail.then(() => dispatch(payload,signal,deadline));
            tail = result.then(() => {},() => {});
            return result;
        },
        async close() {
            closed = true;
            if (current?.pending) current.pending.finish({result:unknown("tool-closed")},true);
            else if (current) discard(current);
            await rm(directory,{force:true,recursive:true});
        },
    };
}
