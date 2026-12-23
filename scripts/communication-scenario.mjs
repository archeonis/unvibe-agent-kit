import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const composedProgram = `import {appendFileSync} from "node:fs";
export function open() {
  let client = 0n, service = 0n, pending = true;
  const snapshot = () => ({client,service});
  const submit = () => { client = 1n; return 7n; };
  const accept = (payload) => {
    if (payload !== 7n) throw new RangeError("Unexpected transfer payload");
    service = 1n;
  };
  appendFileSync("wire.calls","open "+client+","+service+"\\n");
  return {snapshot, poll() {
    if (!pending) return undefined;
    pending = false;
    const payload = submit();
    accept(payload);
    appendFileSync("wire.calls","Transfer "+payload+" "+client+","+service+"\\n");
    return {label:{sender:"Client",receiver:"Service",operation:"Transfer"},input:payload,output:undefined};
  }};
}`;

export function runCommunicationScenario(root, verify, example = new URL("../packages/language/examples/handshake.uv",import.meta.url)) {
  const handshake = readFileSync(example,"utf8")
    .replace(/^import "\.\.\/stdlib\/(\w+)\.uv"$/gmu,(_,name)=>`import ${name[0].toUpperCase()+name.slice(1)}.*`);
  const cases = [
    {name:"session", model:"Session.ToLTS(Quote(Int),HandshakeExample.Protocol)",
      state:"Session.Path", terminal:'s=[Variant("Slot","halt")]'},
    {name:"role", model:'match Role.Project(Quote(Int),HandshakeExample.Protocol,"Service") case Ok(role) then Role.ToLTS(Quote(Int),role) end case end match',
      state:"Role.Belief",terminal:'[Variant("Slot","halt")] in s',
      declaration:'type Receive:point Role.Label = Variant("Receive",record peer:"Client",operation:"Transfer" end record) end type'},
    {name:"composition",model:"HandshakeExample.Graph",state:"Composition.State(Quote(Int))"},
  ];
  for (const {name,model,state,terminal,declaration} of cases) {
    const target = join(root,name);
    mkdirSync(join(target,"spec"),{recursive:true});
    const write = (file,text)=>writeFileSync(join(target,file),text);
    const composed = name === "composition";
    write("spec/model.uv",handshake);
    const role = name === "role";
    const label = role ? "Role.Label" : "Session.Message";
    write("spec/check.uv",`import "./model.uv"
import Behavior.*
import Session.*
import Role.*
import Composition.*
module Implementation requires Behavior.* Session.* Role.* Composition.* HandshakeExample.* end requires
  ${declaration ?? ""}
  type Model:point Behavior.ValidLTS(Quote(${state}),Quote(${label}),Quote(Int),Quote(Unit)) = ${model} end type
  ${composed ? `type Gluing(s:${state}, actual:product client:Int,service:Int end product) =
    s.endpoints["Client"].machine=actual.client and s.endpoints["Service"].machine=actual.service end type`
    : `type Gluing(s:${state}, done:Bool) = (done=true and (${terminal})) or (done=false and not (${terminal})) end type`}
  refinement Protocol abstract behavior Implementation.Model end abstract
    concrete "../binding.concrete.json" gluing Implementation.Gluing end refinement
end module`);
    const program = role ? `import {appendFileSync} from "node:fs";
export function open() {
  let done = false;
  return {snapshot() { return done; }, receive(payload) {
    appendFileSync("wire.calls",String(payload)+"\\n");
    done = payload === 7n;
  }};
}` : `import {appendFileSync} from "node:fs";
export function open() {
  let done = false;
  return {snapshot() { return done; }, poll() {
    if (done) return undefined;
    done = true;
    appendFileSync("wire.calls","Transfer\\n");
    return {label:{sender:"Client",receiver:"Service",operation:"Transfer"},input:7n,output:undefined};
  }};
}`;
    const sut = {kind:"node",artifact:"./program.mjs",symbol:"open",readState:{method:"snapshot"},
      commands:role ? {Receive:{method:"receive",args:"payload",label:{declaration:"Implementation.Receive"}}} : {},
      ...(role ? {} : {poll:{method:"poll"}})};
    const concreteStates = composed ? [0,1].flatMap((client)=>[0,1].map((service)=>({client,service}))) : [false,true];
    const manifest = {sut,carrier:{concreteStates},scope:{kind:"traces",maxSteps:1}};
    const withCarrier = {...manifest,scope:{...manifest.scope,evaluationCarrier:[7]}};
    write("binding.concrete.json",JSON.stringify(withCarrier));
    const run = () => {
      const child = verify(target);
      assert.ifError(child.error);
      assert.equal(child.status,1,child.stderr+child.stdout);
      const report = JSON.parse(child.stdout);
      assert.ok(report.obligations,name+": "+child.stdout+child.stderr);
      return report.obligations.find(({key})=>key === "Implementation.Protocol").checks.map(({result})=>result);
    };
    write("program.mjs",composed ? composedProgram : program);
    if (name === "session") {
      write("binding.concrete.json",JSON.stringify(manifest));
      const [incomplete] = run();
      assert.equal(incomplete.verdict,"inconclusive");
      assert.equal(incomplete.basis,"none");
      assert.match(incomplete.reason,/explicit finite carrier/u);
      assert.throws(()=>readFileSync(join(target,"wire.calls"),"utf8"),{code:"ENOENT"});
      write("binding.concrete.json",JSON.stringify(withCarrier));
    }
    const [trace,targeted] = run();
    assert.equal(trace.basis,"empirical",JSON.stringify(trace));
    assert.equal(trace.verdict,"inconclusive",name+": "+JSON.stringify(trace));
    const calls = readFileSync(join(target,"wire.calls"),"utf8");
    if (composed) assert.match(calls,/^(?:open 0,0\nTransfer 7 1,1\n)+$/u);
    else assert.match(calls,role ? /^7\n/u : /^Transfer\n/u);
    if (role) assert.equal(targeted.detail.confirmed,1);
    else assert.equal(targeted.detail.targets,0);
    if (composed) {
      write("program.mjs",composedProgram.replace("service = 1n;","return;"));
      const [wrongState] = run();
      assert.equal(wrongState.verdict,"refuted");
      assert.equal(wrongState.detail.failure,"gluing");
      assert.deepEqual(JSON.parse(wrongState.detail.observed),
        ["unvibe-point-v1",["record",[["client",["int","1"]],["service",["int","0"]]]]]);
      assert.match(readFileSync(join(target,"wire.calls"),"utf8"),/Transfer 7 1,0\n/u);
      write("program.mjs",composedProgram.replace("input:payload","input:8n"));
      const [wrongEvent] = run();
      assert.equal(wrongEvent.verdict,"refuted");
      assert.equal(wrongEvent.detail.failure,"event");
      continue;
    }
    write("program.mjs",role ? program.replace("done = payload === 7n;","done = false;")
      : program.replace('operation:"Transfer"','operation:"Acknowledgement"'));
    const [mutant,property] = run();
    assert.equal(mutant.verdict,"refuted",JSON.stringify(mutant));
    assert.equal(mutant.detail.failure,role ? "gluing" : "event");
    if (role) assert.equal(property.verdict,"refuted");
  }
}
