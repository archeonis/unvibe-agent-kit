import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import fc from "fast-check";
import { createUnvibe, RefinementError, type RefinementDeclaration } from "@archeonis/unvibe-verification";
import { recordPoint, resolveModelDescriptor, setPoint } from "@archeonis/unvibe-language";

const source = { id: "main.uv", text: `import "./refinement.uv" import "./operation.uv"
module M requires Refinement.* Operation.* end requires
  type A = Int end type
  type C = Int end type
  type High = U₀ end type
  type Observation = Set(Int) end type
  type Scoped(n:Restricted(Int,x=>x in Members(Int))) = Int end type
  type Decoy(a:U₀,c:U₀) = Unit end type
  type Left = record domain:set[1],outcomes:set[record first:1,second:2 end record] end record end type
  type WrongLeft = record domain:set[9],outcomes:set[record first:9,second:2 end record] end record end type
  type ScopedWrongLeft(n:Restricted(Int,x=>x in Members(Int))) = WrongLeft end type
  type ScopedLeft(n:Restricted(Int,x=>x in Members(Int))) = Left end type
  type CarrierLeft(n:Int) = if n in Members(Int) then Left else WrongLeft end type
  type Right = record domain:set[3],outcomes:set[record first:3,second:4 end record] end record end type
  type WitnessDomain = Operation.RefinementRecord(Quote(Int),Quote(Int),Quote(Int),Quote(Int)) end type
  type Record = record abstract:Left,concrete:Right,H:set[record first:1,second:3 end record],
    G:set[record first:record first:3,second:4 end record,second:record first:1,second:2 end record end record] end record end type
  type WithG(h:Set(product first:Int,second:Int end product)) = record abstract:Left,concrete:Right,H:h,G:M.Record.G end record end type
  type PartialRecord(n:Int) = let h=if n in Members(Int) then M.Record.H else set[] in
    record abstract:Left,concrete:Right,H:h,G:M.Record.G end record end type
  type PartialCall(n:Int) = WithG(if n in Members(Int) then M.Record.H else set[]) end type
  type JoinedRecord(n:Int) = if n in Members(Int) then Record else record abstract:Left,concrete:Right,H:set[],G:M.Record.G end record end type
  type NestedAlias(n:Int) = let outer=record inner:PartialRecord(n) end record in outer.inner end type
  type CarrierWitness(n:Int) = match (if n in Members(Int) then Variant("L",0) else Variant("R",1))
    case L(x) then Record end case
    case R(x) then record abstract:WrongLeft,concrete:Right,H:M.Record.H,G:M.Record.G end record end case end match end type
  type QuotedPartial(n:Int) = El(if n in Members(Int) then Quote(Record) else
    Quote(record abstract:Left,concrete:Right,H:set[],G:M.Record.G end record)) end type
  type ConstantMatch(n:Int) = match Variant("Box",0)
    case Box(x) then PartialRecord(n) end case end match end type
  type MatchedRecord(n:Int) = match Variant("Box",n)
    case Box(x) then PartialRecord(x) end case end match end type
  type JoinedMatch(n:Int) = match (if n in Members(Int) then Variant("L",0) else Variant("R",1))
    case L(x) then PartialRecord(n) end case
    case R(x) then record abstract:Left,concrete:Right,H:set[],G:M.Record.G end record end case end match end type
  type PartialPayload(n:Int) =
    match Variant("Box",record endpoint:Left,other:if n in Members(Int) then 0 else 1 end record)
      case Box(x) then record abstract:x.endpoint,concrete:Right,H:M.Record.H,G:M.Record.G end record end case end match end type
  type JoinedPayload(n:Int) =
    let t=if n in Members(Int) then Variant("Box",record endpoint:Left,other:0 end record)
      else Variant("Box",record endpoint:Left,other:1 end record) in
    match t case Box(x) then record abstract:x.endpoint,concrete:Right,H:M.Record.H,G:M.Record.G end record end case end match end type
  type ChangingPayload(n:Int) =
    match Variant("Box",record endpoint:if n in Members(Int) then Left else WrongLeft,other:0 end record)
      case Box(x) then record abstract:x.endpoint,concrete:Right,H:M.Record.H,G:M.Record.G end record end case end match end type
  type TagCorrelated(n:Int) =
    let t=if n in Members(Int) then Variant("L",Left) else Variant("R",Right) in
    match t
      case L(x) then record abstract:x,concrete:Right,H:M.Record.H,G:M.Record.G end record end case
      case R(y) then record abstract:Left,concrete:y,H:M.Record.H,G:M.Record.G end record end case end match end type
  type TagCorrelatedDecoded(n:Int) =
    let t=El(if n in Members(Int) then Quote(Variant("L",record endpoint:Left,extra:0 end record))
      else Quote(Variant("R",record endpoint:Right,extra:1 end record))) in
    match t
      case L(x) then record abstract:x.endpoint,concrete:Right,H:M.Record.H,G:M.Record.G end record end case
      case R(y) then record abstract:Left,concrete:y.endpoint,H:M.Record.H,G:M.Record.G end record end case end match end type
  type IndexedRecord(n:Int) = [PartialRecord(n)][0] end type
  type ConcatenatedRecord(n:Int) = ([Record] ++ [PartialRecord(n)])[1] end type
  type KeyedRecord(n:Int) = let cases=map "fixed"->PartialRecord(n),"other"->Record end map in cases["fixed"] end type
  type DeepPartial(n:Int) = record
    abstract:record domain:set[1],outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record,
    concrete:Right,H:M.Record.H,G:M.Record.G end record end type
  type PartialWrongEndpoint(n:Int) = record domain:set[9],outcomes:if n in Members(Int) then M.WrongLeft.outcomes else set[] end record end type
  type PartialLeft(n:Int) = record domain:set[1],outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record end type
  type ExtraFieldEndpoint(n:Int) = record domain:set[1],outcomes:if n in Members(Int) then M.Left.outcomes else set[] ,extra:0 end record end type
  type DisjointFieldsEndpoint(n:Int) = if n in Members(Int) then ExtraFieldEndpoint(n)
    else record domain:set[1],outcomes:set[],different:0 end record end type
  type SometimesExtraEndpoint(n:Int) = if n in Members(Int) then PartialLeft(n) else ExtraFieldEndpoint(n) end type
  type DisjointMixedEndpoint(n:Int) = if n in Members(Int) then ExtraFieldEndpoint(n) else 0 end type
  type PossibleMixedEndpoint(n:Int) = if n in Members(Int) then PartialLeft(n) else 0 end type
  type ScalarEndpoint(n:Int) = if n in Members(Int) then 1 else 0 end type
  type DisjointDomainEndpoint(n:Int) = if n in Members(Int) then WrongLeft
    else record domain:set[8],outcomes:set[record first:8,second:2 end record] end record end type
  type DisjointNestedDomain(n:Int) = record domain:set[if n in Members(Int) then 9 else 8],outcomes:set[] end record end type
  type SharedDomainEndpoint(n:Int) = if n in Members(Int) then Left else WrongLeft end type
  type DisjointUnionDomain(n:Int) = record
    domain:set[9] union (if n in Members(Int) then set[] else set[8]),outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record end type
  type DisjointArithmeticDomain(n:Int) = record
    domain:set[7+(if n in Members(Int) then 1 else 2)],outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record end type
  type DisjointFilteredDomain(n:Int) = record
    domain:((set[9] union (if n in Members(Int) then set[] else set[8])) intersection set[8,9]) difference set[8],outcomes:set[] end record end type
  type PossibleUnionDomain(n:Int) = record
    domain:set[1] union (if n in Members(Int) then set[] else set[8]),outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record end type
  type PossibleArithmeticDomain(n:Int) = record
    domain:set[2-(if n in Members(Int) then 1 else 0)],outcomes:if n in Members(Int) then M.Left.outcomes else set[] end record end type
  type ExtraFieldWitness(n:Int) = record abstract:ExtraFieldEndpoint(n),concrete:Right,H:M.Record.H,G:M.Record.G end record end type
  type HiddenReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:set[record first:3,second:1 end record,if n in Members(Int) then record first:1,second:3 end record else record first:1,second:1 end record],
    G:M.Record.G end record end type
  type UnionReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:set[record first:3,second:1 end record] union (if n in Members(Int) then M.Record.H else set[]),
    G:M.Record.G end record end type
  type IntersectedReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:(set[record first:3,second:1 end record] union (if n in Members(Int) then M.Record.H else set[]))
      intersection set[record first:3,second:1 end record],G:M.Record.G end record end type
  type DifferenceReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:(set[record first:3,second:1 end record] union (if n in Members(Int) then M.Record.H else set[])) difference M.Record.H,
    G:M.Record.G end record end type
  type DisjointIntersectionH(n:Int) = record abstract:Left,concrete:Right,
    H:(set[record first:3,second:1 end record] union (if n in Members(Int) then M.Record.H else set[]))
      intersection set[record first:3,second:3 end record,record first:1,second:1 end record],G:M.Record.G end record end type
  type RemovedReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:(set[record first:3,second:1 end record] union (if n in Members(Int) then M.Record.H else set[]))
      difference set[record first:3,second:1 end record],G:M.Record.G end record end type
  type PossiblyRemovedH(n:Int) = record abstract:Left,concrete:Right,
    H:set[record first:3,second:1 end record] difference
      (if n in Members(Int) then set[record first:3,second:1 end record] else set[]),G:M.Record.G end record end type
  type SharedReversedH(n:Int) = record abstract:Left,concrete:Right,
    H:if n in Members(Int) then set[record first:3,second:1 end record,record first:1,second:3 end record]
      else set[record first:3,second:1 end record] , G:M.Record.G end record end type
  type HiddenReversedG(n:Int) = record abstract:Left,concrete:Right,H:M.Record.H,
    G:set[record first:record first:1,second:2 end record,second:record first:3,second:4 end record end record,
      if n in Members(Int) then record first:record first:3,second:4 end record,second:record first:1,second:2 end record end record
      else record first:record first:3,second:4 end record,second:record first:1,second:1 end record end record] end record end type
  type PartialReversedPair(n:Int) = record abstract:Left,concrete:Right,
    H:set[record first:3,second:if n in Members(Int) then 1 else 3 end record],G:M.Record.G end record end type
  type WrongOrientationAlternatives(n:Int) = record abstract:Left,concrete:Right,
    H:if n in Members(Int) then set[record first:3,second:1 end record]
      else set[record first:8,second:3 end record],G:M.Record.G end record end type
  type WrongCoordinateAlternatives(n:Int) = record abstract:Left,concrete:Right,
    H:if n in Members(Int) then set[record first:8,second:3 end record]
      else set[record first:1,second:9 end record],G:M.Record.G end record end type
  type SplitBindingFailure(n:Int) = if n in Members(Int) then
    record abstract:Left,concrete:Right,H:set[record first:3,second:1 end record],G:M.Record.G end record else
    record abstract:WrongLeft,concrete:Right,H:set[record first:9,second:3 end record],
      G:set[record first:record first:3,second:4 end record,second:record first:9,second:2 end record end record] end record end type
  type PotentiallyValidBinding(n:Int) = if n in Members(Int) then Record else SplitBindingFailure(n) end type
  type JointlyWrongOrientation(n:Int) = if n in Members(Int) then
    record abstract:Left,concrete:Right,H:set[record first:8,second:3 end record],G:M.Record.G end record else
    record abstract:Left,concrete:Right,H:M.Record.H,
      G:set[record first:record first:1,second:2 end record,second:record first:3,second:4 end record end record] end record end type
  type PotentiallyOriented(n:Int) = record abstract:Left,concrete:Right,
    H:if n in Members(Int) then M.Record.H else set[record first:8,second:3 end record],G:M.Record.G end record end type
  type MixedOrientation(n:Int) = record abstract:Left,concrete:Right,
    H:set[record first:if n in Members(Int) then 1 else 3,second:3 end record],G:M.Record.G end record end type
  type ReversedPartialH(n:Int) = record abstract:Left,concrete:Right,H:set[record first:3,second:1 end record],
    G:if n in Members(Int) then M.Record.G else set[] end record end type
end module` };
const resolver = {
  async byPath(_: string, path: string) {
    const id = path.slice(2);
    return { id, text: await readFile(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${id}`)), "utf8") };
  },
  async byModule() { return []; },
};

test("registration and slot-admission: validate claims, endpoints and evidence slots", async () => {
  const uv = createUnvibe();
  const loaded = await uv.load({ roots: [source], resolver });
  assert.equal(loaded.status, "loaded");
  const model = loaded.model.digest;
  const ref = (name: string, args: readonly bigint[] = []) => ({ model, symbol: { module: "M", name }, arguments: args });
  const abstract = { kind: "model", descriptor: ref("A") } as const;
  const artifact = { kind: "artifact", descriptor: ref("C"), artifact: { locator: "src/never-executed.ts", revision: "fixture", contentDigest: "build" },
    adapter: { id: "fixture", digest: "adapter", target: "withdraw" } } as const;
  const register = (overrides: Partial<RefinementDeclaration> = {}) => uv.refinement({ id: "artifact", abstract,
    concrete: artifact,
    claim: { model, family: { module: "Refinement", name: "ActualIncluded" }, arguments: [
      { kind: "quote", endpoint: "abstract" }, { kind: "quote", endpoint: "concrete" }, { kind: "evidence-point", slot: "samples" },
    ] }, evidenceSlots: [{ name: "samples", type: ref("Observation"), origin: "observation" }], ...overrides });
  const base = register({ id: "first" });
  assert.equal(uv.list()[0].declaration.concrete.kind, "artifact");
  assert.deepEqual(base.obligations.map(({ kind }) => kind), ["slot-admission", "claim-admission"]);
  assert.throws(() => uv.instantiate(base), { code: "slot" });
  assert.throws(() => uv.instantiate(base, [{ name: "samples", value: setPoint(["not Int"]), origin: "observation" }]), { code: "slot" });
  assert.equal(uv.instantiate(base, [{ name: "samples", value: setPoint([4n]), origin: "observation" }]).args.length, 3);
  const modelOnly = uv.refinement({ id: "both-models", abstract, concrete: { kind: "model", descriptor: ref("C") },
    claim: { model, family: { module: "Refinement", name: "Included" }, arguments: base.declaration.claim.arguments.slice(0, 2) }, evidenceSlots: [] });
  assert.equal(uv.instantiate(modelOnly).args.length, 2);
  const claim = base.declaration.claim;
  for (const [overrides, code] of [
    [{ claim: { ...claim, arguments: claim.arguments.slice(0, 2) } }, "claim"],
    [{ claim: { ...claim, model: "wrong" } }, "model"],
    [{ abstract: { ...abstract, descriptor: ref("High") } }, "shape"],
    [{ evidenceSlots: [] }, "slot"],
    [{ evidenceSlots: [{ ...base.declaration.evidenceSlots[0], type: ref("A") }] }, "slot"],
    [{ evidenceSlots: [...base.declaration.evidenceSlots, ...base.declaration.evidenceSlots] }, "slot"],
    [{ evidenceSlots: [{ ...base.declaration.evidenceSlots[0], origin: "witness" }] }, "slot"],
    [{ claim: { ...claim, arguments: [claim.arguments[1], claim.arguments[0], claim.arguments[2]] } }, "correspondence"],
    [{ concrete: modelOnly.declaration.concrete, claim: { ...claim, family: { module: "M", name: "Decoy" }, arguments: claim.arguments.slice(0, 2) }, evidenceSlots: [] }, "claim"],
  ] as const) assert.throws(() => register(overrides), (error) => error instanceof RefinementError && error.code === code);
});

test("registration does not reach the bound artifact acquisition capability", async (t) => {
  // Use the same host assembly as createUnvibe, before an observation backend
  // is needed. The spy replaces the capability that verification would use.
  const { createRefinementHost } = await import(new URL("../../dist/refinement/registration.js", import.meta.url).href) as
    typeof import("../../src/refinement/registration.ts");
  const acquire = t.mock.fn(() => undefined);
  const fingerprint = t.mock.fn(() => undefined);
  const { registration, acquisition } = createRefinementHost({}, { acquire, fingerprint });
  const loaded = await registration.load({ roots: [source], resolver });
  assert.equal(loaded.status, "loaded");
  const model = loaded.model.digest;
  const ref = (name: string) => ({ model, symbol: {module:"M",name}, arguments:[] });
  const abstract = {kind:"model",descriptor:ref("A")} as const;
  const concrete = {kind:"artifact",descriptor:ref("C"),artifact:{locator:"never-executed.mjs",revision:"fixture",contentDigest:"fixture"},
    adapter:{id:"fixture",digest:"fixture",target:"run"}} as const;
  const binding = registration.refinement({ id:"artifact-before-acquisition", abstract, concrete,
    claim:{model,family:{module:"Refinement",name:"ActualIncluded"},arguments:[{kind:"quote",endpoint:"abstract"},
      {kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"actual"}]},
    evidenceSlots:[{name:"actual",origin:"observation",type:ref("Observation")}] });
  assert.deepEqual(registration.list(),[binding]);
  assert.equal(acquire.mock.callCount(),0);
  assert.equal(fingerprint.mock.callCount(),0);
  acquisition.acquire();
  assert.equal(acquire.mock.callCount(),1,"The host exposes the same acquisition capability to verification");
});

test("claim-correspondence: nested operation witnesses must use the registered endpoints", async () => {
  const uv = createUnvibe();
  const loaded = await uv.load({ roots: [source], resolver });
  assert.equal(loaded.status, "loaded");
  const model = loaded.model.digest;
  const ref = (name: string, args: readonly bigint[] = []) => ({ model, symbol: { module: "M", name }, arguments: args });
  const concrete = { kind: "model", descriptor: ref("Right") } as const;
  const claim = { model, family: { module: "Operation", name: "Refines" }, arguments: [
    ...Array.from({ length: 4 }, () => ({ kind: "descriptor-quote", descriptor: ref("A") } as const)),
    { kind: "model-point", descriptor: ref("Record") },
  ] } as const;
  const build = (id: string, name: string) => uv.refinement({ id, abstract: { kind: "model", descriptor: ref(name) }, concrete, claim, evidenceSlots: [] });
  assert.equal(uv.instantiate(build("matching", "Left")).args.length, 5);
  assert.throws(() => build("wrong", "WrongLeft"), { code: "correspondence" });
  const scoped = (name: string) => uv.refinement({id:name,abstract:{kind:"model",descriptor:ref(name,[1n])},concrete,claim,evidenceSlots:[]});
  assert.throws(() => scoped("ScopedWrongLeft"), {status:"invalid", code:"correspondence"});
  assert.throws(() => uv.refinement({id:"wrong-scoped-concrete",abstract:{kind:"model",descriptor:ref("Left")},
    concrete:{kind:"model",descriptor:ref("ScopedWrongLeft",[1n])},claim,evidenceSlots:[]}), {status:"invalid", code:"correspondence"});
  const scopedMatch = scoped("ScopedLeft");
  assert.ok(scopedMatch.obligations.some(({kind,endpoint}) => kind === "endpoint-admission" && endpoint === "abstract"));
  assert.throws(() => uv.instantiate(scopedMatch,[],{carrier:setPoint([2n])}), {status:"invalid",code:"shape"});
  assert.equal(uv.instantiate(scopedMatch,[],{carrier:setPoint([1n])}).args.length,5);
  const carrierDependent = scoped("CarrierLeft");
  assert.ok(carrierDependent.obligations.some(({kind,endpoint}) => kind === "endpoint-correspondence" && endpoint === "abstract"));
  assert.throws(() => uv.instantiate(carrierDependent,[],{carrier:setPoint([2n])}), {status:"invalid",code:"correspondence"});
  assert.equal(uv.instantiate(carrierDependent,[],{carrier:setPoint([1n])}).args.length,5);
  const partial = (id: string, witness: string, endpoint: string) => uv.refinement({id,abstract:{kind:"model",descriptor:ref(endpoint)},concrete,
    claim:{...claim,arguments:[...claim.arguments.slice(0,4),{kind:"model-point",descriptor:ref(witness,[1n])}]},evidenceSlots:[]});
  for (const witness of ["PartialRecord", "PartialCall", "JoinedRecord", "NestedAlias", "QuotedPartial", "ConstantMatch", "MatchedRecord", "JoinedMatch", "PartialPayload", "JoinedPayload", "TagCorrelated", "TagCorrelatedDecoded", "IndexedRecord", "ConcatenatedRecord", "KeyedRecord", "DeepPartial"]) {
    assert.throws(() => partial(`wrong-${witness}`,witness,"WrongLeft"), {status:"invalid", code:"correspondence"});
  }
  assert.throws(() => partial("non-point-endpoint","PartialRecord","A"), {status:"invalid", code:"shape"});
  assert.throws(() => uv.refinement({id:"two-partial-endpoints",abstract:{kind:"model",descriptor:ref("PartialWrongEndpoint",[1n])},concrete,
    claim:{...claim,arguments:[...claim.arguments.slice(0,4),{kind:"model-point",descriptor:ref("DeepPartial",[1n])}]},evidenceSlots:[]}),
  {status:"invalid", code:"correspondence"});
  const partialEndpoints = (id: string, witness: string, endpoint: string) => uv.refinement({id,abstract:{kind:"model",descriptor:ref(endpoint,[1n])},concrete,
    claim:{...claim,arguments:[...claim.arguments.slice(0,4),{kind:"model-point",descriptor:ref(witness,[1n])}]},evidenceSlots:[]});
  for (const [witness, endpoint] of [["DeepPartial", "ExtraFieldEndpoint"], ["DeepPartial", "DisjointFieldsEndpoint"], ["ExtraFieldWitness", "PartialLeft"],
    ["DeepPartial", "DisjointMixedEndpoint"], ["DeepPartial", "ScalarEndpoint"], ["DeepPartial", "DisjointDomainEndpoint"],
    ["DeepPartial", "DisjointNestedDomain"], ["DeepPartial", "DisjointUnionDomain"], ["DeepPartial", "DisjointArithmeticDomain"],
    ["DeepPartial", "DisjointFilteredDomain"]]) {
    assert.throws(() => partialEndpoints(`layout-${endpoint}`, witness, endpoint), {status:"invalid", code:"correspondence"});
  }
  for (const endpoint of ["SometimesExtraEndpoint", "PossibleMixedEndpoint", "SharedDomainEndpoint", "PossibleUnionDomain", "PossibleArithmeticDomain"]) {
    const overlappingFields = partialEndpoints(`overlapping-${endpoint}`, "DeepPartial", endpoint);
    assert.ok(overlappingFields.obligations.some(({kind,endpoint}) => kind === "endpoint-correspondence" && endpoint === "abstract"));
    assert.equal(uv.instantiate(overlappingFields,[],{carrier:setPoint([1n])}).args.length,5);
    assert.throws(() => uv.instantiate(overlappingFields,[],{carrier:setPoint([2n])}), {status:"invalid",code:"correspondence"});
  }
  const deepMatch = partial("deep-match","DeepPartial","Left");
  assert.ok(deepMatch.obligations.some(({kind,endpoint})=>kind==="endpoint-correspondence" && endpoint==="abstract"));
  assert.equal(uv.instantiate(deepMatch,[],{carrier:setPoint([1n])}).args.length,5);
  for (const witness of ["ReversedPartialH", "HiddenReversedH", "PartialReversedPair", "UnionReversedH", "SharedReversedH", "IntersectedReversedH", "DifferenceReversedH", "WrongOrientationAlternatives", "WrongCoordinateAlternatives"]) {
    assert.throws(() => partial(`reversed-${witness}`, witness, "Left"), {status:"invalid", code:"correspondence", message:/witness H/});
  }
  assert.throws(() => partial("reversed-g", "HiddenReversedG", "Left"), {status:"invalid", code:"correspondence", message:/witness G/});
  assert.throws(() => partial("jointly-wrong", "JointlyWrongOrientation", "Left"), {status:"invalid", code:"correspondence", message:/orientation/});
  assert.throws(() => partial("split-binding-failure", "SplitBindingFailure", "Left"), {status:"invalid", code:"correspondence"});
  for (const witness of ["DisjointIntersectionH", "RemovedReversedH"]) {
    const binding = partial(`filtered-${witness}`, witness, "Left");
    for (const value of [1n, 2n]) assert.equal(uv.instantiate(binding, [], {carrier:setPoint([value])}).args.length, 5);
  }
  for (const witness of ["MixedOrientation", "PossiblyRemovedH", "PotentiallyOriented", "PotentiallyValidBinding"]) {
    const mixedOrientation = partial(`mixed-${witness}`, witness, "Left");
    assert.ok(mixedOrientation.obligations.some(({kind}) => kind === "claim-admission"));
    assert.equal(uv.instantiate(mixedOrientation, [], {carrier:setPoint([1n])}).args.length, 5);
    assert.throws(() => uv.instantiate(mixedOrientation, [], {carrier:setPoint([2n])}), {status:"invalid",code:"correspondence"});
  }
  const partialMatch = partial("partial-match","MatchedRecord","Left");
  assert.ok(partialMatch.obligations.some(({kind})=>kind==="claim-admission"));
  assert.equal(uv.instantiate(partialMatch,[],{carrier:setPoint([1n])}).args.length,5);
  for (const witness of ["PartialPayload", "TagCorrelated", "TagCorrelatedDecoded"]) {
    const matchingPayload = partial(`matching-${witness}`, witness, "Left");
    for (const value of [1n, 2n]) assert.equal(uv.instantiate(matchingPayload, [], {carrier:setPoint([value])}).args.length, 5);
  }
  for (const witness of ["CarrierWitness", "ChangingPayload"]) {
    const carrierWitness = partial(`carrier-${witness}`,witness,"Left");
    assert.ok(carrierWitness.obligations.some(({kind,endpoint})=>kind==="endpoint-correspondence" && endpoint==="abstract"));
    assert.equal(uv.instantiate(carrierWitness,[],{carrier:setPoint([1n])}).args.length,5);
    assert.throws(() => uv.instantiate(carrierWitness,[],{carrier:setPoint([2n])}), {status:"invalid", code:"correspondence"});
  }
  const withSlot = (type: string) => uv.refinement({ id: "deferred", abstract: {kind: "model", descriptor: ref("WrongLeft")}, concrete,
    claim: { ...claim, arguments: [...claim.arguments.slice(0, 4), {kind: "evidence-point", slot: "w"}] },
    evidenceSlots: [{name: "w", origin: "witness", type: ref(type)}] });
  assert.throws(() => withSlot("Record"), {status:"invalid", code:"correspondence"});
  const deferred = withSlot("WitnessDomain");
  assert.ok(deferred.obligations.some(({kind}) => kind === "endpoint-correspondence"));
  const witness = uv.instantiate(build("witness", "Left")).args[4];
  assert.throws(() => uv.instantiate(deferred, [{name: "w", origin: "witness", value: witness}]), {code: "correspondence"});
  const record = uv.instantiate(build("another", "Left")).args[4];
  assert.ok(typeof record === "object" && record !== null && "fields" in record);
  const swapped = recordPoint({ ...record.fields, H: setPoint([recordPoint({ first: 3n, second: 1n })]) });
  // H's endpoints have the same Int type, so the direction is a claim-level requirement, not just argument admission.
  const bad = { ...claim, arguments: [...claim.arguments.slice(0, 4), { kind: "point", value: swapped } as const] };
  const declaration = { id: "orientation", abstract: { kind: "model" as const, descriptor: ref("Left") }, concrete, claim: bad, evidenceSlots: [] };
  assert.throws(() => uv.refinement(declaration), { code: "correspondence" });
  const scopeDependent = {kind: "descriptor-quote" as const, descriptor: ref("Scoped", [1n])};
  const withDeferred = (witness: typeof swapped) => ({ ...claim, arguments: [scopeDependent, ...claim.arguments.slice(1,4), {kind: "point" as const,value:witness}] });
  assert.throws(() => uv.refinement({...declaration, id: "orientation-deferred", claim: withDeferred(swapped)}), {code:"correspondence"});
  const reversedG = recordPoint({...record.fields, G: setPoint([recordPoint({first: recordPoint({first:1n,second:2n}),second: recordPoint({first:3n,second:4n})})])});
  assert.throws(() => uv.refinement({...declaration, id: "g-deferred", claim: withDeferred(reversedG)}), {code:"correspondence"});
  const proper = uv.refinement({...declaration,id:"proper-deferred",claim:withDeferred(recordPoint(record.fields))});
  assert.ok(proper.obligations.some(({kind})=>kind==="claim-admission"));
  assert.equal(uv.instantiate(proper,[],{carrier:setPoint([1n])}).args.length,5);
});

test("fixed selections check their own rank in generated heterogeneous collections", async () => {
  await fc.assert(fc.asyncProperty(fc.integer({min: 2, max: 5}), fc.nat(8), fc.boolean(), async (size, pick, asMap) => {
    const high = pick % size, low = (high + 1) % size;
    const expression = (level: "₀" | "₁") => {
      const entries = Array.from({length:size}, (_, i) => ({key: `"key${i}"`, value:i === high ? `Quote(U${level})` : "1"}));
      if (!asMap) return `[${entries.map(({value})=>value).join(",")}]`;
      if (level === "₁") entries.reverse(); // map rank evidence must follow keys, not insertion order
      return `map ${entries.map(({key,value})=>`${key}->${value}`).join(",")} end map`;
    };
    const selector = (index: number) => asMap ? `"key${index}"` : `${index}`;
    const runtime = createUnvibe();
    const loaded = await runtime.load({ roots: [{ id:"fixed.uv",text:`import "./refinement.uv"
      module Fixed requires Refinement.* end requires
        type A=Int end type
        type High(x:Restricted(Int,n=>n in Members(Int))) =
          let values=if x in Members(Int) then ${expression("₀")} else ${expression("₁")} in values[${selector(high)}] end type
        type Low(x:Restricted(Int,n=>n in Members(Int))) =
          let values=if x in Members(Int) then ${expression("₀")} else ${expression("₁")} in values[${selector(low)}] end type
      end module` }], resolver });
    assert.equal(loaded.status,"loaded");
    const model = loaded.model.digest;
    const endpoint = (name:string, args:readonly bigint[]) => ({kind:"model" as const,descriptor:{model,symbol:{module:"Fixed",name},arguments:args}});
    const register = (name:string) => runtime.refinement({id:name,abstract:endpoint("A",[]),concrete:endpoint(name,[1n]),
      claim:{model,family:{module:"Refinement",name:"Included"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"}]},evidenceSlots:[]});
    assert.throws(() => register("High"), {status:"invalid", code:"shape"});
    const deferred = register("Low");
    assert.ok(deferred.obligations.some(({kind}) => kind === "claim-admission"));
    assert.equal(runtime.instantiate(deferred,[],{carrier:setPoint([1n])}).args.length,2);
  }), {numRuns:16, examples:[[2,1,false],[2,1,true]]});
});

test("variant joins retain rank per reachable tag across quotation and calls", async () => {
  await fc.assert(fc.asyncProperty(fc.boolean(), fc.integer({min: 1, max: 30}), fc.nat(3), async (sameTag, value, depth) => {
    const wrap = (operator: "Quote" | "El", term: string) => `${`${operator}(`.repeat(depth)}${term}${")".repeat(depth)}`;
    const choose = (left: string, right: string) => wrap("El", `if x in Members(Int) then ${wrap("Quote", left)} else ${wrap("Quote", right)}`);
    const right = sameTag ? "Left" : "Right";
    const alternatives = sameTag ? "Left:U₂" : "Left:U₂,Right:U₂";
    const arms = sameTag ? "case Left(q) then q end case" : "case Left(q) then q end case case Right(q) then q end case";
    const runtime = createUnvibe();
    const loaded = await runtime.load({ roots: [{ id:"tag-rank.uv",text:`import "./refinement.uv"
      module Tagged requires Refinement.* end requires
        type A=Int end type
        type Open(v:sum ${alternatives} end sum) = match v ${arms} end match end type
        type High(x:Restricted(Int,n=>n in Members(Int))) =
          Open(${choose('Variant("Left",Quote(U₀))', `Variant("${right}",Quote(U₁))`)}) end type
        type Mixed(x:Restricted(Int,n=>n in Members(Int))) =
          El(Open(${choose(`Variant("Left",Quote(${value}))`, `Variant("${right}",Quote(U₁))`)})) end type
      end module` }], resolver });
    assert.equal(loaded.status,"loaded");
    const model = loaded.model.digest;
    const endpoint = (name:string, args:readonly bigint[]) => ({kind:"model" as const,descriptor:{model,symbol:{module:"Tagged",name},arguments:args}});
    const register = (name:string) => runtime.refinement({id:name,abstract:endpoint("A",[]),concrete:endpoint(name,[1n]),
      claim:{model,family:{module:"Refinement",name:"Included"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"}]},evidenceSlots:[]});
    assert.throws(() => register("High"), {status:"invalid", code:"shape"});
    const deferred = register("Mixed");
    assert.ok(deferred.obligations.some(({kind}) => kind === "claim-admission"));
    assert.equal(runtime.instantiate(deferred,[],{carrier:setPoint([1n])}).args.length,2);
  }), {numRuns:16, examples:[[false,1,1],[true,1,2],[false,1,3],[true,1,0]]});
});

test("deferred model-point operands reject known incompatible shapes and quote levels", async () => {
  const runtime = createUnvibe();
  const loaded = await runtime.load({ roots: [{ id:"model-point-ranks.uv",text:`import "./refinement.uv"
    module M requires Refinement.* end requires
      type A=Int end type
      type High(x:Restricted(Int,n=>n in Members(Int))) = Quote(U₁) end type
      type BranchHigh(x:Restricted(Int,n=>n in Members(Int))) = if x in Members(Int) then Quote(U₀) else Quote(U₁) end type
      type WrongSort(x:Restricted(Int,n=>n in Members(Int))) = 1 end type
      type NotPoint(x:Restricted(Int,n=>n in Members(Int))) = U₀ end type
      type AnyCode=U₂ end type
      type Low(x:Restricted(Int,n=>n in Members(Int))) = Quote(product abstract:Int,concrete:Int end product) end type
    end module` }], resolver });
  assert.equal(loaded.status,"loaded");
  const model = loaded.model.digest;
  const ref = (name:string, args:readonly bigint[]) => ({model,symbol:{module:"M",name},arguments:args});
  const endpoint = {kind:"model" as const,descriptor:ref("A",[])};
  const register = (name:string) => runtime.refinement({id:name,abstract:endpoint,concrete:endpoint,
    claim:{model,family:{module:"Refinement",name:"Covers"},arguments:[{kind:"quote",endpoint:"abstract"},
      {kind:"quote",endpoint:"concrete"},{kind:"model-point",descriptor:ref(name,[1n])}]},evidenceSlots:[]});
  for (const name of ["High", "BranchHigh", "WrongSort", "NotPoint"]) {
    assert.throws(() => register(name), { status:"invalid", code:"shape" }, name);
  }
  const registerSlot = (name:string, args:readonly bigint[]) => runtime.refinement({id:`slot:${name}`,abstract:endpoint,concrete:endpoint,
    claim:{model,family:{module:"Refinement",name:"Covers"},arguments:[{kind:"quote",endpoint:"abstract"},
      {kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"cover"}]},
    evidenceSlots:[{name:"cover",origin:"witness",type:ref(name,args)}]});
  assert.throws(() => registerSlot("High",[1n]), {status:"invalid", code:"shape"});
  const broad = registerSlot("AnyCode",[]); // Universe rank is not a lower bound for its members.
  assert.ok(broad.obligations.some(({kind})=>kind==="slot-admission"));
  const deferred = register("Low");
  assert.ok(deferred.obligations.some(({kind})=>kind==="claim-admission"));
  assert.throws(() => runtime.instantiate(deferred,[],{carrier:setPoint([2n])}), {status:"invalid"});
  const selected = runtime.instantiate(deferred,[],{carrier:setPoint([1n])});
  assert.equal(selected.args.length,3);
  assert.equal(runtime.instantiate(broad,[{name:"cover",origin:"witness",value:selected.args[2]}]).args.length,3);
});

test("singleton slots are checked against exact dependent domains before evidence exists", async () => {
  const roots = [{id:"singleton-slot.uv",text:`import "./refinement.uv"
    module Slots requires Refinement.* end requires
      type A=Int end type
      type Limit=Quote(U₀) end type
      type ScopedLimit(x:Restricted(Int,n=>n in Members(Int))) = U₀ end type
      type WrongCode=Quote(U₁) end type
      type RightCode=Quote(Int) end type
      type WrongScopedCode(x:Restricted(Int,n=>n in Members(Int))) = if x in Members(Int) then Quote(U₀) else Quote(U₁) end type
      type WrongSet=set["not Int"] end type
      type RightSet=set[1] end type
      type Bound(a:U₀,c:U₀,lim:U₂,w:El(lim))=Unit end type
    end module`}];
  const loaded = await createUnvibe().load({roots,resolver});
  assert.equal(loaded.status,"loaded");
  const model = loaded.model.digest;
  const family = {module:"Slots",name:"Bound"};
  const runtime = createUnvibe({trustedClaims:[{model,family,justification:"Fixture exercises a dependent witness bound",
    roles:{abstract:{kind:"quote",index:0},concrete:{kind:"quote",index:1},slotOrigins:{3:"witness"}}}]});
  assert.equal((await runtime.load({roots,resolver})).status,"loaded");
  const ref = (name:string, args:readonly bigint[] = []) => ({model,symbol:{module:"Slots",name},arguments:args});
  const limit = {kind:"model-point",descriptor:ref("Limit")} as const;
  const endpoint = {kind:"model",descriptor:ref("A")} as const;
  const register = (name:string, origin:"witness"|"observation", args:readonly bigint[] = [],
    bound:RefinementDeclaration["claim"]["arguments"][number] = limit) => runtime.refinement({id:name,abstract:endpoint,concrete:endpoint,
    claim:{model,family:origin==="witness" ? family : {module:"Refinement",name:"ActualIncluded"},arguments:[{kind:"quote",endpoint:"abstract"},
      {kind:"quote",endpoint:"concrete"},...(origin==="witness" ? [bound] : []),{kind:"evidence-point",slot:"actual"}]},
    evidenceSlots:[{name:"actual",origin,type:ref(name,args)}]});
  assert.throws(() => register("WrongCode","witness"), {status:"invalid", code:"shape"});
  assert.throws(() => register("WrongScopedCode","witness",[1n]), {status:"invalid", code:"shape"});
  assert.throws(() => register("WrongScopedCode","witness",[1n],
    {kind:"descriptor-quote",descriptor:ref("ScopedLimit",[1n])}), {status:"invalid", code:"shape"});
  assert.throws(() => register("WrongSet","observation"), {status:"invalid", code:"shape"});
  const rightCode = register("RightCode","witness"), rightSet = register("RightSet","observation");
  for (const binding of [rightCode,rightSet]) {
    assert.deepEqual(binding.obligations.map(({kind})=>kind),["slot-admission","claim-admission"]);
    assert.throws(() => runtime.instantiate(binding), {code:"slot"});
  }
  const code = resolveModelDescriptor(loaded.model,ref("RightCode")).point();
  assert.equal(code.kind,"point");
  assert.equal(runtime.instantiate(rightCode,[{name:"actual",origin:"witness",value:code.value}]).args.length,4);
  assert.equal(runtime.instantiate(rightSet,[{name:"actual",origin:"observation",value:setPoint([1n])}]).args.length,3);
});

test("refinement cannot discard a recursive point premise when quoting an endpoint", async () => {
  const policy = { digest: "recursive-premise", verifierId: "fixture", verifierDigest: "revision", requiredCoverage: "complete", allowScopedProof: true, acceptedArtifactAdapters: [] } as const;
  const runtime = createUnvibe({ policies: [{ policy }] });
  const { unit, variantPoint, verifySelection } = await import("@archeonis/unvibe-language");
  const argument = variantPoint("Next", variantPoint("End", unit));
  for (const base of [0, 1]) {
    const loaded = await runtime.load({ roots: [{ id: "premise.uv", text: `import "./refinement.uv"
      module M requires Refinement.* end requires
        type Sum = recursive X . sum End:Unit, Next:X end sum end type
        type Allowed = Int end type
        type Count(x:Sum):point Restricted(Int,i=>i>0) = match x case End then ${base} end case
          case Next(tail) then 1+Count(tail) end case end match end type
      end module` }], resolver });
    assert.equal(loaded.status, "loaded");
    const model = loaded.model.digest;
    const abstract = { kind: "model", descriptor: { model, symbol: {module:"M",name:"Allowed"}, arguments:[] } } as const;
    const concrete = { kind: "model", descriptor: { model, symbol: {module:"M",name:"Count"}, arguments:[argument] } } as const;
    const registered = runtime.refinement({ id: `count-${base}`, abstract, concrete, claim: {model, family:{module:"Refinement", name:"Included"}, arguments:[
      {kind:"quote",endpoint:"abstract"}, {kind:"quote",endpoint:"concrete"},
    ]}, evidenceSlots:[] });
    const scope = { carrier: setPoint([1n,2n]) };
    const direct = verifySelection(loaded.model.specification, {target:"M.Count",judgment:"point-contract",args:[argument],scope});
    const observed = await runtime.verify(registered, {plan:{kind:"complete-finite",inputs:[],scope},policy});
    assert.equal(direct.status, base ? "verified" : "incomplete");
    assert.equal(observed.status, direct.status);
    if (observed.status === "verified") assert.deepEqual(observed.evidence.prerequisites, direct.prerequisites);
  }
});

test("refinement rejects stale recursive premises during dependent endpoint admission", async () => {
  const policy = { digest:"stale-endpoint", verifierId:"fixture", verifierDigest:"revision", requiredCoverage:"complete", allowScopedProof:true, acceptedArtifactAdapters:[] } as const;
  const runtime = createUnvibe({policies:[{policy}]});
  const {resolveModelDescriptor, unit, variantPoint, verifySelection} = await import("@archeonis/unvibe-language");
  const load = (base: number) => runtime.load({roots:[{id:"premise-revision.uv",text:`import "./refinement.uv"
    module M requires Refinement.* end requires
      type Chain=recursive X . sum End:Unit, Next:X end sum end type
      type Count(x:Chain):point Restricted(Int,i=>i>0) = match x case End then ${base} end case
        case Next(tail) then 1+Count(tail) end case end match end type
      type Capture(x:Chain) = Quote(Restricted(Int,i=>i=Count(x))) end type
      type Endpoint(q:U₀,i:El(q)):point i = i end type
      type Allowed = Int end type
    end module`}],resolver});
  const original = await load(1), revised = await load(0);
  assert.equal(original.status,"loaded");
  assert.equal(revised.status,"loaded");
  const scope = {carrier:setPoint([1n,2n])};
  const chain = variantPoint("Next",variantPoint("End",unit));
  const reference = (model: string, name: string, args: readonly import("@archeonis/unvibe-language").Point[] = []) =>
    ({model,symbol:{module:"M",name},arguments:args});
  const old = resolveModelDescriptor(original.model,reference(original.model.digest,"Capture",[chain]),scope).point();
  assert.equal(old.kind,"point");
  const direct = verifySelection(revised.model.specification, {target:"M.Endpoint",judgment:"point-contract",args:[old.value,2n],scope});
  assert.equal(direct.status,"incomplete");
  const check = async (loaded: typeof original, id: string) => {
    const model = loaded.model.digest, args = [old.value,2n];
    const registered = runtime.refinement({id,abstract:{kind:"model",descriptor:reference(model,"Allowed")},
      concrete:{kind:"model",descriptor:reference(model,"Endpoint",args)},
      claim:{model,family:{module:"Refinement",name:"Included"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"}]},evidenceSlots:[]});
    return runtime.verify(registered,{plan:{kind:"complete-finite",inputs:[],scope},policy});
  };
  const valid = await check(original,"valid-endpoint-revision");
  assert.equal(valid.status,"verified");
  assert.equal(valid.evidence.prerequisites.length,1);
  const stale = await check(revised,"stale-endpoint-revision");
  assert.equal(stale.status,"incomplete");
  assert.match(stale.reason,/Stale point annotation prerequisite/);
});

test("deferred endpoint admission is recorded and rechecked with the selected carrier", async () => {
  const policy = { digest: "scope-binding", verifierId: "fixture", verifierDigest: "revision", requiredCoverage: "complete", allowScopedProof: true, acceptedArtifactAdapters: [] } as const;
  const runtime = createUnvibe({ policies: [{ policy }] });
  const loaded = await runtime.load({ roots: [{ id: "scoped.uv", text: `import "./refinement.uv"
    module M requires Refinement.* end requires
      type A = Int end type
      type High = U₀ end type
      type Scoped(x:Restricted(Int,n=>n in Members(Int))) = x end type
      type ScopedHigh(x:Restricted(Int,n=>n in Members(Int))) = U₀ end type
      type BranchHigh(x:Restricted(Int,n=>n in Members(Int))) = if x=0 then U₀ else U₁ end type
      type BranchMixed(x:Restricted(Int,n=>n in Members(Int))) = if x=0 then U₀ else Int end type
      type NestedList(x:Restricted(Int,n=>n in Members(Int))) = List(if x=0 then U₀ else U₁) end type
      type NestedVariant(x:Restricted(Int,n=>n in Members(Int))) = Variant("tag", if x=0 then Quote(U₀) else Quote(U₁)) end type
      type NestedCarrier(x:Restricted(Int,n=>n in Members(Int))) = Variant("tag", if x in Members(Int) then Quote(U₀) else Quote(U₁)) end type
      type NestedProjection(x:Restricted(Int,n=>n in Members(Int))) = let r=record q:if x in Members(Int) then Quote(U₀) else Quote(U₁) end record in r.q end type
      type NestedJoinedProjection(x:Restricted(Int,n=>n in Members(Int))) = let r=if x in Members(Int) then record q:Quote(U₀) end record else record q:Quote(U₁) end record in r.q end type
      type NestedIndex(x:Restricted(Int,n=>n in Members(Int))) = let values=if x in Members(Int) then [Quote(U₀),1] else [Quote(U₁),1] in values[0] end type
      type NestedMapIndex(x:Restricted(Int,n=>n in Members(Int))) = let values=if x in Members(Int) then map "high"->Quote(U₀), "low"->1 end map else map "low"->1, "high"->Quote(U₁) end map in let key="high" in values[key] end type
      type LowIndex(x:Restricted(Int,n=>n in Members(Int))) = let values=if x in Members(Int) then [Quote(U₀),1] else [Quote(U₁),1] in values[1] end type
      type LowMapKey(x:Restricted(Int,n=>n in Members(Int))) = let values=if x in Members(Int) then map "high"->Quote(U₀), "low"->1 end map else map "low"->1, "high"->Quote(U₁) end map in values["low"] end type
      type NestedMatch(x:Restricted(Int,n=>n in Members(Int))) = let tag=Variant("Box",if x in Members(Int) then Quote(U₀) else Quote(U₁)) in match tag case Box(q) then q end case end match end type
      type NestedDisjointMatch(x:Restricted(Int,n=>n in Members(Int))) =
        let t=if x in Members(Int) then Variant("Left",Quote(U₀)) else Variant("Right",Quote(U₁)) in
        match t case Left(q) then q end case case Right(q) then q end case end match end type
      type NestedQuotedMatch(x:Restricted(Int,n=>n in Members(Int))) =
        let t=El(if x in Members(Int) then Quote(Variant("Left",Quote(U₀))) else Quote(Variant("Right",Quote(U₁)))) in
        match t case Left(q) then q end case case Right(q) then q end case end match end type
      type NestedDisjointEl(x:Restricted(Int,n=>n in Members(Int))) =
        let t=if x in Members(Int) then Variant("Left",Quote(U₀)) else Variant("Right",Quote(U₁)) in
        El(match t case Left(q) then q end case case Right(q) then q end case end match) end type
      type Payload(v:sum Left:U₂,Right:U₂ end sum) = match v case Left(q) then q end case case Right(q) then q end case end match end type
      type NestedCalledMatch(x:Restricted(Int,n=>n in Members(Int))) =
        Payload(if x in Members(Int) then Variant("Left",Quote(U₀)) else Variant("Right",Quote(U₁))) end type
      type LowCalledMatch(x:Restricted(Int,n=>n in Members(Int))) =
        El(Payload(if x in Members(Int) then Variant("Left",Quote(Int)) else Variant("Right",Quote(U₁)))) end type
      type MixedDisjointMatch(x:Restricted(Int,n=>n in Members(Int))) =
        let t=if x in Members(Int) then Variant("Left",1) else Variant("Right",Quote(U₁)) in
        match t case Left(q) then q end case case Right(q) then q end case end match end type
      type MixedSameTag(x:Restricted(Int,n=>n in Members(Int))) =
        let t=if x in Members(Int) then Variant("Box",1) else Variant("Box",Quote(U₁)) in
        match t case Box(q) then q end case end match end type
      type MixedProjection(x:Restricted(Int,n=>n in Members(Int))) = let r=if x in Members(Int) then record q:1 end record else record q:Quote(U₁) end record in r.q end type
      type NestedLet(x:Restricted(Int,n=>n in Members(Int))) = let value=if x=0 then Quote(U₀) else Quote(U₁) in Variant("tag",value) end type
      type NestedSet(x:Restricted(Int,n=>n in Members(Int))) = Set(if x=0 then U₀ else U₁) end type
      type NestedMap(x:Restricted(Int,n=>n in Members(Int))) = Map(Int,List(if x=0 then U₀ else U₁)) end type
      type NestedProduct(x:Restricted(Int,n=>n in Members(Int))) = product f:List(if x=0 then U₀ else U₁) end product end type
      type NestedSum(x:Restricted(Int,n=>n in Members(Int))) = sum Low:Int, High:List(if x=0 then U₀ else U₁) end sum end type
      type NestedRestricted(x:Restricted(Int,n=>n in Members(Int))) = Restricted(List(if x=0 then U₀ else U₁),items=>Unit) end type
      type NestedRecursive(x:Restricted(Int,n=>n in Members(Int))) = recursive R . sum Stop:List(if x=0 then U₀ else U₁),Next:R end sum end type
      type NestedUnion(x:Restricted(Int,n=>n in Members(Int))) = Union(Int,List(if x=0 then U₀ else U₁)) end type
      type Strict(x:Restricted(Int,n=>n>1)) = x end type
    end module` }], resolver });
  assert.equal(loaded.status, "loaded");
  const model = loaded.model.digest;
  const abstract = {kind:"model",descriptor:{model,symbol:{module:"M",name:"A"},arguments:[]}} as const;
  const register = (name: string, value = 1n) => runtime.refinement({ id: name, abstract, concrete: {kind:"model",descriptor:{model,symbol:{module:"M",name},arguments:[value]}},
    claim: {model,family:{module:"Refinement",name:"Included"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"}]}, evidenceSlots:[] });
  assert.throws(() => register("Strict"), {status:"invalid"});
  assert.throws(() => register("ScopedHigh"), {status:"invalid", code:"shape"});
  assert.throws(() => register("BranchHigh"), {status:"invalid", code:"shape"});
  for (const wrapper of ["List", "Set", "Map", "Product", "Sum", "Restricted", "Recursive", "Union", "Variant", "Carrier", "Let", "Projection", "JoinedProjection", "Index", "MapIndex", "Match", "DisjointMatch", "QuotedMatch", "DisjointEl", "CalledMatch"]) {
    assert.throws(() => register(`Nested${wrapper}`), {status:"invalid", code:"shape"}, wrapper);
  }
  assert.throws(() => register("BranchMixed", 0n), {status:"invalid", code:"shape"});
  for (const name of ["MixedProjection", "LowIndex", "LowMapKey", "MixedDisjointMatch", "MixedSameTag", "LowCalledMatch"]) {
    const deferred = register(name);
    assert.ok(deferred.obligations.some(({kind}) => kind === "claim-admission"), name);
    assert.equal(runtime.instantiate(deferred, [], {carrier:setPoint([1n])}).args.length,2,name);
  }
  const mixed = register("BranchMixed");
  assert.ok(mixed.obligations.some(({kind}) => kind === "claim-admission"));
  assert.equal((await runtime.verify(mixed,{policy,plan:{kind:"complete-finite",inputs:[],scope:{carrier:setPoint([1n])}}})).status,"verified");
  const refinement = register("Scoped");
  const high = {...abstract, descriptor:{...abstract.descriptor,symbol:{module:"M",name:"High"}}};
  for (const [left, right] of [[high, refinement.declaration.concrete], [refinement.declaration.concrete, high]]) {
    assert.throws(() => runtime.refinement({ ...refinement.declaration, id: "static-rank", abstract: left, concrete: right }), {status:"invalid"});
  }
  assert.ok(refinement.obligations.some(({kind,endpoint}) => kind === "endpoint-admission" && endpoint === "concrete"));
  assert.ok(refinement.obligations.some(({kind}) => kind === "claim-admission"));
  assert.throws(() => runtime.instantiate(refinement), {status:"incomplete"});
  const verify = (carrier: ReturnType<typeof setPoint>) => runtime.verify(refinement,{policy,plan:{kind:"complete-finite",inputs:[],scope:{carrier}}});
  assert.equal((await verify(setPoint([1n]))).status,"verified");
  assert.equal((await verify(setPoint([2n]))).status,"invalid");
});

test("refinement preserves supplied incomplete scope and rejects invalid completeness", async () => {
  const {identifyScope,resolveModelDescriptor,verifySelection} = await import("@archeonis/unvibe-language");
  const policy = {digest:"scope-integrity",verifierId:"fixture",verifierDigest:"revision",requiredCoverage:"complete",allowScopedProof:true,acceptedArtifactAdapters:[]} as const;
  const runtime = createUnvibe({policies:[{policy}]});
  const loaded = await runtime.load({roots:[{id:"scope-integrity.uv",text:`import "./refinement.uv"
    module M requires Refinement.* end requires
      type Capture=Quote(Restricted(Int,n=>n>0)) end type
      type Accepted(q:U₀)=Restricted(Int,i=>q=Quote(Restricted(Int,n=>n>0))) end type
      type AllInts=Int end type
      type AllStrings=String end type
    end module`}],resolver});
  assert.equal(loaded.status,"loaded");
  const {model} = loaded;
  const ref = (name:string, ...args: readonly import("@archeonis/unvibe-language").Point[]) =>
    ({model:model.digest,symbol:{module:"M",name},arguments:args});
  const scope = {carrier:setPoint([1n]),completeness:"incomplete" as const};
  const captured = resolveModelDescriptor(model,ref("Capture"),scope).point();
  assert.equal(captured.kind,"point");
  const register = (id:string, family:string, left: ReturnType<typeof ref>, right: ReturnType<typeof ref>, actual = false) =>
    runtime.refinement({id,abstract:{kind:"model",descriptor:left},concrete:{kind:"model",descriptor:right},
      claim:{model:model.digest,family:{module:"Refinement",name:family},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"},
        ...(actual ? [{kind:"point" as const,value:setPoint([1n])}] : [])]},evidenceSlots:[]});
  const binding = register("actual-incomplete","ActualIncluded",ref("Accepted",captured.value),ref("AllInts"),true);
  const selected = runtime.instantiate(binding,[],scope);
  assert.equal(verifySelection(model.specification,{target:"Refinement.ActualIncluded",entry:selected.entry,judgment:"truth",args:selected.args,scope}).status,"verified");
  const result = await runtime.verify(binding,{plan:{kind:"sample",inputs:[],scope},policy});
  assert.equal(result.status,"not-falsified");
  assert.equal(result.evidence.scopeIdentity,identifyScope(scope).identity);
  assert.equal((await runtime.verify(binding,{plan:{kind:"sample",inputs:[]},policy})).status,"refuted");
  const inclusion = register("scope-completeness","Included",ref("AllInts"),ref("AllStrings"));
  const incomplete = {carrier:setPoint([]),completeness:"incomplete" as const};
  assert.equal((await runtime.verify(inclusion,{plan:{kind:"complete-finite",inputs:[],scope:incomplete},policy})).status,"incomplete");
  const malformed = {...incomplete,completeness:"partial"} as unknown as typeof incomplete;
  assert.equal((await runtime.verify(inclusion,{plan:{kind:"complete-finite",inputs:[],scope:malformed},policy})).status,"invalid");
});
