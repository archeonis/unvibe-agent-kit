import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const specification = `module Evidence
  type Concrete = product count:Int end product end type
  type Command = sum Add:Int end sum end type
  type Init:point Int = 0 end type
  type Step(state:Int, cmd:Command):point product next:Int,output:Int end product =
    match cmd case Add(n) then record next:state+n,output:n end record end case end match
  end type
  type Strict(a:Int,c:Concrete) = a=c.count end type
  type Lossy(a:Int,c:Concrete) = a=a and c.count=c.count end type
  type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Concrete),commands:Set(Command) end product =
    record abstractStates:set[0,1],concreteStates:set[record count:0 end record,record count:1 end record],
      commands:set[Variant("Add",1)] end record
  end type
  type TraceScope:point product kind:String,runs:Int,maxSteps:Int end product =
    record kind:"traces",runs:4,maxSteps:1 end record
  end type
  type Data:point product carrier:Set(Int),maxSteps:Int,traces:Set(product state:Int,setup:product value:Int end product,commands:List(Command) end product) end product =
    record carrier:set[0,1],maxSteps:1,traces:set[record state:0,setup:record value:41 end record,
      commands:[Variant("Add",1)] end record] end record
  end type
  refinement Exact abstract initial Evidence.Init step Evidence.Step end abstract
    concrete "../machine.mjs" gluing Evidence.Strict carrier Evidence.Carrier scope Evidence.TraceScope sampling Evidence.Data
  end refinement
  refinement Approximate abstract initial Evidence.Init step Evidence.Step end abstract
    concrete "../machine.mjs" gluing Evidence.Lossy carrier Evidence.Carrier scope Evidence.TraceScope sampling Evidence.Data
  end refinement
end module`;

const artifact = `import { appendFileSync } from "node:fs";
const opener = Symbol.for("@archeonis/unvibe-sut-api/v1/open-session");
const inspect = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");
const record = value=>appendFileSync("calls.log",value+"\\n");
class InMemoryCounter {
  constructor(count) { this.count = count; }
  increment(value) { this.count += value; }
  read() { return this.count; }
}
export default function subject() {}
subject[opener] = ({configuration,host})=>{
  record("open:"+configuration);
  return {
    observations:"host",
    reset(initial) {
      const [count] = initial.initialStates;
      record("reset:"+configuration+":"+count+":"+initial.setup.value);
      if (initial.kind !== "trace" || count !== 0n || initial.setup.value !== 41n) throw new Error("Reset must restore the selected data");
      let stubCount = count;
      const store = configuration === "real" ? new InMemoryCounter(count) : {
        increment(value) {stubCount += value;}, read() {return stubCount;},
      };
      return {
        ...(configuration === "missing" ? {} : {
          [inspect]() { const state=store.read(); record("state:"+state); return host.recordValue({count:state}); },
        }),
        step(command) {
          record("command:"+command.tag+":"+command.payload);
          if (configuration !== "lossy-gluing") store.increment(command.payload);
          return command.payload;
        },
      };
    },
    close() {record("close:"+configuration);},
  };
};`;

export function verifyManaged(root,cli,key,...args) {
  return verifyManagedChecks(root,cli,key,...args).find(({key})=>key === "mbt").result;
}

export function verifyManagedChecks(root,cli,key,...args) {
  const child = spawnSync(process.execPath,[cli,"verify","--root",root,"--obligation",key,"--json",...args],
    {cwd:root,encoding:"utf8",timeout:60_000});
  assert.ifError(child.error);
  assert.ok([0,1].includes(child.status),child.stderr);
  assert.ok(child.stdout.trim(),child.stderr || "Verification emitted no JSON report");
  const report = JSON.parse(child.stdout);
  assert.ok(report.obligations,JSON.stringify(report));
  const obligation = report.obligations.find(row=>row.key === key);
  assert.ok(obligation,JSON.stringify(report));
  return obligation.checks;
}

export async function auditManagedEvidence(root,cli) {
  await mkdir(join(root,"spec"),{recursive:true});
  await writeFile(join(root,"spec/evidence.uv"),specification);
  await writeFile(join(root,"machine.mjs"),artifact);
  const profiles = [
    {refinement:"Evidence.Exact",configuration:"real"},
    {refinement:"Evidence.Exact",configuration:"stub"},
    {refinement:"Evidence.Exact",configuration:"missing"},
    {refinement:"Evidence.Exact",configuration:"lossy-gluing"},
    {refinement:"Evidence.Approximate",configuration:"lossy-gluing"},
  ];
  await writeFile(join(root,"package.json"),JSON.stringify({unvibe:{sut:profiles}}));
  const log = join(root,"calls.log");
  const clear = ()=>writeFile(log,"");
  const calls = async ()=>(await readFile(log,"utf8")).trim().split("\n");
  for (const profile of ["real","stub"]) {
    await clear();
    const key = "Evidence.Exact@"+profile;
    const run = verifyManaged(root,cli,key,"--seed","83143");
    assert.equal(run.verdict,"inconclusive");
    const saved = run.detail.samplingReplay;
    assert.ok(saved.cases.length>0);
    assert.ok(saved.cases.every(row=>typeof row.initial === "string" && row.observation !== null && row.input.length===1));
    const reset = "reset:"+profile+":0:41";
    const originals = await calls();
    assert.equal(originals.filter(line=>line === reset).length, originals.filter(line=>line === "command:Add:1").length);
    await writeFile(join(root,"managed-replay.json"),JSON.stringify(saved));
    await clear();
    const replay = verifyManaged(root,cli,key,"--coverage-replay","managed-replay.json");
    assert.equal(replay.detail.replayed,true);
    assert.deepEqual(replay.detail.samplingReplay.cases,saved.cases);
    const replayed = await calls();
    assert.equal(replayed[0],"open:"+profile);
    assert.equal(replayed.at(-1),"close:"+profile);
    assert.equal(replayed.filter(line=>line === reset).length,saved.cases.length);
    assert.equal(replayed.filter(line=>line === "command:Add:1").length,saved.cases.length);
    assert.ok(replayed.includes("state:1"));
  }

  await clear();
  const missing = verifyManaged(root,cli,"Evidence.Exact@missing","--seed","83143");
  assert.equal(missing.verdict,"execution-fault");
  assert.equal(missing.basis,"none");
  assert.equal(missing.detail,undefined);
  const missingAttempt = ["open:missing","reset:missing:0:41","close:missing"];
  assert.deepEqual(await calls(),[...missingAttempt,...missingAttempt]);

  const lossy = verifyManaged(root,cli,"Evidence.Approximate@lossy-gluing","--seed","83143");
  assert.equal(lossy.verdict,"inconclusive");
  assert.equal(lossy.basis,"empirical");
  const strict = verifyManaged(root,cli,"Evidence.Exact@lossy-gluing","--seed","83143");
  assert.equal(strict.verdict,"refuted");
  assert.equal(strict.detail.failure,"gluing");
  assert.equal(strict.detail.replayed,true);
}
