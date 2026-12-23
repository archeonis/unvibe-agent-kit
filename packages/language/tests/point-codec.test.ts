import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { compileDeclaration, decodePoint, encodePoint, identifyScope, listPoint, loadModel, mapPoint, pointsEqual, recordPoint, resolveModelDescriptor, setPoint, unit, variantPoint, verifySelection, type Point } from "@archeonis/unvibe-language";

test("point-roundtrip: exact UTF-16 and canonical unordered structures", () => {
  const text = fc.array(fc.integer({ min: 0, max: 65535 }), { maxLength: 16 }).map((xs) => String.fromCharCode(...xs));
  fc.assert(fc.property(text, fc.bigInt(), fc.array(fc.integer(), { maxLength: 12 }), (s, n, numbers) => {
    const list = numbers.map(BigInt);
    const value = recordPoint({ other: listPoint(list), data: mapPoint([[s, n], [unit, variantPoint("value", setPoint(list))]]) });
    const reordered = recordPoint({ data: mapPoint([[unit, variantPoint("value", setPoint([...list].reverse()))], [s, n]]), other: listPoint(list) });
    const encoded = encodePoint(value);
    assert.equal(encoded, encodePoint(reordered));
    assert.ok(pointsEqual(decodePoint(encoded), value));
    if (list.length > 1 && list[0] !== list[1]) assert.notEqual(encodePoint(listPoint(list)), encodePoint(listPoint([list[1], list[0], ...list.slice(2)])));
  }));
});

test("point-invalid: transport rejects malformed tags, lossy integers and duplicate decoded keys", () => {
  const malformed: unknown[] = [["int", 9007199254740993], ["int", "01"], ["int", "-0"], ["variant", 1, ["unit"]],
    ["record", [["name", ["null"]], ["name", ["unit"]]]],
    ["map", [[["set", [["int", "1"], ["int", "2"]]], ["unit"]], [["set", [["int", "2"], ["int", "1"]]], ["unit"]]]],
    ["unknown", "value"], ["unit", "extra"]];
  for (const raw of malformed) assert.throws(() => decodePoint(JSON.stringify(["unvibe-point-v1", raw])));
  assert.throws(() => decodePoint(JSON.stringify(["unknown-version", ["unit"]])));
});

test("scope-identity and portable quote admission are independent of actual membership", async () => {
  const resolver = { byPath: async () => undefined, byModule: async () => [] };
  const load = (text: string) => loadModel({ roots: [{ id: "main.uv", text }], resolver });
  const source = `module M type Exact(n:Int) = n end type type IntCode = Int end type type Low = U₀ end type type Code:point U₀ = Quote(Int) end type type Options = sum Yes:Int end sum end type type Scoped = Quote(Restricted(Int,n=>n in Members(Int))) end type type Decode(code:U₀) = El(code) end type
    type CaptureUnits(s:String)=Quote(Restricted(Int,n=>s in Members(String))) end type
    type OtherInt=Int end type
    type KeepCode(code:U₀):point product value:U₀ end product = record value:code end record end type
    type KeepBoth(a:U₀,b:U₀):point List(product value:U₀ end product) = [KeepCode(a),KeepCode(b)] end type
    type Normal(s:Set(U₀)) = s union set[] end type
    type Filter(s:Set(U₀)) = (s intersection s) difference set[] end type
    type Wrap(s:Set(product code:U₀ end product)) = s union set[] end type
    type CountCodes(n:Int) = cardinality(Members(U₀)) = n end type
    type CountRestricted(n:Int) = cardinality(Members(Restricted(U₀,c=>Unit))) = n end type
    type UniverseInclusion:U₀ = U₀ end type
    type DepMap=Map(Int,k=>if k=0 then U₀ else U₁) end type
    type DepRecord=product k:Int,code:if k=0 then U₀ else U₁ end product end type
    type MapMembers = cardinality(Members(DepMap))=1 end type
    type RecordMembers = cardinality(Members(DepRecord))=1 end type
    type MapInclusion:DepMap=DepMap end type
    type RecordInclusion:DepRecord=DepRecord end type
    end module`;
  const result = await load(source), changed = await load(source.replace("= n end type", "= n+1 end type"));
  assert.equal(result.status, "loaded"); assert.equal(changed.status, "loaded");
  const ref = (name: string, args: Point[] = []) => resolveModelDescriptor(result.model, { model: result.model.digest, symbol: { module: "M", name }, arguments: args });
  const exact = ref("Exact", [7n]), quoted = exact.quote();
  assert.equal(quoted.kind, "point");
  const bytes = encodePoint(quoted.value);
  assert.ok(pointsEqual(quoted.value, decodePoint(bytes, { models: [result.model], expected: ref("Low") })));
  assert.throws(() => decodePoint(bytes, { models: [changed.model] }), /model/);
  const tampered = JSON.parse(bytes);
  tampered[1][7] = "1";
  assert.throws(() => decodePoint(JSON.stringify(tampered), { models: [result.model] }), /rank/);
  const code = ref("Code").point();
  assert.equal(code.kind, "point");
  assert.ok(pointsEqual(decodePoint(encodePoint(code.value), { models: [result.model] }), code.value));
  const alias = ref("IntCode").quote();
  assert.equal(alias.kind,"point");
  assert.ok(pointsEqual(alias.value,code.value));
  const keepBoth = compileDeclaration(result.model.specification,JSON.stringify(["M","KeepBoth"]));
  assert.equal(keepBoth.kind,"formed");
  const distinct = keepBoth.verifyAnnotation([alias.value,code.value]);
  assert.equal(distinct.kind,"contract");
  assert.ok(distinct.satisfied && distinct.observation);
  assert.notEqual(encodePoint(alias.value),encodePoint(code.value));
  assert.equal(encodePoint(distinct.observation),encodePoint(listPoint([recordPoint({value:alias.value}),recordPoint({value:code.value})])));

  const third = ref("OtherInt").quote();
  assert.equal(third.kind,"point");
  for (const [family,wrap] of [["Normal",(point:Point)=>point], ["Filter",(point:Point)=>point],
    ["Wrap",(point:Point)=>recordPoint({code:point})]] as const) {
    const a=wrap(code.value), b=wrap(alias.value);
    const wire=encodePoint(setPoint([a,b]));
    assert.equal(wire,encodePoint(setPoint([b,a])));
    assert.equal(encodePoint(decodePoint(wire,{models:[result.model]})),wire);
    const inputs=[a,b,wrap(third.value)];
    const expected=encodePoint(setPoint(inputs));
    fc.assert(fc.property(fc.shuffledSubarray(inputs,{minLength:inputs.length,maxLength:inputs.length}), (permutation) => {
      const normalized=ref(family,[setPoint(permutation)]).point();
      assert.equal(normalized.kind,"point");
      assert.equal(encodePoint(normalized.value),expected);
    }), {numRuns:12,examples:[[inputs],[inputs.toReversed()]]});
  }
  const high = ref("Low").quote();
  assert.equal(high.kind, "point");
  assert.throws(() => decodePoint(encodePoint(high.value), { models: [result.model], expected: ref("Low") }), /admission/);
  assert.throws(() => decodePoint(encodePoint(variantPoint("No", 7n)), { expected: ref("Options") }), /admission/);
  const scope = { carrier: setPoint([1n, 2n]), provenance: "bounded fixture" };
  assert.equal(identifyScope(scope).identity, identifyScope({ ...scope, carrier: setPoint([2n, 1n]) }).identity);
  assert.notEqual(identifyScope(scope).identity, identifyScope({ ...scope, provenance: "different" }).identity);
  assert.notEqual(identifyScope(scope).identity, identifyScope({ ...scope, completeness: "incomplete" }).identity);
  for (const value of ["partial", "", null, false, 1]) {
    assert.throws(() => identifyScope({...scope,completeness:value} as unknown as typeof scope), /Invalid scope completeness/);
  }
  assert.notEqual(identifyScope({carrier: setPoint([])}).identity, identifyScope(scope).identity);
  const capture = (scope: Parameters<typeof resolveModelDescriptor>[2]) => {
    const code = resolveModelDescriptor(result.model, {model:result.model.digest,symbol:{module:"M",name:"Scoped"},arguments:[]},scope).point();
    assert.equal(code.kind,"point");
    return code.value;
  };
  const scoped = capture(scope);
  assert.ok(pointsEqual(scoped, capture({...scope,carrier:setPoint([2n,1n])})));
  assert.ok(!pointsEqual(scoped, capture({...scope,carrier:setPoint([2n])})));
  assert.ok(!pointsEqual(scoped, capture({...scope,provenance:"new provenance"})));
  const decode = (under?: typeof scope) => resolveModelDescriptor(result.model, {model:result.model.digest,
    symbol:{module:"M",name:"Decode"},arguments:[scoped]},under);
  assert.deepEqual(decode(scope).member(1n),{kind:"membership",member:true});
  assert.equal(decode({...scope,carrier:setPoint([2n])}).member(1n).kind,"incomplete");
  assert.equal(decode().member(1n).kind,"incomplete");
  assert.throws(() => encodePoint(scoped), /quote|quotation/i);
  fc.assert(fc.property(fc.uniqueArray(fc.integer({min:0xd800,max:0xdfff}), {minLength:2,maxLength:2}), ([a,b]) => {
    const capture = {carrier:setPoint([String.fromCharCode(a)])}, other = {carrier:setPoint([String.fromCharCode(b)])};
    const quoted = (scope: typeof capture) => resolveModelDescriptor(result.model,
      {model:result.model.digest,symbol:{module:"M",name:"CaptureUnits"},arguments:[String.fromCharCode(a)]},scope).point();
    const first = quoted(capture), second = quoted(other);
    assert.equal(first.kind,"point");
    assert.equal(second.kind,"point");
    const member = (code:Point, scope:typeof capture) => resolveModelDescriptor(result.model,
      {model:result.model.digest,symbol:{module:"M",name:"Decode"},arguments:[code]},scope).member(1n);
    assert.notEqual(identifyScope(capture).identity,identifyScope(other).identity);
    assert.deepEqual(member(first.value,capture),{kind:"membership",member:true});
    assert.deepEqual(member(second.value,other),{kind:"membership",member:false});
    assert.equal(member(first.value,other).kind,"incomplete");
  }), {numRuns:16,examples:[[[0xd800,0xd801]]]});
  const universe = { carrier: setPoint([quoted.value, high.value]), provenance: "bounded catalog" };
  const lowCatalog = { universe: 0n, codes: setPoint([quoted.value]) };
  const highCatalog = { universe: 1n, codes: setPoint([high.value]) };
  assert.equal(identifyScope({ ...universe, quoteCatalogs: [lowCatalog, highCatalog] }).identity,
    identifyScope({ ...universe, quoteCatalogs: [highCatalog, lowCatalog] }).identity);
  assert.notEqual(identifyScope({ ...universe, quoteCatalogs: [lowCatalog] }).identity, identifyScope(universe).identity);
  assert.throws(() => identifyScope({ ...universe, quoteCatalogs: [{...highCatalog, universe: 0n}] }), /outside its universe/);
  assert.throws(() => identifyScope({ ...universe, carrier: setPoint([]), quoteCatalogs: [lowCatalog] }), /outside its universe or the scope carrier/);
  assert.deepEqual(exact.member(7n), {kind: "membership", member: true});
  const missing = {carrier:setPoint([])};
  const empty = {...missing,quoteCatalogs:[{universe:0n,codes:setPoint([])}]};
  const populated = {carrier:setPoint([quoted.value]),quoteCatalogs:[lowCatalog]};
  for (const [scope, count, status] of [[missing,0n,"incomplete"],[empty,0n,"verified"],[populated,1n,"verified"]] as const) {
    for (const target of ["M.CountCodes","M.CountRestricted"]) {
      assert.equal(verifySelection(result.model.specification,{target,judgment:"truth",args:[count],scope}).status,status);
    }
    assert.equal(verifySelection(result.model.specification,{target:"M.UniverseInclusion",judgment:"inclusion-contract",scope}).status,status);
  }
  assert.deepEqual(ref("Low").member(quoted.value),{kind:"membership",member:true});
  for (const [descriptor, member, prefix] of [["DepMap",mapPoint([[0n,quoted.value]]),"Map"],
    ["DepRecord",recordPoint({k:0n,code:quoted.value}),"Record"]] as const) {
    const carrier = setPoint([member,quoted.value]);
    assert.deepEqual(ref(descriptor).member(member),{kind:"membership",member:true});
    const wrongLevel = {universe:1n,codes:setPoint([quoted.value])};
    for (const [scope,status] of [[{carrier},"incomplete"], [{carrier,quoteCatalogs:[wrongLevel]},"incomplete"],
      [{carrier,quoteCatalogs:[lowCatalog]},"verified"]] as const) {
      assert.equal(verifySelection(result.model.specification,{target:`M.${prefix}Members`,judgment:"truth",scope}).status,status);
      assert.equal(verifySelection(result.model.specification,{target:`M.${prefix}Inclusion`,judgment:"inclusion-contract",scope}).status,status);
    }
  }
});
