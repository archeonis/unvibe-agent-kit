import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const handshake = readFileSync(new URL("../packages/language/examples/handshake.uv",import.meta.url),"utf8")
  .replace(/^import "\.\.\/stdlib\/(\w+)\.uv"$/gmu,(_,name)=>`import ${name[0].toUpperCase()+name.slice(1)}.*`);

const emptyComposition = `import Behavior.*
import Composition.*
import Role.*
import Session.*
module EmptyComposition
  requires Behavior.* Composition.* Role.* Session.* end requires
  provides Graph end provides
  type Protocol:point Session.ValidSpec(Quote(Int)) =
    record id:"empty",participants:set["Client","Service"],wires:map end map,
      protocol:Variant("Seq",[]) end record
  end type
  type Machine:point Behavior.ValidMachine(Quote(Int),Quote(Unit),Quote(String),Quote(Int),Quote(Unit)) =
    record states:set[0],initial:set[0],terminal:set[0],inputLabels:set[],actions:map end map end record
  end type
  type Assignment(p:Restricted(String,x=>x in EmptyComposition.Protocol.participants)):
    point Composition.ParticipantAssignment(Quote(Int),Quote(Unit),Quote(String),Quote(Int),Quote(Unit)) =
    match Role.Project(Quote(Int),EmptyComposition.Protocol,p)
      case Ok(role) then
        let machine=Behavior.Project(Quote(Int),Quote(Unit),Quote(String),Quote(Int),Quote(Unit),EmptyComposition.Machine) in
        let abstract=Role.ToLTS(Quote(Int),role) in
        record machineId:p++".machine",refinementId:p++".refinement",machine:EmptyComposition.Machine,
          roleRefinement:record role:role,machine:machine,
            refinement:record concrete:machine,abstract:abstract,
              gluing:set[record first:0,second:set[[],[Variant("Slot","halt")]] end record],
              actions:map end map,observations:set[],inputs:set[],requiredInitial:set[],translations:set[]
            end record
          end record
        end record
      end case
    end match
  end type
  type Plan:point Composition.AssignedPlan(Quote(Int),Quote(Unit),Quote(String),Quote(Int),Quote(Unit)) =
    record session:EmptyComposition.Protocol,assignments:map "Client"->Assignment("Client"),"Service"->Assignment("Service") end map end record
  end type
  type Graph:point Behavior.ValidLTS(Quote(Composition.State(Quote(Int))),Quote(Session.Message),Quote(Int),Quote(Unit)) =
    Composition.ToLTS(Quote(Int),Quote(Unit),Quote(String),Quote(Int),Quote(Unit),EmptyComposition.Plan)
  end type
end module`;

export function runCommunicationScenario(root, verify) {
  const cases = [
    {name:"session", model:"Session.ToLTS(Quote(Int),HandshakeExample.Protocol)",
      state:"Session.Path", terminal:'s=[Variant("Slot","halt")]'},
    {name:"role", model:'match Role.Project(Quote(Int),HandshakeExample.Protocol,"Service") case Ok(role) then Role.ToLTS(Quote(Int),role) end case end match',
      state:"Role.Belief",terminal:'[Variant("Slot","halt")] in s',
      declaration:'type Receive:point Role.Label = Variant("Receive",record peer:"Client",operation:"Transfer" end record) end type'},
    {name:"composition",model:"EmptyComposition.Graph",state:"Composition.State(Quote(Int))",
      terminal:'s.control=[] or s.control=[Variant("Slot","halt")]'},
  ];
  for (const {name,model,state,terminal,declaration} of cases) {
    const target = join(root,name);
    mkdirSync(join(target,"spec"),{recursive:true});
    const write = (file,text)=>writeFileSync(join(target,file),text);
    const composed = name === "composition";
    write("spec/model.uv",composed ? emptyComposition : handshake);
    const role = name === "role";
    const label = role ? "Role.Label" : "Session.Message";
    write("spec/check.uv",`import "./model.uv"
import Behavior.*
import Session.*
import Role.*
import Composition.*
module Implementation requires Behavior.* Session.* Role.* Composition.* ${composed ? "EmptyComposition.*" : "HandshakeExample.*"} end requires
  ${declaration ?? ""}
  type Model:point Behavior.ValidLTS(Quote(${state}),Quote(${label}),Quote(Int),Quote(Unit)) = ${model} end type
  type Gluing(s:${state}, done:Bool) = (done=true and (${terminal})) or (done=false and not (${terminal})) end type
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
    const manifest = {sut,carrier:{concreteStates:[false,true]},scope:{kind:"traces",maxSteps:1}};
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
    write("program.mjs",composed ? `export function open() { return {snapshot() { return true; }, poll() {} }; }` : program);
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
    if (!composed) assert.match(readFileSync(join(target,"wire.calls"),"utf8"),role ? /^7\n/u : /^Transfer\n/u);
    if (role) assert.equal(targeted.detail.confirmed,1);
    else assert.equal(targeted.detail.targets,0);
    write("program.mjs",role ? program.replace("done = payload === 7n;","done = false;")
      : program.replace('operation:"Transfer"','operation:"Acknowledgement"'));
    const [mutant,property] = run();
    assert.equal(mutant.verdict,"refuted",JSON.stringify(mutant));
    assert.equal(mutant.detail.failure,role ? "gluing" : "event");
    if (role) assert.equal(property.verdict,"refuted");
  }
}
