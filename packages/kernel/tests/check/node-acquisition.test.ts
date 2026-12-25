import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { stripTypeScriptTypes } from "node:module";
import { serialize } from "node:v8";
import { createNodeAcquisition, nodeBuildDigest, type NodeObservationAdapter } from "@archeonis/unvibe-verification";
import { recordPoint, unit } from "@archeonis/unvibe-language";

const digest = (text: string | Buffer) => createHash("sha256").update(text).digest("hex");
const transpile = (text: string) => stripTypeScriptTypes(text);

test("node-acquisition, pinned-build-drift and acquisition-failures", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-node-fixture-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = `import { sub } from "./dep.mjs";
export const sync = (n: bigint) => sub(n, 2n);
export const asynchronous = async (n: bigint) => sub(n, 2n);
export const wrong = (n: bigint) => n + 2n;
export function explode(): never { throw new RangeError("target failure"); }
export function throwBare(): never { throw Object.create(null); }
export function reject(code: string): never { throw { code }; }
export function wrapped(code: string): never {
  const cause = Object.assign(new Error("inner"), {code});
  throw new Error("outer", {cause});
}
export function wrappedCollection(code: string): never {
  const error = Object.assign(new Error("inner"), {code});
  throw {causes: new Map([["inner", [error]]])};
}
export function accessorField(field: string): never {
  const cause = new Error("inner");
  Object.defineProperty(cause, field, { get: () => "computed field" });
  throw new Error("outer", {cause});
}
export function inheritedAccessor(field: string): never {
  class Inner extends Error {}
  Object.defineProperty(Inner.prototype, field, { get: () => "computed field" });
  throw new Error("outer", {cause: new Inner()});
}
export function unsupportedField(): never {
  throw new Error("outer", {cause: Object.assign(new Error("inner"), {value: () => 1n})});
}
export function returnFunction() { return () => 1n; }
export function throwFunction(): never { throw () => 1n; }
export function timeout() { for (;;) {} }
export const bad = 1;
export function infrastructure() { process.exit(1); }`;
  const dependency = `export const sub = (a: bigint, b: bigint) => a - b;`;
  const out = transpile(source), dep = transpile(dependency);
  for (const [file, text] of [["entry.ts", source], ["dep.ts", dependency], ["entry.mjs", out], ["dep.mjs", dep]]) await writeFile(join(root, file), text);
  const files = {
    source: [{path: "entry.ts", digest: digest(source)}, {path: "dep.ts", digest: digest(dependency)}],
    output: [{path: "entry.mjs", digest: digest(out)}, {path: "dep.mjs", digest: digest(dep)}],
    targets: Object.fromEntries(["sync", "asynchronous", "wrong", "explode", "throwBare", "reject", "wrapped", "wrappedCollection", "accessorField", "inheritedAccessor", "unsupportedField", "returnFunction", "throwFunction", "timeout", "bad", "infrastructure"].map((target) => [target, "entry.mjs"])),
  };
  const artifact = { locator: "entry.ts", revision: "example", contentDigest: nodeBuildDigest(files) };
  let replaceObserver = false, changeOutcome = false;
  const replacementAttempts: boolean[] = [];
  const adapter: NodeObservationAdapter = {
    id: "fixture", digest: "trusted-adapter-fixture", arguments(input, context) {
      assert.deepEqual(context.artifact, artifact);
      assert.equal(context.adapter.id, "fixture");
      assert.ok(Object.isFrozen(context) && Object.isFrozen(context.artifact) && Object.isFrozen(context.adapter));
      assert.deepEqual(Object.keys(context).sort(), ["adapter", "artifact"]);
      if (replaceObserver && typeof input === "bigint") {
        replacementAttempts.push(Reflect.set(this,"observe",() => input - 2n));
      }
      return [input];
    },
    observe(input, result, context) {
      assert.deepEqual(context.artifact, artifact);
      assert.ok(Object.hasOwn(files.targets, context.adapter.target));
      if (result.kind === "target-threw") {
        if (["reject", "wrapped", "wrappedCollection"].includes(context.adapter.target)) {
          const payload = result.value.payload as {code?: unknown; cause?: {payload: {code: unknown}}; causes?: Map<string, {payload: {code: unknown}}[]>};
          const code = payload.code ?? payload.cause?.payload.code ?? payload.causes?.get("inner")?.[0]?.payload.code;
          assert.equal(typeof code,"string");
          return recordPoint({code});
        }
        const concrete = recordPoint({input, name: result.value.name, message: result.value.message});
        if (changeOutcome) Reflect.set(result,"kind","returned");
        return concrete;
      }
      assert.equal(typeof result.value, "bigint");
      return result.value;
    },
  };
  const config = { mode: "trusted-local", builds: [{root, artifact, ...files}], adapters: [adapter] } as const;
  const runtime = createNodeAcquisition(config);
  const run = (target: string, input = 10n, timeoutMs = 1000) => runtime.acquire({ artifact, adapter: { id: adapter.id, digest: adapter.digest, target }, inputs: [input], timeoutMs });
  const baselineWrong = (await run("wrong")).observations[0];
  replaceObserver = true;
  assert.deepEqual((await run("wrong")).observations[0],baselineWrong);
  assert.deepEqual(replacementAttempts,[false]);
  await fc.assert(fc.asyncProperty(fc.bigInt({min: -99n, max: 99n}), async (input) => {
    for (const target of ["sync", "asynchronous", "wrong"]) {
      const { observations: [observed] } = await run(target, input);
      assert.equal(observed.kind, "returned");
      const expected = target === "wrong" ? input + 2n : input - 2n;
      assert.equal(observed.concrete, expected);
      // Independent scalar oracle: use the expected result and the wire
      // schemas, never the acquired bytes, encoder, or receipt validator.
      const wire = (n: bigint) => JSON.stringify(["unvibe-point-v1", ["int", n.toString()]]);
      const rawDigest = digest(serialize(["returned", {payload:expected,errors:[],nullRecords:[]}]));
      const fields = ["entry.ts", "example", artifact.contentDigest, "fixture", "trusted-adapter-fixture",
        target, process.version, 0, wire(input), "returned", rawDigest, wire(expected)];
      assert.equal(observed.rawDigest, rawDigest);
      assert.equal(observed.receipt, `unvibe-node-receipt-v1:${digest(JSON.stringify(fields))}`);
    }
  }), {numRuns: 5});
  replaceObserver = false;
  const first = (await run("sync")).observations[0], second = (await run("sync")).observations[0];
  assert.ok("receipt" in first && "receipt" in second);
  assert.equal(first.receipt, second.receipt);
  const error = (await run("explode")).observations[0];
  assert.equal(error.kind, "target-threw");
  assert.deepEqual(error.concrete, recordPoint({input: 10n, name: "RangeError", message: "target failure"}));
  changeOutcome = true;
  assert.deepEqual((await run("explode")).observations[0],error);
  changeOutcome = false;
  const bare = (await run("throwBare")).observations[0];
  assert.equal(bare.kind,"target-threw");
  assert.match(bare.rawDigest,/^[0-9a-f]{64}$/);
  for (const code of ["OVERDRAWN","UNAUTHORIZED"]) {
    const {observations:[rejected]} = await runtime.acquire({artifact,adapter:{id:adapter.id,digest:adapter.digest,target:"reject"},inputs:[code]});
    assert.equal(rejected.kind,"target-threw");
    assert.deepEqual(rejected.concrete,recordPoint({code}));
  }
  for (const target of ["wrapped", "wrappedCollection"]) {
    const capture = async (input: string) => (await runtime.acquire({artifact, adapter:{id:adapter.id,digest:adapter.digest,target}, inputs:[input]})).observations[0];
    const overdrawn = await capture("OVERDRAWN"), unauthorized = await capture("UNAUTHORIZED");
    assert.equal(overdrawn.kind,"target-threw");
    assert.equal(unauthorized.kind,"target-threw");
    assert.deepEqual(overdrawn.concrete,recordPoint({code:"OVERDRAWN"}));
    assert.deepEqual(unauthorized.concrete,recordPoint({code:"UNAUTHORIZED"}));
    assert.notEqual(overdrawn.rawDigest,unauthorized.rawDigest);
    assert.deepEqual(await capture("OVERDRAWN"),overdrawn);
  }
  for (const [target,fields] of [["accessorField",["name","message","code"]],["inheritedAccessor",["name","message"]]] as const) {
    for (const input of fields) {
      const capture = async () => (await runtime.acquire({artifact,adapter:{id:adapter.id,digest:adapter.digest,target},inputs:[input]})).observations[0];
      const rejected = await capture();
      assert.deepEqual(rejected,{input,kind:"execution-fault",reason:"Raw target outcome could not be transported",targetOutcome:"target-threw",rawDigest:undefined});
      assert.deepEqual(await capture(),rejected);
    }
  }
  for (const [target,kind] of [["returnFunction","returned"],["throwFunction","target-threw"],["unsupportedField","target-threw"]] as const) {
    const observation = (await run(target)).observations[0];
    assert.equal(observation.kind,"execution-fault");
    assert.equal(observation.targetOutcome,kind);
    assert.equal(observation.rawDigest,undefined);
  }
  assert.equal((await run("timeout", 0n, 250)).observations[0].kind, "incomplete");
  assert.equal((await run("infrastructure")).observations[0].kind, "execution-fault");
  await assert.rejects(run("bad"), /not callable/);
  await assert.rejects(run("missing"), /not a trusted target/);
  await assert.rejects(runtime.acquire({artifact, adapter: {id: adapter.id, digest: "wrong", target: "sync"}, inputs: [unit]}), /Adapter identity/);
  await assert.rejects(runtime.acquire({artifact: {...artifact, revision: "wrong"}, adapter: {id: adapter.id, digest: adapter.digest, target: "sync"}, inputs: [unit]}), /revision or content/);
  for (const [file, original] of [["entry.ts", source], ["entry.mjs", out], ["dep.mjs", dep]]) {
    await writeFile(join(root, file), original + "\n// drift");
    await assert.rejects(run("sync"), /Pinned file drift/);
    await writeFile(join(root, file), original);
  }
  assert.throws(() => createNodeAcquisition({...config, mode: "untrusted"} as never), /Unsupported artifact isolation mode/);
});
