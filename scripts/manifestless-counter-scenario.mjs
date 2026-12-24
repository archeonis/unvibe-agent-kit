import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function runManifestlessCounterScenario({root,cli,installedApi = false,compiler}) {
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,"spec/counter.uv"), `module Counter
    type Command = sum Add:Int, Read:Unit end sum end type
    type Initial:point Int = 0 end type
    type Step(state:Int, cmd:Command):point product next:Int,output:Int end product =
      match cmd
        case Add(n) then record next:state+n,output:state+n end record end case
        case Read(u) then record next:state,output:state end record end case
      end match
    end type
    type Gluing(a:Int, c:Int) = a=c end type
    type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
      record abstractStates:set[0,1],concreteStates:set[0,1],commands:set[Variant("Add",1),Variant("Read",unit)] end record
    end type
    type Scope:point product kind:String,maxSteps:Int end product =
      record kind:"traces",maxSteps:1 end record
    end type
    refinement Model abstract initial Counter.Initial step Counter.Step end abstract
      concrete "../counter.mjs" gluing Counter.Gluing carrier Counter.Carrier scope Counter.Scope
    end refinement
  end module`);
  const observation = installedApi
    ? 'import { observeState } from "@archeonis/unvibe-sut-api";'
    : 'const observeState = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");';
  const implementation = `import { writeFileSync } from "node:fs";
    ${observation}
    writeFileSync("imported","yes");
    export default function createCounter() {
      return {
        [observeState]() { return 0n; },
        step(command) { return command.tag === "Add" ? command.payload : 0n; }
      };
    }
  `;
  const artifact = join(root,"counter.mjs");
  await writeFile(artifact,implementation);
  const generated = spawnSync(process.execPath,[cli,"generate-sut","--entry","spec/counter.uv","--refinement","Counter.Model"],
    {cwd:root,encoding:"utf8",timeout:60_000});
  assert.ifError(generated.error);
  assert.equal(generated.status,0,generated.stderr);
  assert.match(generated.stdout,/tag: "Add"; readonly payload: bigint/u);
  assert.match(generated.stdout,/tag: "Read"; readonly payload: undefined/u);
  assert.match(generated.stdout,/Sut extends StateObservable<State>/u);
  if (compiler) {
    await writeFile(join(root,"sut.generated.ts"),generated.stdout);
    await writeFile(join(root,"typed-counter.ts"),`import { observeState } from "@archeonis/unvibe-sut-api";
      import type { CreateSut } from "./sut.generated.js";
      const create: CreateSut = () => {
        let n = 0n;
        return { [observeState]: () => n, step(command) {
          if (command.tag === "Add") n += command.payload;
          return n;
        } };
      };
      export default create;
    `);
    const checked = spawnSync(process.execPath,[compiler,"--noEmit","--strict","--skipLibCheck",
      "--module","nodenext","--target","esnext","typed-counter.ts"],{cwd:root,encoding:"utf8",timeout:60_000});
    assert.ifError(checked.error);
    assert.equal(checked.status,0,checked.stderr+checked.stdout);
  }
  function run(status,...args) {
    const child = spawnSync(process.execPath,[cli,"verify","--json",...args],
      {cwd:root,encoding:"utf8",timeout:60_000});
    assert.ifError(child.error);
    assert.equal(child.status,status,child.stderr+child.stdout);
    return JSON.parse(child.stdout).obligations[0];
  }
  assert.deepEqual(run(0,"--list").checks.map(({key})=>key),["mbt","pbt"]);
  await assert.rejects(stat(join(root,"imported")),{ code:"ENOENT" });
  const result = run(1);
  assert.deepEqual(result.checks.map(({key})=>key),["mbt","pbt"]);
  for (const {key, result: witness} of result.checks) {
    assert.equal(witness.verdict,"refuted");
    assert.equal(witness.detail.failure,"gluing");
    assert.equal(witness.detail.trace.length,1);
    assert.equal(witness.detail.actualOutput,'["unvibe-point-v1",["int","1"]]');
    const repeat = run(1,"--seed",String(witness.detail.seed),"--path",witness.detail.path);
    assert.equal(repeat.checks.length,1);
    assert.equal(repeat.checks[0].key,key);
    assert.deepEqual(repeat.checks[0].result.detail,witness.detail);
  }
  const healthy = implementation.replace("return {","let steps = 0, count = 0n; return {")
    .replace("return 0n;", "return count;")
    .replace('return command.tag === "Add" ? command.payload : 0n;', `
      if (++steps > 1 || (command.tag !== "Add" && command.tag !== "Read") ||
          (command.tag === "Add" && command.payload !== 1n) ||
          (command.tag === "Read" && command.payload !== undefined)) {
        throw new Error("Called outside the declared carrier or scope");
      }
      if (command.tag === "Add") count += command.payload;
      return count;
    `);
  await writeFile(artifact,healthy);
  assert.deepEqual(run(1).checks.map(({key,result}) =>
    [key,result.verdict,result.basis]),[["mbt","inconclusive","empirical"],["pbt","inconclusive","empirical"]]);

}
