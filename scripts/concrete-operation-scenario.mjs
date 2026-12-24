import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function runConcreteOperationScenario({root,verify,direct = false}) {
  const spec = join(root,"spec");
  await mkdir(spec,{recursive:true});
  const implementation = `import { appendFileSync } from "node:fs";
    import { increment } from "./math.mjs";
    export ${direct ? "default " : ""}function next(n) { appendFileSync("calls",String(n)+"\\n"); return n+increment; }`;
  const manifest = {sut:{kind:"function",artifact:"../next.mjs",symbol:"next",inputs:["math.mjs"]},
    carrier:{declaration:"Next.Inputs"},scope:{kind:"inputs",runs:10}};
  if (!direct) await writeFile(join(spec,"next.concrete.json"),JSON.stringify(manifest));
  await writeFile(join(spec,"next.uv"),`module Next
    type Allowed = Restricted(Int, n => n >= 0 and n <= 2) end type
    type Inputs: point Set(Allowed) = set[0,1,2] end type
    type Expected(n: Allowed): point Int = n+1 end type
    ${direct ? 'type Scope:point product kind:String,runs:Int end product = record kind:"inputs",runs:10 end record end type' : ""}
    refinement IsSuccessor abstract operation Next.Expected end abstract
      ${direct ? 'concrete "../next.mjs" carrier Next.Inputs scope Next.Scope' : 'concrete "./next.concrete.json"'} end refinement
  end module`);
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
  if (direct) {
    const args = ["--seed",String(negative.detail.seed)];
    if (negative.detail.path) args.push("--path",negative.detail.path);
    const replay = run(...args).obligations[0].checks[0].result;
    assert.equal(replay.verdict,"refuted");
    assert.deepEqual(replay.detail.args,negative.detail.args);
    assert.deepEqual(replay.detail.case,negative.detail.case);
    return;
  }
  await writeFile(join(spec,"next.concrete.json"),JSON.stringify({...manifest,carrier:{cases:[[0],[1],[2]]}}));
  const generated = run().obligations[0].checks[0].result;
  assert.equal(generated.verdict,"refuted");
  assert.match(generated.detail.path,/^custom:/u);
  const replay = run("--seed",String(generated.detail.seed),"--path",generated.detail.path).obligations[0].checks[0].result;
  assert.equal(replay.verdict,"refuted");
  assert.deepEqual(replay.detail.args,generated.detail.args);
  const before = await readFile(join(root,"calls"),"utf8");
  await writeFile(join(spec,"next.concrete.json"),JSON.stringify({...manifest,carrier:{cases:[[3]]}}));
  assert.match(run().reason,/outside the .uv contract/u);
  assert.equal(await readFile(join(root,"calls"),"utf8"),before);
}
