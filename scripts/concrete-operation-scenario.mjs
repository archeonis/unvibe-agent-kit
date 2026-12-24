import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function runConcreteOperationScenario({root,verify}) {
  const spec = join(root,"spec");
  await mkdir(spec,{recursive:true});
  const implementation = `import { appendFileSync } from "node:fs";
    import { increment } from "./math.mjs";
    export default function next(n) { appendFileSync("calls",String(n)+"\\n"); return n+increment; }`;
  const specification = `module Next
    type Allowed = Restricted(Int, n => n >= 0 and n <= 2) end type
    type Inputs: point Set(Allowed) = set[0,1,2] end type
    type Expected(n: Allowed): point Int = n+1 end type
    type Scope:point product kind:String,runs:Int end product = record kind:"inputs",runs:10 end record end type
    refinement IsSuccessor abstract operation Next.Expected end abstract
      concrete "../next.mjs" carrier Next.Inputs scope Next.Scope end refinement
  end module`;
  await writeFile(join(spec,"next.uv"),specification);
  const artifact = join(root,"next.mjs");
  const dependency = join(root,"math.mjs");
  await writeFile(artifact,implementation);
  await writeFile(dependency,"export const increment = 1n;");
  function run(...args) {
    const result = verify(...args);
    assert.ifError(result.error);
    assert.equal(result.status,args.includes("--list") ? 0 : 1,result.stdout+result.stderr);
    return JSON.parse(result.stdout);
  }
  assert.equal(run("--list").obligations[0].checks[0].key,"pbt");
  await assert.rejects(readFile(join(root,"calls")),{code:"ENOENT"});
  const acceptedRun = run();
  assert.ok(acceptedRun.obligations,JSON.stringify(acceptedRun));
  const positive = acceptedRun.obligations[0];
  assert.equal(positive.assessment,"open");
  assert.equal(positive.checks[0].result.basis,"empirical",JSON.stringify(positive.checks[0].result));
  const calls = await readFile(join(root,"calls"),"utf8");
  assert.deepEqual(new Set(calls.trim().split("\n")),new Set(["0","1","2"]));
  await writeFile(dependency,"export const increment = 2n;");
  assert.equal(run("--list").obligations[0].checks[0].freshness,"stale");
  const negative = run().obligations[0].checks[0].result;
  assert.equal(negative.verdict,"refuted");
  assert.equal(negative.detail.replayed,true);
  const args = ["--seed",String(negative.detail.seed)];
  if (negative.detail.path) args.push("--path",negative.detail.path);
  const replay = run(...args).obligations[0].checks[0].result;
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual(replay.detail.args,negative.detail.args);
  assert.deepEqual(replay.detail.case,negative.detail.case);
  const before = await readFile(join(root,"calls"),"utf8");
  await writeFile(join(spec,"next.uv"),specification.replace("Set(Allowed) = set[0,1,2]","Set(Int) = set[3]"));
  const rejected = run().obligations[0].checks[0].result;
  assert.equal(rejected.verdict,"inconclusive");
  assert.match(rejected.reason,/inputs not admitted by Next.Expected/u);
  assert.equal(await readFile(join(root,"calls"),"utf8"),before);
}
