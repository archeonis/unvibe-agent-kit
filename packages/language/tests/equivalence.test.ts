import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { compareScopedDescriptors, loadModel, pointKey, resolveModelDescriptor, setPoint, unit, variantPoint, verifySelection, mapPoint, recordPoint, type Point } from "@archeonis/unvibe-language";

test("scoped-equivalence checks both directions independently of structural equality", async () => {
  const loaded = await loadModel({ roots: [{ id: "model.uv", text: `module M
    type Above(n:Int) = Restricted(Int,x=>x>=n) end type
    type Larger(n:Int) = Restricted(Int,x=>x>n) end type
    type Point(n:Int) = n end type
    type Singleton(n:Int) = Restricted(Int,x=>x=n) end type
    type Structural(n:Int) = Quote(Point(n))=Quote(Singleton(n)) end type
    type Undefined = [0][1] end type
    type AllInts = Int end type
    type AllStrings = String end type
  end module` }], resolver: { byPath: async () => undefined, byModule: async () => [] } });
  assert.equal(loaded.status, "loaded");
  const { model } = loaded;
  const operand = (name: string, n?: bigint) => ({ model, descriptor: { model: model.digest, symbol: {module: "M", name}, arguments: n === undefined ? [] : [n] } });
  fc.assert(fc.property(fc.bigInt({min: -50n, max: 50n}), fc.uniqueArray(fc.bigInt({min: -50n, max: 50n})), (n, carrier) => {
    const scope = { carrier: setPoint([n, ...carrier]) };
    const left = operand("Larger", n), right = operand("Above", n);
    assert.equal(compareScopedDescriptors({judgment: "inclusion", left, right, scope}).status, "verified");
    const reversed = compareScopedDescriptors({judgment: "inclusion", left: right, right: left, scope});
    assert.equal(reversed.status, "refuted"); assert.equal(reversed.direction, "left-only"); assert.equal(reversed.witness, n);
    const result = compareScopedDescriptors({judgment: "equivalence", left, right, scope});
    assert.equal(result.status, "refuted"); assert.equal(result.direction, "right-only"); assert.equal(result.witness, n);
    assert.deepEqual(resolveModelDescriptor(model, left.descriptor).member(result.witness), {kind: "membership", member: false});
    assert.deepEqual(resolveModelDescriptor(model, right.descriptor).member(result.witness), {kind: "membership", member: true});
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left: operand("Point", n), right: operand("Singleton", n), scope}).status, "verified");
    assert.deepEqual(resolveModelDescriptor(model, operand("Structural", n).descriptor).member(unit), {kind:"membership",member:false});
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left, right}).status, "incomplete");
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left, right, scope: {carrier: setPoint([])}}).status, "verified");
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left: operand("Undefined"), right, scope: {carrier: setPoint([])}}).status, "incomplete");
  }), {numRuns: 20});
  const left = operand("AllInts"), right = operand("AllStrings");
  const incomplete = {carrier:setPoint([]),completeness:"incomplete" as const};
  const malformed = {...incomplete,completeness:"partial"} as unknown as typeof incomplete;
  assert.equal(compareScopedDescriptors({judgment:"equivalence",left,right,scope:incomplete}).status,"incomplete");
  assert.equal(compareScopedDescriptors({judgment:"equivalence",left,right,scope:malformed}).status,"invalid");
});

test("refinement/scoped-universe-requires-catalog", async () => {
  const loaded = await loadModel({roots:[{id:"catalog.uv",text:`module M
    type Universe=U₀ end type
    type Empty=Never end type
    type IntCode=Quote(Int) end type
    type DepMap=Map(Int,k=>if k=0 then U₀ else U₁) end type
    type DepRecord=product k:Int,code:if k=0 then U₀ else U₁ end product end type
  end module`}],resolver:{byPath:async()=>undefined,byModule:async()=>[]}});
  assert.equal(loaded.status,"loaded");
  const {model} = loaded;
  const operand = (name:string) => ({model,descriptor:{model:model.digest,symbol:{module:"M",name},arguments:[]}});
  const code = resolveModelDescriptor(model,operand("IntCode").descriptor).point();
  assert.equal(code.kind,"point");
  const empty = {carrier:setPoint([])};
  const explicit = {...empty,quoteCatalogs:[{universe:0n,codes:setPoint([])}]};
  const populated = {carrier:setPoint([code.value]),quoteCatalogs:[{universe:0n,codes:setPoint([code.value])}]};
  for (const judgment of ["equivalence","inclusion"] as const) {
    const compare = (scope: typeof populated) => compareScopedDescriptors({judgment,left:operand("Universe"),right:operand("Empty"),scope});
    assert.equal(compareScopedDescriptors({judgment,left:operand("Universe"),right:operand("Empty"),scope:empty}).status,"incomplete");
    assert.equal(compare(explicit).status,"verified");
    const refuted = compare(populated);
    assert.equal(refuted.status,"refuted");
    assert.equal(refuted.witness,code.value);
    assert.equal(refuted.direction,"left-only");
    for (const [name,value] of [["DepMap",mapPoint([[0n,code.value]])],["DepRecord",recordPoint({k:0n,code:code.value})]] as const) {
      const left = operand(name), carrier = setPoint([code.value,value]);
      assert.deepEqual(resolveModelDescriptor(model,left.descriptor).member(value),{kind:"membership",member:true});
      assert.equal(compareScopedDescriptors({judgment,left,right:left,scope:{carrier}}).status,"incomplete");
      assert.equal(compareScopedDescriptors({judgment,left,right:left,scope:{carrier,quoteCatalogs:populated.quoteCatalogs}}).status,"verified");
    }
  }
});

test("refinement/scoped-quotation-preserves-prerequisites", async () => {
  const source = `module M
    type Chain=recursive X . sum End:Unit, Next:X end sum end type
    type Count(base:Int,n:Chain):point Restricted(Int,i=>i>0) = match n
      case End then base end case case Next(tail) then 1+Count(base,tail) end case end match end type
    type Direct(base:Int,n:Chain): Int=Restricted(Int,i=>i=Count(base,n)) end type
    type AllInts=Int end type
    type Mixed(base:Int,n:Chain)=Restricted(Int,i=>if i=1 then i=Count(base,n) else Unit) end type
    type Capture(base:Int,n:Chain)=Quote(Direct(base,n)) end type
    type Decode(code:U₀)=El(code) end type
    type Singleton(value:Int)=value end type
    type ScopedCount(n:Chain):point Restricted(Int,i=>i+1 in Members(Int)) = match n
      case End then 0 end case case Next(tail) then 1+ScopedCount(tail) end case end match end type
    type ScopedCapture(n:Chain)=Quote(Restricted(Int,i=>i=ScopedCount(n))) end type
    type ScopedDirect(n:Chain)=Restricted(Int,i=>i=ScopedCount(n)) end type
  end module`;
  const load = (text: string) => loadModel({roots:[{id:"premises.uv",text}],resolver:{byPath:async()=>undefined,byModule:async()=>[]}});
  const loaded = await load(source);
  const revised = await load(source.replace("case End then base end case", "case End then 0 end case"));
  assert.equal(loaded.status,"loaded");
  assert.equal(revised.status,"loaded");
  const {model} = loaded;
  const operandFor = (model: typeof loaded.model, name:string, ...args:Point[]) => ({model,descriptor:{model:model.digest,symbol:{module:"M",name},arguments:args}});
  const operand = (name:string, ...args:Point[]) => operandFor(model,name,...args);
  const argument = variantPoint("Next",variantPoint("End",unit));
  const scope = {carrier:setPoint([1n,2n])};
  const singletonScope = {carrier:setPoint([1n])};
  for (const base of [0n,1n]) {
    const selected = verifySelection(model.specification,{target:"M.Direct",judgment:"inclusion-contract",args:[base,argument],scope:singletonScope});
    const inclusion = compareScopedDescriptors({judgment:"inclusion",left:operand("Direct",base,argument),right:operand("AllInts"),scope:singletonScope});
    assert.equal(selected.status,base === 0n ? "incomplete" : "verified");
    assert.equal(inclusion.status,selected.status);
    if (inclusion.status === "verified") assert.deepEqual(inclusion.prerequisites,selected.prerequisites);
    const capture = resolveModelDescriptor(model,operand("Capture",base,argument).descriptor).point();
    assert.equal(capture.kind,"point");
    for (const judgment of ["equivalence","inclusion"] as const) {
      const right = operand("Singleton",base+1n);
      const direct = compareScopedDescriptors({judgment,left:operand("Direct",base,argument),right,scope});
      const decoded = compareScopedDescriptors({judgment,left:operand("Decode",capture.value),right,scope});
      assert.equal(direct.status,base === 0n ? "incomplete" : "verified");
      if (direct.status === "verified") assert.equal(direct.prerequisites.length,1);
      assert.deepEqual(decoded,direct);
    }
  }
  const refuted = compareScopedDescriptors({judgment:"inclusion",left:operand("Mixed",0n,argument),right:operand("Singleton",1n),scope});
  assert.equal(refuted.status,"refuted");
  assert.equal(refuted.witness,2n);
  const original = resolveModelDescriptor(model,operand("Capture",1n,argument).descriptor,scope).point();
  assert.equal(original.kind,"point");
  const fresh = resolveModelDescriptor(revised.model,operandFor(revised.model,"Capture",1n,argument).descriptor,scope).point();
  assert.equal(fresh.kind,"point");
  for (const judgment of ["equivalence","inclusion"] as const) {
    for (const quote of [fresh.value, original.value]) {
      const left = operandFor(revised.model,"Decode",quote);
      assert.equal(compareScopedDescriptors({judgment,left,right:operand("Singleton",2n),scope}).status,"incomplete");
    }
  }
  const captureScope = {carrier:setPoint([1n])}, comparisonScope = {carrier:setPoint([2n])};
  const captureUnder = (scope: typeof captureScope) => {
    const quote = resolveModelDescriptor(model,operand("ScopedCapture",argument).descriptor,scope).point();
    assert.equal(quote.kind,"point");
    return quote.value;
  };
  const first = captureUnder(captureScope), second = captureUnder(comparisonScope);
  for (const judgment of ["equivalence","inclusion"] as const) {
    const compare = (left: ReturnType<typeof operand>, scope: typeof captureScope) => compareScopedDescriptors({judgment,left,right:operand("Singleton",1n),scope});
    assert.equal(compare(operand("ScopedDirect",argument),comparisonScope).status,"incomplete");
    assert.equal(compare(operand("Decode",second),comparisonScope).status,"incomplete");
    assert.equal(compare(operand("Decode",first),comparisonScope).status,"incomplete");
    const valid = compare(operand("Decode",first),captureScope);
    assert.equal(valid.status,"verified");
    assert.equal(valid.prerequisites.length,1);
  }
  assert.notEqual(pointKey(first),pointKey(second));
});
