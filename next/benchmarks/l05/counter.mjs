import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";
import { lowerIntegerDeclaration } from "../../packages/kernel/dist/scalar-service.mjs";
import { proveCounterInvariant } from "../../plugins/lean/counter-proof.mjs";

const mode = process.argv[2];
assert(["release","candidate"].includes(mode), "Choose release or candidate");
const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
const text = await readFile(new URL("../../spec/language/early-integration.uv",import.meta.url),"utf8");
const fixture = [{id:"early-integration.uv",text}];
const resolver = {byPath:async () => undefined,byModule:async () => []};
const id = name => JSON.stringify(["EarlyCounter",name]);
const snapshotVersion = "native-early-integration-v1";
const hash = data => createHash("sha256").update(data).digest("hex");
let nativeArtifact;

async function releaseBackend() {
    const expected = JSON.parse(await readFile(new URL("../../baseline/registry-consumer/installed-packages.json",import.meta.url)));
    const root = await realpath(process.env.UNVIBE_BASELINE_CONSUMER);
    const lock = await readFile(join(root,"package-lock.json"));
    assert.equal(hash(lock),expected.lockSha256);
    const key = "node_modules/@archeonis/unvibe-language";
    const version = expected.installedUnvibe["@archeonis/unvibe-language"].version;
    const entry = JSON.parse(lock).packages[key];
    assert.equal(entry.version,version);
    assert.equal(entry.integrity,expected.installedUnvibe["@archeonis/unvibe-language"].integrity);
    const installed = join(root,key);
    assert.equal(await realpath(installed),installed);
    const manifest = JSON.parse(await readFile(join(installed,"package.json")));
    assert.equal(manifest.version,version);
    const {loadSpecificationFromSources,compileDeclaration} = await import(pathToFileURL(join(installed,manifest.exports["."].import)));
    return {
        version,
        load:() => loadSpecificationFromSources(fixture,resolver),
        async open(model) {
            const advance = compileDeclaration(model,id("Advance"));
            assert.equal(advance.kind,"formed");
            return {
                async step(number) { return advance.point([number]).value; },
                async close() {},
            };
        },
    };
}

function candidateBackend() {
    assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN");
    return {
        version:snapshotVersion,
        async load() {
            const linked = await linkSources(fixture,resolver,{semanticsVersion:snapshotVersion});
            assert.equal(linked.status,"linked");
            return linked.snapshot;
        },
        async open(model) {
            const service = await createLeanScalarService({toolchainRoot});
            const query = value => service.evaluate(model,{
                kind:"point",args:[value],symbol:{snapshot:model.view.model.snapshot,symbol:id("Advance")},
            });
            return {
                query,
                async step(number) {
                    const outcome = await query(number);
                    assert.equal(outcome.result.kind,"point",JSON.stringify(outcome));
                    if (process.env.UNVIBE_LEAN_NATIVE_MANIFEST) {
                        assert.equal(outcome.provenance?.nativeManifest,process.env.UNVIBE_LEAN_NATIVE_MANIFEST_SHA256);
                        assert.match(outcome.provenance?.nativeBinary,/^[a-f0-9]{64}$/u);
                        nativeArtifact ??= {manifestSha256:outcome.provenance.nativeManifest,
                            workerSha256:outcome.provenance.nativeBinary};
                    }
                    return BigInt(outcome.result.value[1]);
                },
                close:service.close,
            };
        },
    };
}

const backend = mode === "release" ? await releaseBackend() : candidateBackend();
const coldMs = [], modelLoadMs = [], warmMs = [];
for (let sample=0; sample<7; sample++) {
    const start = performance.now();
    const model = await backend.load();
    modelLoadMs.push(performance.now()-start);
    const route = await backend.open(model);
    try {
        assert.equal(await route.step(0n),1n);
        coldMs.push(performance.now()-start);
    } finally { await route.close(); }
}
const model = await backend.load();
const route = await backend.open(model);
let steadyMs, cancellation;
try {
    for (let warmup=0; warmup<9; warmup++) {
        const input = BigInt(warmup%3);
        assert.equal(await route.step(input),input<2n ? input+1n : input);
    }
    const startBatch = performance.now();
    for (let i=0; i<36; i++) {
        const input = BigInt(i%3);
        const start = performance.now();
        assert.equal(await route.step(input),input<2n ? input+1n : input);
        warmMs.push(performance.now()-start);
    }
    steadyMs = performance.now()-startBatch;
} finally { await route.close(); }

let proofYield = {notComparable:"The released induction translation does not lower a conditional integer transition."};
cancellation = {notComparable:"The released synchronous scalar operation has no live worker to cancel or restart."};
if (mode === "candidate") {
    const service = await createLeanScalarService({toolchainRoot});
    try {
        const request = {kind:"point",args:[0n],symbol:{snapshot:model.view.model.snapshot,symbol:id("Advance")}};
        const abort = new AbortController();
        const started = performance.now();
        const pending = service.evaluate(model,request,{signal:abort.signal});
        setImmediate(() => abort.abort());
        const cancelled = await pending;
        const cancelledMs = performance.now()-started;
        assert.equal(cancelled.result.diagnostic,"cancelled");
        const beginRecovery = performance.now();
        const recovered = await service.evaluate(model,{...request,args:[1n]});
        assert.deepEqual(recovered.result,{kind:"point",value:["int","2"]});
        cancellation = {cancelledMs,recoveryMs:performance.now()-beginRecovery};
    } finally { await service.close(); }
    const lower = (name,arity) => lowerIntegerDeclaration(model,id(name),arity);
    const proofInputs = {toolchainRoot,initial:lower("Initial",0),invariant:lower("Safe",1)};
    const attempts = [];
    for (const name of ["Advance","MutatedAdvance"]) {
        const started = performance.now();
        const outcome = await proveCounterInvariant({...proofInputs,advance:lower(name,1)});
        attempts.push({name,kind:outcome.kind,ms:performance.now()-started});
    }
    assert.deepEqual(attempts.map(({kind}) => kind),["checked-proof","open"]);
    proofYield = {budgetMsPerLeanInvocation:25000,attempts,checked:1};
}
console.log(JSON.stringify({mode,version:backend.version,fixtureSha256:hash(text),node:process.version,
    coldMs,modelLoadMs,warmMs,steadyMs,evaluations:36,transitions:36,proofYield,cancellation,
    manualWorkloadInvocations:1,nativeArtifact}));
