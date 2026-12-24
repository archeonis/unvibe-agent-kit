import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { checkSafetyWitness, InvalidWitness, readReachableDump, readWitness, recheckTrace } from "./witness.mjs";
import { evidence, translate, Unavailable, Unsupported } from "./translate.mjs";
import { symbolicEvidence, translateSymbolic, SymbolicUnsupported } from "./symbolic.mjs";

const exec = promisify(execFile);
const response = (result) => ({ kind: "model-check", result });
const unavailable = (reason) => response({ status: "inconclusive", reason });
export default {
  engine: { name: "TLC", version: "unconfigured" },
  run: () => unavailable("Configure the TLC JAR in the plugin setup module"),
};

export function createPlugin({ jar, sha256, version, java = "java", timeoutMs = 30_000 }) {
  const artifact = jar instanceof URL ? fileURLToPath(jar) : jar;
  if (typeof artifact !== "string" || !isAbsolute(artifact) || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/u.test(sha256) ||
      typeof version !== "string" || !version.trim() || typeof java !== "string" || !java.trim() ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300_000) {
    throw new TypeError("TLC setup needs an absolute JAR path, SHA-256, version and a valid timeout");
  }
  return {
    engine: { name: "TLC", version: version + "+sha256." + sha256 },
    async run({ kind, capability, request, host, signal }) {
      if (kind !== "model-check" || capability !== "tlc") throw new TypeError("Expected the TLC model-check capability");
      const symbolic = request.claim.kind === "behavior" && request.claim.system.kind === "symbolic";
      if (symbolic && (request.witness !== undefined || request.replay !== undefined)) {
        return response({status:"unsupported",reason:"A symbolic check uses portable path replay"});
      }
      let translated;
      try { translated = symbolic ? translateSymbolic(request,host) : translate(request,host); }
      catch (error) {
        if (error instanceof Unsupported || error instanceof SymbolicUnsupported) return response({ status: "unsupported", reason: error.message });
        if (error instanceof Unavailable) return unavailable(error.message);
        throw error;
      }
      const root = await mkdtemp(join(tmpdir(), "unvibe-tlc-"));
      try {
        const info = await stat(artifact).catch((error) => {
          if (error.code === "ENOENT") return undefined;
          throw error;
        });
        if (!info?.isFile() || info.size > 128 * 1024 * 1024) return unavailable("The configured TLC JAR is unavailable or too large");
        const bytes = await readFile(artifact);
        if (createHash("sha256").update(bytes).digest("hex") !== sha256) return unavailable("The TLC JAR does not match the configured SHA-256");
        const {graph,accepted,conditions,charge,safety,reachability,monitor} = translated;
        function checkedTrace(trace) {
          const proof = recheckTrace(graph,request.scope,request.claim,trace,accepted,conditions,charge,monitor);
          return response(reachability ? {status:"verified",witness:proof} : {status:"refuted",counterexample:proof});
        }
        const proof = request.replay ?? (request.witness === undefined ? undefined : readWitness(graph,request.witness,host));
        if (proof) {
          if (proof.kind === "trace") {
            return checkedTrace(proof);
          }
          if (!safety || proof.kind !== "closed" && proof.kind !== "reachable") {
            return response({status:"invalid",reason:"The supplied witness does not apply to this model check"});
          }
          return response({status:"verified",witness:checkSafetyWitness(graph,request.scope,proof,accepted,charge)});
        }
        await writeFile(join(root, "engine.jar"), bytes);
        await writeFile(join(root, "UnvibeModel.tla"), translated.module);
        await writeFile(join(root, "UnvibeModel.cfg"), translated.config);
        const result = await exec(java, ["-Xmx512m", "-XX:+UseParallelGC", "-cp", "engine.jar", "tlc2.TLC",
          "-workers", "1", "-noGenerateSpecTE", ...(safety ? ["-dump", "reachable"] : []), "UnvibeModel"], {
          cwd: root, timeout: timeoutMs, signal, maxBuffer: 2 * 1024 * 1024,
        }).then(({ stdout }) => ({ status: 0, stdout }), (error) => {
          if (typeof error.code === "number") return { status: error.code, stdout: error.stdout, stderr: error.stderr };
          throw error;
        });
        if (result.status === 0 && /^Model checking completed\. No error has been found\./m.test(result.stdout)) {
          if (reachability) {
            return request.scope.kind === "depth" ? unavailable("No target state was reached within the selected depth")
              : response({status:"refuted",counterexample:{kind:"absence",evidence:"The target is unreachable in the selected finite model"}});
          }
          if (safety) {
            const dump = await readFile(join(root,"reachable.dump"),"utf8");
            const origins = new Map(graph.transitions.map(({id,from}) => [id,from]));
            const states = readReachableDump(dump).map(({state,depth,edge}) =>
              ({state,depth,...(depth === 0 ? {} : {parent:origins.get(edge)})}));
            const witness = checkSafetyWitness(graph,request.scope,{kind:"reachable",states},accepted,charge);
            return response({status:"verified",witness});
          }
          return response({ status: "verified", evidence: "TLC completed the selected state-space check" });
        }
        const violated = translated.temporal ? /^Error: Temporal property Claim was violated\./m : /^Error: Invariant Claim is violated(?:\.| by the initial state)/m;
        if (result.status !== 0 && violated.test(result.stdout)) {
          if (symbolic) {
            const trace = symbolicEvidence(result.stdout,translated.states,translated.temporal);
            return response(reachability ? {status:"verified",witness:trace} : {status:"refuted",counterexample:trace});
          }
          const trace = evidence(result.stdout,translated.graph,translated.temporal);
          return reachability || monitor ? checkedTrace(trace) : response({status:"refuted",counterexample:trace});
        }
        const summary = String(result.stderr?.trim() || result.stdout).trim().split("\n").filter((line) => /error|exception/iu.test(line)).join(" ");
        return response({ status: "execution-fault", reason: "TLC did not complete the selected check: " + (summary.slice(0, 1200) || result.status) });
      } catch (error) {
        if (error instanceof InvalidWitness && (request.witness !== undefined || request.replay !== undefined)) {
          return response({status:"invalid",reason:error.message});
        }
        if (error instanceof Unavailable) return unavailable(error.message);
        if (signal?.aborted || error.killed || error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
          return unavailable("TLC exceeded its execution limit or was cancelled");
        }
        if (error.code === "ENOENT" && error.path === java) return unavailable("Java is unavailable");
        return response({ status: "execution-fault", reason: "TLC check failed: " + String(error.message).slice(0, 1200) });
      } finally { await rm(root, { force: true, recursive: true }); }
    },
  };
}
