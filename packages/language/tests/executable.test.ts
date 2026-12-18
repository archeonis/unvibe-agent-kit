import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import * as language from "@archeonis/unvibe-language";

async function model(t: TestContext, body: string, imports: Record<string, string> = {}) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-executable-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries({ ...imports, "main.uv": body })) await writeFile(join(root, file), text);
  return language.loadSpecification({ projectRoot: root, specification: "main.uv" });
}

function plan(spec: language.Specification, name: string) {
  const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
  assert.equal(result.kind, "compiled", JSON.stringify(result, (_, v) => typeof v === "bigint" ? v.toString() : v));
  return result.executable;
}

const evaluated = (value: bigint | boolean | string | null) => ({ kind: "evaluated", value });

test("deep unrelated syntax does not prevent loading a shallow oracle", async (t) => {
  const spec = await model(t, `module Main
    type Nat = Restricted(Int, x => x >= 0) end type
    predicate Deep = ${"(".repeat(130)}true${")".repeat(130)} end predicate
    end module`);
  const oracle = language.createSpecificationOracle(spec, language.declarationId(["Main", "Nat"]));
  assert.equal(oracle.kind, "ready");
  assert.deepEqual(oracle.evaluate([0n]), evaluated(true));
  assert.deepEqual(oracle.evaluate([-1n]), evaluated(false));
});

test("loaded compound restrictions preserve exact signed integers and membership guards", async (t) => {
  const spec = await model(t, `module Main
    type Percentage = Restricted(Int, x => x >= 0 and x <= 100) end type
    type Parenthesized = Restricted((Int), n => ((n >= 0) and (n <= (100)))) end type
    type Band = Restricted(Int, x => x >= -90071992547409930 and x < -90071992547409928) end type
    type Narrow = Restricted(Percentage, x => x != 50) end type
    end module`);
  for (const name of ["Percentage", "Parenthesized"]) {
    const executable = plan(spec, name);
    for (const [v, member] of [[-1n, false], [0n, true], [100n, true], [101n, false], ["0", false], [null, false]] as const) {
      assert.deepEqual(language.evaluateExecutable(executable, [v]), evaluated(member));
    }
    assert.equal(language.evaluateExecutable(executable, [0 as never]).kind, "evaluation-error");
  }
  const band = plan(spec, "Band");
  for (const [v, result] of [[-90071992547409931n, false], [-90071992547409930n, true], [-90071992547409929n, true], [-90071992547409928n, false]] as const) {
    assert.deepEqual(language.evaluateExecutable(band, [v]), evaluated(result));
  }
  assert.deepEqual(language.evaluateExecutable(plan(spec, "Narrow"), [50n]), evaluated(false));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "Narrow"), [49n]), evaluated(true));
});

test("linked calls, lexical shadowing and predicate/term boundaries", async (t) => {
  const spec = await model(t, `import "./other.uv"
    module Main
    requires Lib.bound Lib.bump end requires
    term local(x:Int):Int = let x = Lib.bump(x) in x * 2 end term
    term selection(flag:Bool):String = if flag = true then "same" else "different" end term
    predicate okay(n:Int) = not (local(n) < Lib.bound) and (n belongs to Int) end predicate
    predicate tags = "1" != 1 and null = null end predicate
    end module`, { "other.uv": `module Lib
    term bound:Int = 8 end term
    term bump(x:Int):Int = x + 1 end term
    term hidden:Int = 17 end term
    provides bound bump end provides
    end module` });
  assert.deepEqual(language.evaluateExecutable(plan(spec, "local"), [3n]), evaluated(8n));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "selection"), [false]), evaluated("different"));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "okay"), [3n]), evaluated(true));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "okay"), [2n]), evaluated(false));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "tags"), []), evaluated(true));
  assert.equal(language.evaluateExecutable(plan(spec, "okay"), [true]).kind, "evaluation-error");
  await assert.rejects(model(t, `import "./other.uv"\nmodule Main requires Lib.hidden end requires term nope:Int = Lib.hidden end term end module`, {
    "other.uv": `module Lib term hidden:Int = 1 end term end module`,
  }), /hidden/);
});

test("only a resolved module qualifier may consume a field suffix", async (t) => {
  const spec = await model(t, `import "./other.uv"
    module Main
    requires Lib.text end requires
    term localText:String = "hello" end term
    predicate valid = Lib.text = "hello" end predicate
    predicate localField = localText.phantom = "hello" end predicate
    predicate importedField = text.phantom = "hello" end predicate
    predicate boundField(x:String) = x.field = "hello" end predicate
    predicate boundIndex(x:String) = x[0] = "hello" end predicate
    end module`, { "other.uv": `module Lib term text:String = "hello" end term provides text end provides end module` });
  assert.deepEqual(language.evaluateExecutable(plan(spec, "valid"), []), evaluated(true));
  for (const [name, line] of [["localField", 6], ["importedField", 7], ["boundField", 8], ["boundIndex", 9]] as const) {
    const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model");
    assert.equal(result.span.start.line, line);
  }
});

test("v7 conditional Bool bridge, unsupported concatenation, and grouped scalar projections", async (t) => {
  const spec = await model(t, `module Main
    term Joined:String = "a" ++ "b" end term
    term Mixed(x:Int):String = "a" ++ "b" ++ "c" end term
    term BelowFive(x:Int):Bool = if true then x < 5 else false end term
    term BothBranches(x:Int, b:Bool):Bool = if b = true then x > 0 else x < 0 end term
    predicate PredBranch(x:Int) = if true then x < 5 else false end predicate
    predicate GroupedField(x:String) = (x).field = "a" end predicate
    predicate GroupedIndex(x:String) = ((x))[0] = "a" end predicate
    end module`);
  for (const [name, outcome] of [["Joined", "unsupported"], ["Mixed", "unsupported"],
    ["GroupedField", "invalid-model"], ["GroupedIndex", "invalid-model"]] as const) {
    const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, outcome, name);
    assert.equal(result.span.file, "main.uv");
  }
  assert.deepEqual(language.evaluateExecutable(plan(spec, "BelowFive"), [4n]), evaluated(true));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "BelowFive"), [5n]), evaluated(false));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "BothBranches"), [-1n, false]), evaluated(true));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "BothBranches"), [-1n, true]), evaluated(false));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "PredBranch"), [5n]), evaluated(false));
});

test("resolved scalar aliases still enforce conditional and type-position sorts", async (t) => {
  const spec = await model(t, `module Main
    type Num = Int end type
    term One:Num = 1 end term
    term BadBool:Bool = if true then 1 < 2 else One end term
    predicate BadMembership(x:Num) = x belongs to x end predicate
    predicate BadTermMembership(x:Num) = x belongs to One end predicate
    predicate GoodMembership(x:Num) = x belongs to Num end predicate
    term Id(x:Num):Num = x end term
    predicate BadInferred = (if true then 1 < 2 else One) = true end predicate
    predicate BadCallMembership = 1 belongs to Id(1) end predicate
    predicate BadQualifiedCallMembership = 1 belongs to Main.Id(1) end predicate
    predicate GoodInferred = (if true then 1 < 2 else false) = true end predicate
    predicate BadLetDomain = 1 belongs to (let n = 1 in Id(n)) end predicate
    predicate BadConditionalDomain = 1 belongs to (if true then Id(1) else Id(2)) end predicate
    predicate BadNestedDomain = 1 belongs to (let n = 1 in if n = 1 then Id(n) else Id(2)) end predicate
    predicate TypeLet = 1 belongs to (let n = 1 in Restricted(Int, x => x = n)) end predicate
    predicate TypeConditional = 1 belongs to (if true then Int else String) end predicate
    end module`);
  for (const [name, line] of [["BadBool", 4], ["BadMembership", 5], ["BadTermMembership", 6], ["BadInferred", 9],
    ["BadCallMembership", 10], ["BadQualifiedCallMembership", 11], ["BadLetDomain", 13],
    ["BadConditionalDomain", 14], ["BadNestedDomain", 15]] as const) {
    const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(result.span.start.line, line);
  }
  assert.deepEqual(language.evaluateExecutable(plan(spec, "GoodMembership"), [1n]), evaluated(true));
  assert.deepEqual(language.evaluateExecutable(plan(spec, "GoodInferred"), []), evaluated(true));
  for (const name of ["TypeLet", "TypeConditional"]) {
    assert.equal(language.compileExecutable(spec, language.declarationId(["Main", name])).kind, "unsupported", name);
  }
});

test("scalar type descriptors are not records and scalar call cycles cannot decrease structurally", async (t) => {
  const spec = await model(t, `module Main
    type Num = Int end type
    predicate BadTypeField = 1 belongs to Num.phantom end predicate
    predicate BadQualifiedTypeField = 1 belongs to Main.Num.phantom end predicate
    predicate BadGroupedTypeField = 1 belongs to ((Num)).phantom end predicate
    predicate BadRestrictedTypeField = 1 belongs to Restricted(Int, x => x >= 0).phantom end predicate
    predicate BadGroupedRestrictionIndex = 1 belongs to (Restricted(Int, x => x >= 0))[0] end predicate
    predicate GoodGroupedRestriction = 1 belongs to ((Restricted(Int, x => x >= 0))) end predicate
    term Loop:Int = Loop end term
    term Again(x:Num):Num = Again(x) end term
    term Left:Int = Right end term
    term Right:Int = Left end term
    type BrokenAlias = BrokenAlias end type
    type A = List(B) end type
    type B = List(A) end type
    type Single = List(Single) end type
    type GuardOutside = List(UnguardedLeft) end type
    type UnguardedLeft = UnguardedRight end type
    type UnguardedRight = UnguardedLeft end type
    type PredicateCycle = Restricted(Int, x => x not belongs to List(PredicateCycle)) end type
    type PredicateThroughList = List(PredicateTail) end type
    type PredicateTail = Restricted(Int, x => x belongs to PredicateThroughList) end type
    type RestrictedList = Restricted(List(RestrictedList), x => true) end type
    type DefinedCycle = Restricted(Int, x => defined(List(DefinedCycle))) end type
    type IndirectDefinedCycle = Restricted(Int, x => defined(Wrapped)) end type
    type Wrapped = List(IndirectDefinedCycle) end type
    type QuantifiedCycle = Restricted(Int, x => forall item:List(QuantifiedCycle) where true end forall) end type
    type SoundDefined = Restricted(Int, x => defined(List(A))) end type
    type ProductPredicateCycle = product
      before: List(Int)
      field: Restricted(Int, x => defined(List(ProductPredicateCycle)))
    end product end type
    type SumPredicateCycle = sum
      field: Restricted(Int, x => defined(List(SumPredicateCycle)))
    end sum end type
    type ProductGuarded = product field: List(ProductGuarded) end product end type
    type SumGuarded = sum field: List(SumGuarded) end sum end type
    type BadElCycle = product field: El(BadElCycle) end product end type
    type BadElNestedCycle = product field: El(List(BadElNestedCycle)) end product end type
    type GoodEl = product field: El(Int) end product end type
    type BadExplicitCycle = recursive X . X end type
    type BadExplicitPredicateCycle = recursive X . Restricted(Int, n => n belongs to List(X)) end type
    type GoodExplicitCycle = recursive X . List(X) end type
    type GoodExplicitProduct = recursive X . product field: X end product end type
    type OpaqueBinderCycle = recursive X . List(Restricted(Int, n => defined(List(X)))) end type
    type OpaqueQuantifierCycle = recursive X . List(Restricted(Int, n => forall y:List(X) where true end forall)) end type
    type OpaqueShadow = recursive X . List(Restricted(Int, n => defined(let X = Int in List(X)))) end type
    type OpaqueNoCycle = recursive X . List(Restricted(Int, n => defined(List(Int)))) end type
    type OpaqueProductCycle = recursive X . List(Restricted(Int, n => defined(product X: List(X) end product))) end type
    type OpaqueProductPlain = recursive X . List(Restricted(Int, n => defined(product value: List(X) end product))) end type
    type ListedProductCycle = recursive X . List(Restricted(Int, n => exists p in [product X: List(X) end product] where true end exists)) end type
    type ListedProductRenamed = recursive X . List(Restricted(Int, n => exists p in [product Y: List(X) end product] where true end exists)) end type
    type ComparedProductCycle = recursive X . List(Restricted(Int, n => (product X: List(X) end product) = (product X:Int end product))) end type
    type ComparedProductRenamed = recursive X . List(Restricted(Int, n => (product Y: List(X) end product) = (product X:Int end product))) end type
    type ComparedProductRight = recursive X . List(Restricted(Int, n => (product X:Int end product) = (product X: List(X) end product))) end type
    type ProjectedProductCycle = recursive X . List(Restricted(Int, n => cardinality((product X: [List(X)] end product).X) = 1)) end type
    type ProjectedProductRenamed = recursive X . List(Restricted(Int, n => cardinality((product Y: [List(X)] end product).Y) = 1)) end type
    type Id(A:U₁) = A end type
    type AppliedShorthand = Id(product D:U₀, x:D end product) end type
    type AppliedExplicit = Id(exact product D:U₀, x:D end product) end type
    type Kinds = (U₁) end type
    type IdGrouped(A:(U₁)) = A end type
    type IdAlias(A:Kinds) = A end type
    type Keep(A:U₁, B:A) = B end type
    type AppliedDependent = Keep(U₀, product k:Int result:Literal(k) end product) end type
    type AppliedDependentExact = Keep((U₀), exact product k:Int result:Literal(k) end product) end type
    type LowerUniverse = U₀ end type
    type AppliedDependentAlias = Keep(LowerUniverse, product k:Int result:Literal(k) end product) end type
    type AppliedGrouped = IdGrouped(product D:U₀, x:D end product) end type
    type AppliedAlias = IdAlias(product D:U₀, x:D end product) end type
    predicate QuantifiedScalarCycle(n:Int) = exists y:Int where QuantifiedScalarCycle(n) end exists end predicate
    predicate QuantifiedScalarControl(n:Int) = exists y:Int where y = n end exists end predicate
    type Count = Int end type
    predicate Helper(n:Count) = n = 1 end predicate
    predicate QuantifiedBadCall = exists y:Int where Helper("wrong") end exists end predicate
    predicate QuantifiedGoodCall = exists y:Int where Helper(y) end exists end predicate
    predicate ScalarQuantifierSource(x:Count) = exists y in x where true end exists end predicate
    predicate ScalarForallSource(x:Count) = forall y in x where true end forall end predicate
    predicate ListQuantifierSource(x:Count) = exists y in [x] where true end exists end predicate
    term CardinalityScalar:Count = 1 end term
    term CardinalityList:List(Int) = [1] end term
    predicate BadCardinality = cardinality(CardinalityScalar) = 1 end predicate
    type CardinalityText = String end type
    predicate NeedsText(input:CardinalityText) = input = "a" end predicate
    predicate BadCardinalityResult = NeedsText(cardinality(CardinalityList)) end predicate
    predicate GoodCardinality = cardinality(CardinalityList) = 1 end predicate
    term CodeUnitText:CardinalityText = "a" end term
    term KeyValueMap:Map(Int, Int) = map 1 -> 2 end map end term
    predicate BadCodeUnits = codeUnits(CardinalityScalar) = [] end predicate
    predicate GoodCodeUnits = codeUnits(CodeUnitText) = [97] end predicate
    predicate BadKeys = keys(CardinalityScalar) = set[] end predicate
    predicate BadEntries = entries(CardinalityScalar) = set[] end predicate
    predicate GoodKeysAndEntries = defined(keys(KeyValueMap)) and defined(entries(KeyValueMap)) end predicate
    type BadRepeatCount = Restricted(String, s => repeat(s, 0, (i,a) => a+1) = 2) end type
    type GoodRepeat = Restricted(Int, n => repeat(n, 0, (i,a) => a+1) = 2) end type
    predicate BadFoldSource(x:Count) = fold(x, 0, (item,a) => a+1) = 2 end predicate
    predicate GoodFold(x:Count) = fold([x], 0, (item,a) => a+1) = 2 end predicate
    predicate BadRepeatBody(n:Count) = repeat(n, "a", (i,a) => ValueHelper(a)) = 2 end predicate
    predicate BadRepeatResult = NeedsText(repeat(2, 0, (i,a) => a+1)) end predicate
    predicate GoodRepeatResult = Helper(repeat(2, 0, (i,a) => a+1)) end predicate
    predicate BadFoldElement = fold((["text"]), 0, (i,a) => ValueHelper(i)) = 0 end predicate
    predicate BadFoldAliasElement = let items = ["text"] in fold(items, 0, (i,a) => ValueHelper(i)) = 0 end predicate
    predicate GoodFoldElement = fold([1], 0, (i,a) => ValueHelper(i)) = 0 end predicate
    predicate BadRepeatAccumulator = defined(repeat(2, 0, (i,a) => "text")) end predicate
    predicate BadFoldAccumulator = defined(fold([1], 0, (i,a) => "text")) end predicate
    predicate BadQuantifierElement = forall i in ["text"] where ValueHelper(i) = 0 end forall end predicate
    predicate BadQuantifierAliasElement = let items = ["text"] in exists i in items where ValueHelper(i) = 0 end exists end predicate
    predicate GoodQuantifierElement = forall i in [1] where ValueHelper(i) = 0 end forall end predicate
    predicate BadQuantifierLetSource = forall i in (let n = 0 in ["text"]) where ValueHelper(i) = 0 end forall end predicate
    predicate GoodQuantifierLetSource = forall i in (let n = 0 in [n]) where ValueHelper(i) = 0 end forall end predicate
    predicate BadFoldLetSource = fold((let n = 0 in ["text"]), 0, (i,a) => i + a) = 0 end predicate
    predicate GoodFoldLetSource = fold((let n = 0 in [n]), 0, (i,a) => i + a) = 0 end predicate
    predicate BadQuantifierIfSource = forall i in (if true then ["text"] else ["more"]) where ValueHelper(i) = 0 end forall end predicate
    predicate BadFoldIfSource = fold((if true then ["text"] else ["more"]), 0, (i,a) => i + a) = 0 end predicate
    predicate GoodQuantifierIfSource = forall i in (if true then [0] else [1]) where ValueHelper(i) = 0 end forall end predicate
    predicate GoodFoldIfSource = fold((if true then [0] else [1]), 0, (i,a) => i + a) = 0 end predicate
    type Small = Restricted(Int, x => x >= 0) end type
    predicate RestrictedCycle(n:Small) = RestrictedCycle(n) end predicate
    predicate RestrictedControl(n:Small) = n = 1 end predicate
    term ValueHelper(n:Count):Int = n end term
    predicate DefinedBadCall = defined(ValueHelper("wrong")) end predicate
    predicate DefinedGoodCall = defined(ValueHelper(1)) end predicate
    predicate ListLoop(xs:List(Int)) = ListLoop((xs)) end predicate
    predicate ListLoopOpaque(xs:List(Int)) = exists y:Int where ListLoopOpaque(xs) end exists end predicate
    predicate ListControl(xs:List(Int)) = defined(xs) end predicate
    predicate DefinedBadListCall = defined([ValueHelper("wrong")]) end predicate
    predicate DefinedGoodListCall = defined([ValueHelper(1)]) end predicate
    predicate LoopA(xs:List(Int)) = LoopB(xs) end predicate
    predicate LoopB(ys:List(Int)) = LoopA((ys)) end predicate
    predicate ForwardList(xs:List(Int)) = ListControl(xs) end predicate
    predicate AliasListLoop(xs:List(Int)) = let same = xs in AliasListLoop(same) end predicate
    predicate NestedAliasLoop(xs:List(Int)) = let same = (xs) in let again = same in NestedAliasLoop(again) end predicate
    predicate ScalarChangeLoop(xs:List(Int), n:Int) = ScalarChangeLoop(xs, n + 1) end predicate
    predicate DuplicateListLoop(xs:List(Int), ys:List(Int)) = DuplicateListLoop(xs, xs) end predicate
    predicate ShadowedAliasLoop(xs:List(Int)) = let same = xs in let same = [1] in ShadowedAliasLoop(same) end predicate
    predicate DefinedBadProductCall = defined(product a: ValueHelper("wrong") end product) end predicate
    predicate DefinedGoodProductCall = defined(product a: ValueHelper(1) end product) end predicate
    predicate Permute(xs:List(Int), ys:List(Int)) = Permute(ys, xs) end predicate
    predicate PermuteA(xs:List(Int), ys:List(Int)) = PermuteB(ys, xs) end predicate
    predicate PermuteB(xs:List(Int), ys:List(Int)) = PermuteA(xs, ys) end predicate
    predicate PermuteControls(xs:List(Int), ys:List(Int)) = PermuteTarget(ys, xs) end predicate
    predicate PermuteTarget(xs:List(Int), ys:List(Int)) = defined(xs) and defined(ys) end predicate
    term HoldX(p: exact product X: List(U₀) end product):Int = 1 end term
    term HoldY(p: exact product Y: List(U₀) end product):Int = 1 end term
    type CallProductCycle = recursive X . List(Restricted(Int, n => HoldX(product X: [List(X)] end product) = 1)) end type
    type CallProductRenamed = recursive X . List(Restricted(Int, n => HoldY(product Y: [List(X)] end product) = 1)) end type
    type CallProductNoCycle = recursive X . List(Restricted(Int, n => HoldX(product X: [List(Int)] end product) = 1)) end type
    type MatchOption = sum Some: Int end sum end type
    type MembershipProductCycle = recursive X . List(Restricted(Int, n => n belongs to (product X: List(X) end product).X)) end type
    type MembershipProductRenamed = recursive X . List(Restricted(Int, n => n belongs to (product Y: List(X) end product).Y)) end type
    type MembershipProductNoCycle = recursive X . List(Restricted(Int, n => n belongs to (product X: List(Int) end product).X)) end type
    type MembershipProductDescriptor = recursive X . List(Restricted(Int, n => n belongs to (product X:Int item:Literal(X) end product))) end type
    type MatchProductCycle = recursive X . List(Restricted(Int, n => match (product X: List(X), tagValue: Some(1) end product).tagValue case Some(i) then i = 1 end case end match)) end type
    type MatchProductRenamed = recursive X . List(Restricted(Int, n => match (product Y: List(X), tagValue: Some(1) end product).tagValue case Some(i) then i = 1 end case end match)) end type
    type MatchProductNoCycle = recursive X . List(Restricted(Int, n => match (product X: List(Int), tagValue: Some(1) end product).tagValue case Some(i) then i = 1 end case end match)) end type
    type MatchResultCycle = recursive X . List(Restricted(Int, n => defined(match Some(1) case Some(i) then product X: List(X) end product end case end match))) end type
    type MatchResultShadow = recursive X . List(Restricted(Int, n => defined(match Some(1) case Some(X) then product X: X end product end case end match))) end type
    type YieldProductCycle = recursive X . List(Restricted(Int, n => cardinality(collect list i in [1] yield product X: List(X) end product end collect) = 1)) end type
    type YieldProductRenamed = recursive X . List(Restricted(Int, n => cardinality(collect list i in [1] yield product Y: List(X) end product end collect) = 1)) end type
    type YieldProductNoCycle = recursive X . List(Restricted(Int, n => cardinality(collect list i in [1] yield product X: List(Int) end product end collect) = 1)) end type
    type YieldMapKeyCycle = recursive X . List(Restricted(Int, n => cardinality(collect map i in [1] where true yield product X: List(X) end product -> i end collect) = 1)) end type
    type YieldMapValueCycle = recursive X . List(Restricted(Int, n => cardinality(collect map i in [1] yield i -> product X: List(X) end product end collect) = 1)) end type
    type YieldProductShadow = recursive X . List(Restricted(Int, n => cardinality(collect list X in [Int] yield product X: List(X) end product end collect) = 1)) end type
    type CallProductDescriptor = recursive X . List(Restricted(Int, n => defined(List(product X:Int item:Literal(X) end product)))) end type
    type LetProductCycle = recursive X . List(Restricted(Int, n => let p = product X: [List(X)] end product in cardinality(p.X) = 1)) end type
    type LetProductRenamed = recursive X . List(Restricted(Int, n => let p = product Y: [List(X)] end product in cardinality(p.Y) = 1)) end type
    type LetProductNoCycle = recursive X . List(Restricted(Int, n => let p = product X: [List(Int)] end product in cardinality(p.X) = 1)) end type
    type LetProductDescriptor = recursive X . List(Restricted(Int, n => let p = exact product X:Int item:Literal(X) end product in defined(p))) end type
    type ProjectedProductNoCycle = recursive X . List(Restricted(Int, n => cardinality((product X: [List(Int)] end product).X) = 1)) end type
    type ComparedProductNoCycle = recursive X . List(Restricted(Int, n => (product X: List(Int) end product) = (product X:Int end product))) end type
    type ListedProductNoCycle = recursive X . List(Restricted(Int, n => exists p in [product X: List(Int) end product] where true end exists)) end type
    type OpaqueProductTypeShadow = recursive X . List(Restricted(Int, n => defined(exact product X:Int item:Literal(X) end product))) end type
    end module`);
  for (const [name, detail] of [["BadTypeField", /project/i], ["BadQualifiedTypeField", /project/i],
    ["BadGroupedTypeField", /project/i], ["BadRestrictedTypeField", /project/i], ["BadGroupedRestrictionIndex", /index/i],
    ["Loop", /recurs/i], ["Again", /recurs/i], ["Left", /recurs/i], ["BrokenAlias", /recurs/i], ["GuardOutside", /recurs/i], ["PredicateCycle", /recurs/i], ["PredicateThroughList", /recurs/i]] as const) {
    const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.match(result.reason, detail);
    assert.equal(result.span.file, "main.uv");
    if (name.startsWith("Bad")) assert.ok(result.span.start.column > 40, "locate the offending postfix suffix");
  }
  assert.deepEqual(language.evaluateExecutable(plan(spec, "GoodGroupedRestriction"), []), evaluated(true));
  for (const name of ["QuantifiedScalarCycle", "QuantifiedBadCall", "RestrictedCycle", "DefinedBadCall", "ListLoop", "ListLoopOpaque", "DefinedBadListCall", "LoopA", "LoopB", "DefinedBadProductCall", "Permute", "PermuteA", "PermuteB", "AliasListLoop", "NestedAliasLoop", "ScalarChangeLoop", "DuplicateListLoop", "ScalarQuantifierSource", "ScalarForallSource", "BadCardinality", "BadCardinalityResult", "BadCodeUnits", "BadKeys", "BadEntries", "BadRepeatCount", "BadFoldSource", "BadRepeatBody", "BadRepeatResult", "BadFoldElement", "BadFoldAliasElement", "BadRepeatAccumulator", "BadFoldAccumulator", "BadQuantifierElement", "BadQuantifierAliasElement", "BadQuantifierLetSource", "BadFoldLetSource", "BadQuantifierIfSource", "BadFoldIfSource"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics["invalid-model"], 1);
  }
  for (const name of ["PredicateCycle", "PredicateThroughList", "DefinedCycle", "IndirectDefinedCycle", "QuantifiedCycle", "ProductPredicateCycle", "SumPredicateCycle", "BadElCycle", "BadElNestedCycle", "BadExplicitCycle", "BadExplicitPredicateCycle", "OpaqueBinderCycle", "OpaqueQuantifierCycle", "OpaqueProductCycle", "OpaqueProductPlain", "ListedProductCycle", "ListedProductRenamed", "ComparedProductCycle", "ComparedProductRenamed", "ComparedProductRight", "ProjectedProductCycle", "ProjectedProductRenamed", "LetProductCycle", "LetProductRenamed", "CallProductCycle", "CallProductRenamed", "YieldProductCycle", "YieldProductRenamed", "YieldMapKeyCycle", "YieldMapValueCycle", "MatchProductCycle", "MatchProductRenamed", "MatchResultCycle", "MembershipProductCycle", "MembershipProductRenamed"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model");
    assert.equal(language.analyzeModel(result, [[]]).diagnostics["invalid-model"], 1);
  }
  for (const name of ["A", "B", "Single", "RestrictedList", "SoundDefined", "ProductGuarded", "SumGuarded", "GoodEl", "GoodExplicitCycle", "GoodExplicitProduct", "OpaqueShadow", "OpaqueNoCycle", "OpaqueProductTypeShadow", "ListedProductNoCycle", "ComparedProductNoCycle", "ProjectedProductNoCycle", "LetProductNoCycle", "LetProductDescriptor", "CallProductNoCycle", "CallProductDescriptor", "YieldProductNoCycle", "YieldProductShadow", "MatchProductNoCycle", "MatchResultShadow", "MembershipProductNoCycle", "MembershipProductDescriptor", "AppliedShorthand", "AppliedExplicit", "AppliedGrouped", "AppliedAlias", "AppliedDependent", "AppliedDependentExact", "AppliedDependentAlias", "QuantifiedScalarControl", "QuantifiedGoodCall", "RestrictedControl", "DefinedGoodCall", "ListControl", "DefinedGoodListCall", "ForwardList", "DefinedGoodProductCall", "PermuteControls", "ShadowedAliasLoop", "ListQuantifierSource", "GoodCardinality", "GoodCodeUnits", "GoodKeysAndEntries", "GoodRepeat", "GoodFold", "GoodRepeatResult", "GoodFoldElement", "GoodQuantifierElement", "GoodQuantifierLetSource", "GoodFoldLetSource", "GoodQuantifierIfSource", "GoodFoldIfSource"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "unsupported", name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics.unsupported, 1);
  }
});

test("oracle locates scalar type projections in a value operand regardless of grouping", async (t) => {
  const spec = await model(t, `module Main
    type Num = Int end type
    predicate Direct = Num.phantom = 1 end predicate
    predicate Grouped = ((Num)).phantom = 1 end predicate
    predicate Constructed = (Restricted(Int, x => x >= 0))[0] = 1 end predicate
    predicate Ungrouped = Restricted(Int, x => x >= 0).phantom = 1 end predicate
    predicate Scalar(x:String) = ((x)).phantom = 1 end predicate
    predicate BadGroupedListDescriptor = (List(Int))[0] = 1 end predicate
    predicate PrimitiveIndex = Int[0] = 1 end predicate
    predicate GroupedPrimitiveIndex = (Int)[0] = 1 end predicate
    predicate PrimitiveDomainIndex = 1 belongs to Int[0] end predicate
    predicate StringIndex = String[0] = 1 end predicate
    predicate ListIndex = ([1])[0] = 1 end predicate
    predicate TypeListIndex = 1 belongs to ([Int])[0] end predicate
    predicate NestedTypeListIndex = 1 belongs to (([Int, String]))[0] end predicate
    predicate BoundTypeIndex = let xs = [Int] in 1 belongs to xs[0] end predicate
    term Types:List(U₀) = [Int] end term
    predicate NamedTypeIndex = 1 belongs to Types[0] end predicate
    predicate GroupedNamedTypeIndex = 1 belongs to (Types)[0] end predicate
    term ScalarValue:Num = 1 end term
    predicate BadNamedValueIndex = 1 belongs to ScalarValue[0] end predicate
    predicate BadBoundValueIndex = let x = ScalarValue in 1 belongs to x[0] end predicate
    predicate BadBoundListIndex = let xs = [Int] in 1 belongs to xs["zero"] end predicate
    predicate BadNamedListIndex = 1 belongs to Types["zero"] end predicate
    predicate BadLiteralListIndex = ([1])["zero"] = 1 end predicate
    term Values(n:Num):List(Int) = [n] end term
    term Choose(n:Num):U₀ = Int end term
    predicate BadProjectedCall = Values("bad")[0] = 1 end predicate
    predicate BadTypeCall = 1 belongs to Choose("bad") end predicate
    predicate GoodProjectedCall = Values(1)[0] = 1 end predicate
    predicate GoodTypeCall = 1 belongs to Choose(1) end predicate
    type Bounded(n:Num) = Restricted(Int, x => x <= n) end type
    predicate BadTypeApplication = 1 belongs to Bounded("bad") end predicate
    predicate GoodTypeApplication = 1 belongs to Bounded(2) end predicate
    predicate BadListDomain = 1 belongs to List(ScalarValue) end predicate
    predicate GoodListDomain = 1 belongs to List(Num) end predicate
    predicate BadNestedListDomain = 1 belongs to List(Bounded("bad")) end predicate
    predicate BadMapDomain = 1 belongs to Map(List(Num), ScalarValue) end predicate
    predicate BadTypeEquality = Bounded("bad") = Int end predicate
    predicate BadListEquality = List(ScalarValue) = Int end predicate
    predicate BadNestedTypeEquality = Int = (List(Bounded("bad"))) end predicate
    predicate GoodTypeEquality = Bounded(2) = Int end predicate
    predicate GoodListEquality = List(Num) = Int end predicate
    type DependentMap = Map(Int, key => Literal(key)) end type
    predicate DependentMapMembership = 1 belongs to Map(Int, key => Literal(key)) end predicate
    predicate DependentMapEquality = Map(Int, key => Literal(key)) = DependentMap end predicate
    predicate BadDependentMap = 1 belongs to Map(Int, key => key) end predicate
    type BadLiteralRange = Map(String, key => Literal(key + 1)) end type
    predicate BadLiteralMembership = 1 belongs to Map(String, key => Literal(key + 1)) end predicate
    predicate BadLiteralEquality = Map(String, key => Literal(key + 1)) = DependentMap end predicate
    type GoodLiteralRange = Map(Int, key => Literal(key + 1)) end type
    type StringKey = Literal("k") end type
    type BadSingletonKey = Map(Literal("k"), key => Literal(key + 1)) end type
    predicate BadSingletonMembership = 1 belongs to Map(StringKey, key => Literal(key + 1)) end predicate
    predicate BadSingletonEquality = Map(Literal("k"), key => Literal(key + 1)) = DependentMap end predicate
    type GoodSingletonKey = Map(Literal(7), key => Literal(key + 1)) end type
    type BadConvertedKey = Map(Literal(fromCodeUnits([107])), key => Literal(key + 1)) end type
    predicate BadConvertedMembership = 1 belongs to Map(Literal(fromCodeUnits([107])), key => Literal(key + 1)) end predicate
    predicate BadConvertedEquality = Map(Literal(fromCodeUnits([107])), key => Literal(key + 1)) = DependentMap end predicate
    type BadIntersectionKey = Map(Intersect(String, String), key => Literal(key + 1)) end type
    type GoodConvertedKey = Map(Literal(fromCodeUnits([107])), key => Literal(key ++ "a")) end type
    type GoodIntersectionKey = Map(Intersect(Int, Int), key => Literal(key + 1)) end type
    predicate NestedListIndex = (([1] ++ [2]))[0] = 1 end predicate
    end module`);
  for (const [name, line, column] of [["Direct", 3, 27], ["Grouped", 4, 32],
    ["Constructed", 5, 59], ["Ungrouped", 6, 55], ["Scalar", 7, 39], ["PrimitiveIndex", 9, 35], ["GroupedPrimitiveIndex", 10, 44],
    ["PrimitiveDomainIndex", 11, 54], ["StringIndex", 12, 35],
    ["BadNamedValueIndex", 21, 60], ["BadBoundValueIndex", 22, 73]] as const) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(result.span.start.line, line);
    assert.equal(result.span.start.column, column, name);
  }
  for (const name of ["BadBoundListIndex", "BadNamedListIndex", "BadLiteralListIndex", "BadProjectedCall", "BadTypeCall", "BadTypeApplication"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.match(result.reason, /Int.*String/);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics["invalid-model"], 1);
  }
  for (const name of ["BadGroupedListDescriptor", "BadListDomain", "BadNestedListDomain", "BadMapDomain", "BadTypeEquality", "BadListEquality", "BadNestedTypeEquality", "BadDependentMap", "BadLiteralRange", "BadLiteralMembership", "BadLiteralEquality", "BadSingletonKey", "BadSingletonMembership", "BadSingletonEquality", "BadConvertedKey", "BadConvertedMembership", "BadConvertedEquality", "BadIntersectionKey"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics["invalid-model"], 1);
  }
  for (const name of ["ListIndex", "NestedListIndex", "TypeListIndex", "NestedTypeListIndex", "BoundTypeIndex", "NamedTypeIndex", "GroupedNamedTypeIndex", "GoodProjectedCall", "GoodTypeCall", "GoodTypeApplication", "GoodListDomain", "GoodTypeEquality", "GoodListEquality", "DependentMap", "DependentMapMembership", "DependentMapEquality", "GoodLiteralRange", "GoodSingletonKey", "GoodConvertedKey", "GoodIntersectionKey"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "unsupported", name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics.unsupported, 1);
  }
});

test("unsupported operators still reject known wrong scalar operand sorts", async (t) => {
  const spec = await model(t, `module Main
    type Num = Int end type
    type Text = String end type
    term x:Num = 1 end term
    term s:Text = "a" end term
    predicate BadConcat = x ++ x = x end predicate
    predicate BadConcatRight = s ++ x = s end predicate
    predicate BadConcatMixed = s ++ s + x = s end predicate
    predicate BadIn = x in x end predicate
    predicate BadNotIn = x not in x end predicate
    predicate BadUnion = (x union x) = x end predicate
    predicate ValidConcat = s ++ s = s end predicate
    predicate ValidLists = ([x] ++ [x]) = [x, x] end predicate
    predicate ValidIn = x in [x] end predicate
    predicate BadMixedConcat = s ++ [1] = "x" end predicate
    predicate BadReverseConcat = [1] ++ s = "x" end predicate
    predicate BadConcatIn = "x" in (s ++ s) end predicate
    predicate BadNestedConcat = (s ++ s) ++ [1] = "x" end predicate
    predicate ValidConcatIn = x in ([x] ++ [x]) end predicate
    predicate NeedsInt(n:Num) = n = 1 end predicate
    predicate BadConcatArgument = NeedsInt(s ++ "y") end predicate
    predicate BadConditionalType = x belongs to (if true then x else s) end predicate
    predicate BadConcatConditionalType = x belongs to (if true then s ++ s else s) end predicate
    predicate ValidConcatType = x belongs to (if true then Num else Text) end predicate
    term Joined(value:Text):Text = value ++ s end term
    predicate BadCallBodyUnsupported = Joined(1) = s end predicate
    predicate GoodCallBodyUnsupported = Joined(s) = s end predicate
    predicate BadUnsupportedCallResult = NeedsInt(Joined(s)) end predicate
    predicate BadUnsupportedCallType = x belongs to Joined(s) end predicate
    predicate BadLetArgument = NeedsInt((let result = Joined("x") in result)) end predicate
    predicate BadLetReturnSort = NeedsInt((let ignored = Joined(s) in s)) end predicate
    predicate BadLetIsNotType = x belongs to (let result = Joined(s) in result) end predicate
    predicate SoundLetArgument = NeedsInt((let result = Joined(s) in x)) end predicate
    predicate SoundLetComparison = (let result = Joined(s) in result) = s end predicate
    predicate Gate = forall n:Int where n = n end forall end predicate
    predicate BadConditionalArgument = NeedsInt((if Gate then s else s)) end predicate
    predicate SoundConditionalArgument = NeedsInt((if Gate then x else x)) end predicate
    predicate BadRhsArithmetic = ((let result = Joined(s) in 1) + s) = 2 end predicate
    predicate BadRhsLogic = (Joined(s) = s) and s end predicate
    predicate BadRhsComparison = (let result = Joined(s) in 1) < s end predicate
    predicate BadRhsMembership = Joined(s) belongs to s end predicate
    predicate SoundRhsArithmetic = ((let result = Joined(s) in 1) + x) = 2 end predicate
    predicate SoundRhsLogic = (Joined(s) = s) and Gate end predicate
    type Base = Restricted(Int, n => Joined(s) = s and n >= 0) end type
    type BadOuter = Restricted(Base, n => n + s > 0) end type
    type SoundOuter = Restricted(Base, n => n + 1 > 0) end type
    predicate BadBasePredicate = 1 belongs to BadOuter end predicate
    predicate SoundBasePredicate = 1 belongs to SoundOuter end predicate
    term Pick(xs:List(Int), n:Num):Num = n end term
    predicate BadLaterArgument = Pick([1], s) = x end predicate
    predicate SoundLaterArgument = Pick([1], x) = x end predicate
    predicate BadFirstArgument = Pick(s, x) = x end predicate
    term Values:List(Int) = [1] end term
    predicate ValidListLookup = Values[0] = x end predicate
    end module`);
  for (const [name, line] of [["BadConcat", 6], ["BadConcatRight", 7], ["BadConcatMixed", 8], ["BadIn", 9], ["BadNotIn", 10], ["BadUnion", 11], ["BadMixedConcat", 15], ["BadReverseConcat", 16], ["BadConcatIn", 17], ["BadNestedConcat", 18], ["BadConcatArgument", 21], ["BadConditionalType", 22], ["BadConcatConditionalType", 23], ["BadCallBodyUnsupported", 26],
    ["BadUnsupportedCallResult", 28], ["BadUnsupportedCallType", 29], ["BadLetArgument", 30],
    ["BadLetReturnSort", 31], ["BadLetIsNotType", 32], ["BadConditionalArgument", 36], ["BadRhsArithmetic", 38], ["BadRhsLogic", 39], ["BadRhsComparison", 40],
    ["BadRhsMembership", 41], ["BadBasePredicate", 45], ["BadLaterArgument", 50], ["BadFirstArgument", 52]] as const) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(result.span.start.line, line, name);
    const analysis = language.analyzeModel(result, [[]]);
    assert.equal(analysis.complete, false);
    assert.equal(analysis.diagnostics["invalid-model"], 1);
    assert.equal(analysis.diagnostics.unsupported, 0);
  }
  for (const name of ["ValidConcat", "ValidLists", "ValidIn", "ValidConcatIn", "ValidConcatType", "GoodCallBodyUnsupported", "SoundLetArgument", "SoundLetComparison", "SoundConditionalArgument", "SoundRhsArithmetic", "SoundRhsLogic", "SoundBasePredicate", "SoundLaterArgument", "ValidListLookup"]) {
    assert.equal(language.createSpecificationOracle(spec, language.declarationId(["Main", name])).kind, "unsupported", name);
  }
});

test("concatenated and declared list sources retain known member sorts", async (t) => {
  const spec = await model(t, `module Main
    type Count = Int end type
    type TextList = List(String) end type
    term RequireInt(value:Count):Int = value end term
    term Texts:TextList = ["a"] end term
    term Counts(n:Int):List(Int) = [n] end term
    predicate BadConcatQuantifier = forall item in (["a"] ++ ["b"]) where RequireInt(item) = 0 end forall end predicate
    predicate BadConcatFold = fold((["a"] ++ ["b"]), 0, (item,a) => item+a) = 0 end predicate
    predicate BadNamedQuantifier = forall item in Texts where RequireInt(item) = 0 end forall end predicate
    predicate BadNamedFold = fold(Texts, 0, (item,a) => item+a) = 0 end predicate
    predicate GoodConcat = forall item in ([1] ++ [2]) where RequireInt(item) = 0 end forall end predicate
    predicate GoodNamed = fold(Counts(1), 0, (item,a) => item+a) = 0 end predicate
    predicate BadNamedIndex = RequireInt(Texts[0]) = 0 end predicate
    predicate BadIndexArithmetic = Texts[0] + 1 > 0 end predicate
    predicate BadGroupedIndex = RequireInt((["a"] ++ ["b"])[0]) = 0 end predicate
    predicate BadBoundIndex = let items = ["a"] in RequireInt(items[0]) = 0 end predicate
    predicate GoodNamedIndex = RequireInt(Counts(1)[0]) = 0 end predicate
    predicate GoodBoundIndex = let items = [1] in RequireInt(items[0]) = 0 end predicate
    term IntItems:List(Int) = [1] end term
    predicate BadMembershipIndex = 1 belongs to IntItems[0] end predicate
    predicate BadGroupedMembershipIndex = 1 belongs to ((IntItems))[0] end predicate
    predicate BadLiteralMembershipIndex = 1 belongs to ([1])[0] end predicate
    predicate GoodGroupedMembershipIndex = 1 belongs to ([Int])[0] end predicate
    predicate BadChainedMembershipIndex = 1 belongs to IntItems[0][0] end predicate
    predicate BadGroupedChainedIndex = 1 belongs to (IntItems[0])[0] end predicate
    predicate BadLiteralChainedIndex = ([1])[0][0] = 1 end predicate
    predicate BadBoundChainedIndex = let items = [1] in items[0][0] = 1 end predicate
    predicate GoodChainedTypeIndex = 1 belongs to ([[Int]])[0][0] end predicate
    type IntGrid = List(List(Int)) end type
    term Grid:IntGrid = [[1]] end term
    term MapGrid:Map(Int,List(Int)) = map 0 -> [1] end map end term
    term StringKeyGrid:Map(String,List(Int)) = map "key" -> [1] end map end term
    predicate BadMapMembership = 1 belongs to MapGrid[0][0] end predicate
    predicate BadMapThirdIndex = MapGrid[0][0][0] = 1 end predicate
    predicate BadGroupedMapMembership = 1 belongs to (StringKeyGrid["key"])[0] end predicate
    predicate GoodMapLookup = MapGrid[0][0] = 1 end predicate
    type TextKey = String end type
    type StringGrid = Map(TextKey,List(Int)) end type
    term AliasedMap:StringGrid = map "x" -> [1] end map end term
    term Maps:List(StringGrid) = [AliasedMap] end term
    predicate BadMapKey = AliasedMap[0][0] = 1 end predicate
    predicate BadGroupedMapKey = (AliasedMap)[0][0] = 1 end predicate
    predicate BadNestedMapKey = Maps[0][0][0] = 1 end predicate
    predicate GoodStringMapLookup = AliasedMap["x"][0] = 1 end predicate
    predicate GoodNestedMapLookup = Maps[0]["x"][0] = 1 end predicate
    predicate BadCodeUnitMembership = 1 belongs to codeUnits("a")[0] end predicate
    predicate BadCodeUnitSecondIndex = codeUnits("a")[0][0] = 97 end predicate
    predicate GoodCodeUnitLookup = codeUnits("a")[0] = 97 end predicate
    term IntSet:Set(Int) = set[1] end term
    term TextUnits:List(String) = ["x"] end term
    predicate BadSetLookup = IntSet[0] = 1 end predicate
    predicate BadGroupedSetLookup = (set[1])[0] = 1 end predicate
    predicate BadNestedSetLookup = ([IntSet])[0][0] = 1 end predicate
    predicate BadCodeUnitList = fromCodeUnits(["x"]) = "x" end predicate
    predicate BadNamedCodeUnitList = fromCodeUnits(TextUnits) = "x" end predicate
    predicate GoodCodeUnitList = fromCodeUnits([120]) = "x" end predicate
    predicate GoodEmptyCodeUnitList = fromCodeUnits([]) = "" end predicate
    predicate BadMixedCodeUnitList = fromCodeUnits([65,"x"]) = "" end predicate
    predicate BadMixedCodeUnitAlias = let xs = [65,"x"] in fromCodeUnits(xs) = "" end predicate
    predicate BadMixedCodeUnitConcat = fromCodeUnits([65] ++ ["x"]) = "" end predicate
    predicate BadMixedCodeUnitBranches = fromCodeUnits(if true then [65,"x"] else ["y",66]) = "" end predicate
    predicate BadListDescriptorIndex = List(Int)[0] = 1 end predicate
    predicate BadSetDescriptorIndex = Set(Int)[0] = 1 end predicate
    predicate BadGroupedDescriptorIndex = (List(Int))[0] = 1 end predicate
    predicate BadNamedDescriptorIndex = IntGrid[0] = 1 end predicate
    predicate GoodListValueLookup = [1][0] = 1 end predicate
    predicate BadBoundDescriptorIndex = let T = Int in T[0] = 0 end predicate
    predicate BadUnitIndex = Unit[0] = 0 end predicate
    term UnitValue:Unit = unit end term
    type UnitAlias = Unit end type
    term AliasedUnit:UnitAlias = unit end term
    predicate BadUnitValueIndex = unit[0] = 0 end predicate
    predicate BadNamedUnitValueIndex = UnitValue[0] = 0 end predicate
    predicate BadBoundUnitValueIndex = let u = AliasedUnit in u[0] = 0 end predicate
    predicate BadUnitCodeUnits = fromCodeUnits([unit]) = "A" end predicate
    predicate BadTypeCodeUnits = fromCodeUnits([Int]) = "A" end predicate
    predicate BadDescriptorLookupCodeUnits = fromCodeUnits([Int][0]) = "A" end predicate
    predicate BadDescriptorLookupArithmetic = [Int][0] + 1 = 2 end predicate
    predicate BadDescriptorConcat = [Int][0] ++ "x" = "x" end predicate
    predicate GoodLookupConcat = ["a"][0] ++ "x" = "ax" end predicate
    predicate BadMixedLookupArithmetic = [true,"x"][0] + 1 = 2 end predicate
    predicate BadNestedMixedLookupArithmetic = let xs = [[true,"x"]] in xs[0][0] + 1 = 2 end predicate
    predicate GoodIntLookupArithmetic = [1,2][0] + 1 = 2 end predicate
    predicate BadConditionalMixedRepeat = let n = if true then [true,"x"][0] else [false,"y"][0] in repeat(n, 0, (i,a) => a+i) = 0 end predicate
    predicate GoodConditionalMixedRepeat = let n = if true then [1,true][0] else [2,false][0] in repeat(n, 0, (i,a) => a+i) = 0 end predicate
    predicate BadNestedMixedCodeUnits = fromCodeUnits([[true,"x"]][0]) = "a" end predicate
    predicate BadNestedComputedCodeUnits = fromCodeUnits([[[true,"x"][0]]][0]) = "a" end predicate
    predicate GoodNestedMixedCodeUnits = fromCodeUnits([[65,66]][0]) = "AB" end predicate
    predicate BadConditionalEmptyListJoin = (if true then ["x"] else [])[0] + 1 = 2 end predicate
    predicate GoodConditionalEmptyListJoin = (if true then [1] else [])[0] + 1 = 2 end predicate
    predicate BadConditionalEmptyRepeatResult = (["x"] ++ repeat(1, [], (i,a) => if i = 0 then a else []))[0] + 1 = 2 end predicate
    predicate BadConditionalEmptyFoldResult = (fold([1], [], (i,a) => let b = a in if i = 0 then [] else b ++ []) ++ ["x"])[0] + 1 = 2 end predicate
    predicate GoodConditionalEmptyRepeatResult = ([1] ++ repeat(1, [], (i,a) => if i = 0 then a else []))[0] + 1 = 2 end predicate
    predicate PossibleIntConditionalNonemptyResult = (repeat(1, [], (i,a) => if i = 0 then [1] else a) ++ ["x"])[0] + 1 = 2 end predicate
    term EntryMap:Map(Int,List(String)) = map 1 -> ["x"] end map end term
    predicate BadConditionalEntryValue = forall e in (if true then entries(map 1 -> "a" end map) else entries(map 2 -> "b" end map)) where e.value + 1 = 2 end forall end predicate
    predicate GoodConditionalEntryKey = forall e in (if true then entries(map 1 -> "a" end map) else entries(map 2 -> "b" end map)) where e.key + 1 = 2 end forall end predicate
    predicate BadEntryOfConditionalMap = forall e in entries(if true then map "a" -> 1 end map else map "b" -> 2 end map) where e.key + 1 = 2 end forall end predicate
    predicate BadConditionalEntryProjection = forall e in entries(EntryMap) where (if true then e else e).value[0] + 1 = 2 end forall end predicate
    predicate PossibleIntConditionalEntryValue = forall e in (if true then entries(map 1 -> 1 end map) else entries(map 2 -> "b" end map)) where e.value + 1 = 2 end forall end predicate
    term NamedProduct: exact product key:Int value:String end product = product key:1 value:"x" end product end term
    term NamedNestedProduct: List(exact product payload:List(String) end product) = [product payload:["x"] end product] end term
    predicate BadNamedProductField = NamedProduct.value + 1 = 0 end predicate
    predicate GoodNamedProductField = NamedProduct.key + 1 = 0 end predicate
    predicate BadNamedNestedProductField = NamedNestedProduct[0].payload[0] + 1 = 0 end predicate
    predicate BadAliasedNamedProductField = let p = NamedProduct in p.value + 1 = 0 end predicate
    predicate BadProductField = (product key: 1 value: "x" end product).value + 1 = 0 end predicate
    predicate GoodProductField = (product key: 1 value: "x" end product).key + 1 = 0 end predicate
    predicate BadNestedProductField = (product payload: product data: ["x"] end product end product).payload.data[0] + 1 = 0 end predicate
    predicate BadProductFoldField = forall e in entries(map 1 -> "x" end map) where fold([1], e, (i,a) => if i = 1 then a else product key: 2 value: "y" end product).value + 1 = 0 end forall end predicate
    predicate PossibleIntProductField = (if true then product value: "x" end product else product value: 1 end product).value + 1 = 0 end predicate
    predicate BadConditionalFoldEntryResult = forall e in entries(map 1 -> "x" end map) where fold([1], e, (i,a) => if i = 1 then a else e).value + 1 = 0 end forall end predicate
    predicate BadConditionalRepeatEntryResult = forall e in entries(EntryMap) where repeat(1, e, (i,a) => let b = a in if i = 0 then e else b).value[0] + 1 = 0 end forall end predicate
    predicate GoodConditionalFoldEntryResult = forall e in entries(map 1 -> "x" end map) where fold([1], e, (i,a) => if i = 1 then a else e).key + 1 = 0 end forall end predicate
    predicate PossibleIntConditionalEntryResult = forall e in entries(map 1 -> "x" end map), f in entries(map 2 -> 3 end map) where repeat(1, e, (i,a) => if i = 0 then f else a).value + 1 = 4 end forall end predicate
    predicate BadEntryAccumulatorField = forall e in entries(map 1 -> "x" end map) where fold([1], e, (item,acc) => let x = acc.value + 1 in acc) = e end forall end predicate
    predicate GoodEntryAccumulatorField = forall e in entries(map 1 -> "x" end map) where fold([1], e, (item,acc) => let x = acc.key + 1 in acc) = e end forall end predicate
    predicate BadEntryAccumulatorResult = forall e in entries(EntryMap) where repeat(1, e, (i,acc) => acc).value[0] + 1 = 2 end forall end predicate
    predicate GoodEntryAccumulatorResult = forall e in entries(EntryMap) where repeat(1, e, (i,acc) => acc).key + 1 = 2 end forall end predicate
    predicate BadIndependentEntryAccumulatorResult = forall e in entries(EntryMap), f in entries(EntryMap) where fold([1], e, (i,acc) => f).value[0] + 1 = 2 end forall end predicate
    predicate BadEntryValueArithmetic = forall e in entries(map 1 -> "x" end map) where e.value + 1 = 2 end forall end predicate
    predicate GoodEntryKeyArithmetic = forall e in entries(map 1 -> "x" end map) where e.key + 1 = 2 end forall end predicate
    predicate BadEntryValueFold = fold(entries(map 1 -> "x" end map), 0, (e,a) => e.value + a) = 2 end predicate
    predicate BadNestedEntryValue = forall e in entries(EntryMap) where ((e).value)[0] + 1 = 2 end forall end predicate
    predicate GoodNamedEntryKey = forall e in entries(EntryMap) where e.key + 1 = 2 end forall end predicate
    predicate GoodEntryTypeVariants = forall e in entries(map 1 -> "x", 2 -> 1 end map) where e.value + 1 = 2 end forall end predicate
    predicate BadEntryFold = fold(entries(map 1 -> "x" end map), 0, (e,a) => e + 1) = 0 end predicate
    predicate BadEntryQuantifier = forall e in entries(map 1 -> "x" end map) where e+1 = 0 end forall end predicate
    predicate GoodEntryFold = fold(entries(map 1 -> "x" end map), 0, (e,a) => a+1) = 1 end predicate
    predicate GoodMapKeyQuantifier = forall e in keys(map 1 -> "x" end map) where e+1 = 0 end forall end predicate
    predicate BadEmptyRepeatConcatIndex = (["x"] ++ repeat(1, [], (i,a) => []))[0] + 1 = 2 end predicate
    predicate BadEmptyFoldConcatIndex = (fold([1], [], (i,a) => []) ++ ["x"])[0] + 1 = 2 end predicate
    predicate BadNestedEmptyIterationIndex = (["x"] ++ repeat(1, [], (i,a) => fold([i], [], (j,b) => [])))[0] + 1 = 2 end predicate
    predicate GoodEmptyRepeatConcatIndex = ([1] ++ repeat(1, [], (i,a) => []))[0] + 1 = 2 end predicate
    predicate GoodEmptyFoldConcatIndex = (fold([1], [], (i,a) => []) ++ [1])[0] + 1 = 2 end predicate
    predicate PossibleIntNonemptyRepeatIndex = (repeat(1, [], (i,a) => [1]) ++ ["x"])[0] + 1 = 2 end predicate
    predicate PossibleIntNonemptySeedIndex = (fold([], [1], (i,a) => []) ++ ["x"])[0] + 1 = 2 end predicate
    predicate BadStringConcatChainIndex = (["x"] ++ [] ++ ["y"])[0] + 1 = 2 end predicate
    predicate BadRepeatConditionalChainIndex = repeat(1, ["x"], (i,a) => if i = 0 then a ++ [] ++ ["x"] else ["x"] ++ a)[0] + 1 = 2 end predicate
    predicate BadFoldConditionalChainIndex = fold([1], ["x"], (i,a) => if i = 0 then a ++ [] ++ ["x"] else ["x"] ++ a)[0] + 1 = 2 end predicate
    predicate GoodIntConcatChainIndex = ([1] ++ [] ++ [2])[0] + 1 = 2 end predicate
    predicate GoodRepeatConditionalChainIndex = repeat(1, [1], (i,a) => if i = 0 then a ++ [] ++ [2] else [3] ++ a)[0] + 1 = 2 end predicate
    predicate PossibleIntConcatChainIndex = (["x"] ++ [] ++ [1])[0] + 1 = 2 end predicate
    predicate BadRepeatConditionalAppendIndex = repeat(1, ["x"], (i,a) => if i = 0 then a ++ [] else a ++ ["x"])[0] + 1 = 2 end predicate
    predicate BadFoldConditionalAppendIndex = fold([1], ["x"], (i,a) => if i = 0 then a ++ [] else (let b = a in ["y"] ++ b))[0] + 1 = 2 end predicate
    predicate GoodRepeatConditionalAppendIndex = repeat(1, [1], (i,a) => if i = 0 then a ++ [] else a ++ [2])[0] + 1 = 2 end predicate
    predicate GoodFoldConditionalAppendIndex = fold([1], [1], (i,a) => if i = 0 then a ++ [] else [2] ++ a)[0] + 1 = 2 end predicate
    predicate PossibleIntConditionalAppendIndex = repeat(2, ["x"], (i,a) => if i = 0 then a ++ [] else [1] ++ a)[0] + 1 = 2 end predicate
    predicate BadRepeatConditionalEmptyIndex = repeat(1, ["x"], (i,a) => if i >= 0 then a ++ [] else a)[0] + 1 = 2 end predicate
    predicate BadFoldConditionalEmptyIndex = fold([1], ["x"], (i,a) => if i >= 0 then (let empty = [] in empty ++ a) else a)[0] + 1 = 2 end predicate
    predicate GoodRepeatConditionalEmptyIndex = repeat(1, [1], (i,a) => if i >= 0 then a ++ [] else a)[0] + 1 = 2 end predicate
    predicate GoodFoldConditionalEmptyIndex = fold([1], [1], (i,a) => if i >= 0 then [] ++ a else a)[0] + 1 = 2 end predicate
    predicate BadRepeatConditionalEmptyAppend = fromCodeUnits(repeat(1, ["x"], (i,a) => if i >= 0 then a ++ [] else a)) = "A" end predicate
    predicate BadFoldConditionalEmptyAppend = fromCodeUnits(fold([1], ["x"], (i,a) => if i >= 0 then (let b = a in [] ++ b) else a)) = "A" end predicate
    predicate BadRepeatConditionalNonemptyAppend = fromCodeUnits(repeat(1, ["x"], (i,a) => if i >= 0 then a ++ [65] else [66] ++ a)) = "A" end predicate
    predicate GoodRepeatConditionalEmptyAppend = fromCodeUnits(repeat(1, [65], (i,a) => if i >= 0 then a ++ [] else a)) = "A" end predicate
    predicate GoodFoldConditionalEmptyAppend = fromCodeUnits(fold([1], [65], (i,a) => if i >= 0 then a ++ [] else a)) = "A" end predicate
    predicate BadRepeatConditionalIdentity = fromCodeUnits(repeat(1, ["x"], (i,a) => if i >= 0 then a else a)) = "A" end predicate
    predicate BadFoldConditionalIdentity = fromCodeUnits(fold([1], ["x"], (i,a) => if i >= 0 then a else (let b = a in b))) = "A" end predicate
    predicate GoodRepeatConditionalIdentity = fromCodeUnits(repeat(1, [65], (i,a) => if i >= 0 then a else a)) = "A" end predicate
    predicate DifferentConditionalOrigins = fromCodeUnits(repeat(1, ["x"], (i,a) => if i >= 0 then [65] else a)) = "A" end predicate
    predicate GoodFoldConditionalIdentity = fromCodeUnits(fold([1], [65], (i,a) => if i >= 0 then a else a)) = "A" end predicate
    predicate BadRepeatNestedInitializer = fromCodeUnits(repeat(1, ["x"], (i,a) => let b = (let c = a in c) in b ++ ["y"])) = "AB" end predicate
    predicate BadFoldNestedInitializer = fromCodeUnits(fold([1], ["x"], (i,a) => let b = (let c = (let d = a in d) in c) in b ++ ["y"])) = "AB" end predicate
    predicate GoodRepeatNestedInitializer = fromCodeUnits(repeat(1, [65], (i,a) => let b = (let c = a in c) in b ++ [66])) = "AB" end predicate
    predicate GoodFoldNestedInitializer = fromCodeUnits(fold([1], [65], (i,a) => let b = (let c = a in c) in b ++ [66])) = "AB" end predicate
    predicate BadRepeatAliasAppend = fromCodeUnits(repeat(1, ["x"], (i,a) => let b = a in b ++ ["y"])) = "AB" end predicate
    predicate BadFoldAliasAppend = fromCodeUnits(fold([1], ["x"], (i,a) => let b = a in let c = b in c ++ ["y"])) = "AB" end predicate
    predicate GoodRepeatAliasAppend = fromCodeUnits(repeat(1, [65], (i,a) => let b = a in b ++ [66])) = "AB" end predicate
    predicate GoodFoldAliasAppend = fromCodeUnits(fold([1], [65], (i,a) => let b = a in b ++ [66])) = "AB" end predicate
    predicate BadRepeatAppendCodeUnits = fromCodeUnits(repeat(1, ["x"], (i,a) => a ++ ["y"])) = "" end predicate
    predicate BadFoldAppendCodeUnits = fromCodeUnits(fold([1], ["x"], (i,a) => a ++ ["y"])) = "" end predicate
    predicate BadFoldPrependCodeUnits = fromCodeUnits(fold([1], ["x"], (i,a) => (["y"] ++ a) ++ ["z"])) = "" end predicate
    predicate BadRepeatMixedAppendCodeUnits = fromCodeUnits(repeat(1, ["x"], (i,a) => a ++ [65])) = "" end predicate
    predicate GoodRepeatAppendCodeUnits = fromCodeUnits(repeat(1, [65], (i,a) => a ++ [66])) = "AB" end predicate
    predicate GoodFoldAppendCodeUnits = fromCodeUnits(fold([1], [65], (i,a) => a ++ [66])) = "AB" end predicate
    predicate BadRepeatNewListCodeUnits = fromCodeUnits(repeat(1, ["x"], (i,a) => ["y"])) = "" end predicate
    predicate BadFoldNewListCodeUnits = fromCodeUnits(fold([1], ["x"], (i,a) => ["y"])) = "" end predicate
    predicate BadFoldNewListIndex = fold([1], ["x"], (i,a) => ["y"])[0] + 1 = 1 end predicate
    predicate GoodRepeatNewListCodeUnits = fromCodeUnits(repeat(1, [65], (i,a) => [66])) = "B" end predicate
    predicate GoodFoldNewListCodeUnits = fromCodeUnits(fold([1], [65], (i,a) => [66])) = "B" end predicate
    predicate BadRepeatIdentityResult = repeat(1, [true,"x"][0], (i,a) => a) + 1 = 1 end predicate
    predicate BadFoldIdentityResult = fold([1], [true,"x"][0], (i,a) => let same = a in same) + 1 = 1 end predicate
    predicate BadRepeatIdentityCodeUnits = fromCodeUnits(repeat(1, ["x"], (i,a) => a)) = "" end predicate
    predicate BadFoldIdentityCodeUnits = fromCodeUnits(fold([1], [[true,"x"][0]], (i,a) => a)) = "" end predicate
    predicate GoodRepeatIdentityCodeUnits = fromCodeUnits(repeat(0, [65], (i,a) => a)) = "A" end predicate
    predicate GoodFoldIdentityResult = fold([1], [0,true][0], (i,a) => a) + 1 = 1 end predicate
    predicate BadFoldSeedAlternatives = fold([1], [true,"x"][0], (i,a) => a+i) = 1 end predicate
    predicate BadRepeatSeedAlternatives = repeat(1, [true,"x"][0], (i,a) => a+i) = 1 end predicate
    predicate BadFoldSeedBodyMismatch = fold([1], [true,"x"][0], (i,a) => i) = 1 end predicate
    predicate GoodFoldSeedAlternatives = fold([1], [0,true][0], (i,a) => a+i) = 1 end predicate
    predicate GoodRepeatSeedAlternatives = repeat(1, [0,true][0], (i,a) => a+i) = 1 end predicate
    predicate BadBoolBranchAlternatives = (if true then [1,"x"][0] else 2=3) = true end predicate
    predicate GoodBoolBranchAlternatives = (if true then [true,"x"][0] else 2=3) = true end predicate
    predicate BadFoldMixedLookup = fold([true,"x"], 0, (i,a) => a+i) = 0 end predicate
    predicate BadForallMixedLookup = forall i in [true,"x"] where i+1 = 0 end forall end predicate
    predicate GoodFoldIntLookup = fold([1,2], 0, (i,a) => a+i) = 0 end predicate
    predicate BadListOfMixedLookups = fromCodeUnits([[true,"x"][0]]) = "a" end predicate
    predicate BadBoundListOfMixedLookups = let xs = [[true,"x"][0]] in fromCodeUnits(xs) = "a" end predicate
    predicate GoodListOfMixedLookups = fromCodeUnits([[65,"x"][0]]) = "A" end predicate
    predicate BadBoundMixedRepeat = let n = [true,"x"][0] in repeat(n, 0, (i,a) => a+i) = 0 end predicate
    predicate BadBoundMixedCodeUnits = let s = [1,true][0] in codeUnits(s) = [97] end predicate
    predicate BadMixedLookupConcat = ([true,1][0] ++ "a") = "a" end predicate
    predicate BadMixedLookupConcatRight = "a" ++ [true,1][0] = "a" end predicate
    predicate GoodBoundMixedRepeat = let n = [1,true][0] in repeat(n, 0, (i,a) => a+i) = 0 end predicate
    predicate GoodMixedLookupConcat = ["a",true][0] ++ "b" = "ab" end predicate
    predicate BadMixedRepeatCount = repeat([true,"x"][0], 0, (i,a) => a+i) = 0 end predicate
    predicate GoodLookupRepeatCount = repeat([1,2][0], 0, (i,a) => a+i) = 0 end predicate
    predicate BadMixedCodeUnitsInput = codeUnits([1,true][0]) = [97] end predicate
    predicate GoodLookupCodeUnitsInput = codeUnits(["a","b"][0]) = [97] end predicate
    predicate BadMixedLookupMapKey = AliasedMap[[1,true][0]][0] = 1 end predicate
    predicate PossibleStringLookupCodeUnits = codeUnits(["a",true][0]) = [97] end predicate
    predicate PossibleIntLookupArithmetic = [1,"x"][0] + 1 = 2 end predicate
    predicate BadDuplicateMap = defined(map "x" -> 1, ("x") -> 2 end map) end predicate
    predicate BadDuplicateNumericMap = defined(map -0 -> 1, 0 -> 2 end map) end predicate
    predicate GoodDistinctMap = defined(map "x" -> 1, "y" -> 2 end map) end predicate
    predicate GoodDifferentKeyTags = defined(map "1" -> 1, 1 -> 2 end map) end predicate
    predicate BadDescriptorQuantifier = forall x in [Int][0] where true end forall end predicate
    predicate GoodLookupQuantifier = forall x in [[1]][0] where true end forall end predicate
    predicate BadDescriptorFold = fold([Int][0], 0, (i,a) => a) = 0 end predicate
    predicate GoodLookupFold = fold([[1]][0], 0, (i,a) => a) = 0 end predicate
    predicate BadBoundDescriptorArithmetic = let t = [Int][0] in t + 1 = 2 end predicate
    predicate GoodCodeUnitsLookupInput = fromCodeUnits([[65]][0]) = "A" end predicate
    predicate BadDescriptorListIndex = let xs = [Int] in xs[0][0] = 0 end predicate
    predicate BadGroupedDescriptorListIndex = ([Int][0])[0] = 0 end predicate
    term Descriptors:List(U₀) = [Int] end term
    type DependentUniverseMap = Map(U₀, k => k) end type
    type DependentUniverseAliasMap = Map(UniverseAlias, k => k) end type
    type InvalidDependentIntMap = Map(Int, k => k) end type
    term TypeKeys:Map(U₀,Int) = map Int -> 1 end map end term
    predicate BadUniverseMapLookup = TypeKeys[0] = 1 end predicate
    predicate GoodUniverseMapLookup = TypeKeys[Int] = 1 end predicate
    predicate BadMixedScalarLookupCodeUnits = fromCodeUnits([true,"s"][0]) = "A" end predicate
    predicate BadMixedScalarBoundLookup = let xs = [true,"s"] in fromCodeUnits(xs[0]) = "A" end predicate
    predicate GoodNestedCodeUnitLookup = fromCodeUnits([[65],[66]][0]) = "A" end predicate
    predicate BadNamedDescriptorListIndex = Descriptors[0][0] = 0 end predicate
    predicate GoodBoundDescriptorList = let xs = [Int] in 1 belongs to xs[0] end predicate
    predicate GoodNamedDescriptorList = 1 belongs to Descriptors[0] end predicate
    predicate BadGroupedNeverIndex = (Never)[0] = 0 end predicate
    predicate BadBoundProductTypeIndex = let T = exact product a:Int end product in T[0] = 0 end predicate
    predicate BadBoundOpenProductTypeIndex = let T = open product a:Int end product in T[0] = 0 end predicate
    predicate BadSumTypeIndex = (sum a:Int end sum)[0] = 0 end predicate
    term Descriptor:U₀ = Int end term
    type UniverseAlias = (U₀) end type
    term ReturnDescriptor(n:Int):UniverseAlias = Int end term
    predicate BadTermDescriptorIndex = Descriptor[0] = 0 end predicate
    predicate BadGroupedTermDescriptorIndex = (ReturnDescriptor(1))[0] = 0 end predicate
    predicate BadBoundTermDescriptorIndex = let T = Descriptor in T[0] = 0 end predicate
    predicate GoodTermDescriptorMembership = 1 belongs to ReturnDescriptor(1) end predicate
    predicate BadBoundGroupedDescriptorIndex = let T = List(Int) in (T)[0] = 0 end predicate
    predicate BadConditionalDescriptorIndex = (if true then Int else String)[0] = 0 end predicate
    predicate BadDifferentCodeUnitBranches = fromCodeUnits(if true then ["x"] else [false]) = "A" end predicate
    predicate BadOneCodeUnitBranch = fromCodeUnits(if true then [65] else [false]) = "A" end predicate
    predicate GoodCodeUnitBranches = fromCodeUnits(if true then [65] else [66]) = "A" end predicate
    predicate BadIntersectIndex = Intersect(List(Int), List(Int))[0] = 0 end predicate
    predicate BadGroupedIntersectIndex = (Intersect(List(Int), List(Int)))[0] = 0 end predicate
    predicate BadSingletonIndex = Literal([1])[0] = 0 end predicate
    predicate BadGroupedSingletonIndex = (Literal([1]))[0] = 0 end predicate
    predicate BadRestrictedIndex = Restricted(List(Int), xs => true)[0] = 0 end predicate
    predicate BadGroupedRestrictedIndex = (Restricted(List(Int), xs => true))[0] = 0 end predicate
    type Wrap(A:U₀) = List(A) end type
    predicate BadAppliedDescriptorIndex = Wrap(Int)[0] = 0 end predicate
    predicate BadGroupedAppliedDescriptorIndex = (Wrap(Int))[0] = 0 end predicate
    type RestrictedGrid = Restricted(IntGrid, grid => true) end type
    term LimitedGrid:RestrictedGrid = [[1]] end term
    term IntersectedGrid:Intersect(IntGrid, IntGrid) = [[1]] end term
    term SingletonGrid:Literal([[1]]) = [[1]] end term
    type WrappedGrid = Restricted(Intersect(IntGrid, Literal([[1]])), grid => true) end type
    term Wrapped:WrappedGrid = [[1]] end term
    predicate BadIntersectedMembership = 1 belongs to IntersectedGrid[0][0] end predicate
    predicate BadIntersectedThirdIndex = IntersectedGrid[0][0][0] = 1 end predicate
    predicate BadSingletonMembership = 1 belongs to SingletonGrid[0][0] end predicate
    predicate BadSingletonThirdIndex = SingletonGrid[0][0][0] = 1 end predicate
    predicate BadWrappedMembership = 1 belongs to Wrapped[0][0] end predicate
    predicate GoodWrappedLookup = Wrapped[0][0] = 1 end predicate
    predicate GoodIntersectedLookup = IntersectedGrid[0][0] = 1 end predicate
    predicate GoodSingletonLookup = SingletonGrid[0][0] = 1 end predicate
    predicate BadRestrictedMembership = 1 belongs to LimitedGrid[0][0] end predicate
    predicate BadRestrictedThirdIndex = LimitedGrid[0][0][0] = 1 end predicate
    predicate GoodRestrictedLookup = LimitedGrid[0][0] = 1 end predicate
    type BadRestrictedBinder = Restricted(IntGrid, grid => grid[0][0][0] = 1) end type
    type GoodRestrictedBinder = Restricted(IntGrid, grid => grid[0][0] = 1) end type
    predicate BadGridMembership = 1 belongs to Grid[0][0] end predicate
    predicate BadGridGroupedMembership = 1 belongs to (Grid[0])[0] end predicate
    predicate BadGridThirdIndex = Grid[0][0][0] = 1 end predicate
    predicate BadLiteralThirdIndex = ([[1]])[0][0][0] = 1 end predicate
    predicate BadNestedString = RequireInt(([["a"]] ++ [["b"]])[0][0]) = 0 end predicate
    predicate GoodGridCall = RequireInt(Grid[0][0]) = 1 end predicate
    predicate GoodDirectTypeIndex = 1 belongs to [[Int]][0][0] end predicate
    end module`);
  const invalidIndexColumns: Readonly<Record<string, number>> = {
    BadChainedMembershipIndex: 67, BadGroupedChainedIndex: 66, BadLiteralChainedIndex: 48, BadBoundChainedIndex: 65,
    BadGridThirdIndex: 45, BadLiteralThirdIndex: 51,
  };
  for (const [name, expected] of [["BadConcatQuantifier", "invalid-model"], ["BadConcatFold", "invalid-model"],
    ["BadNamedQuantifier", "invalid-model"], ["BadNamedFold", "invalid-model"],
    ["BadNamedIndex", "invalid-model"], ["BadIndexArithmetic", "invalid-model"], ["BadGroupedIndex", "invalid-model"], ["BadBoundIndex", "invalid-model"],
    ["BadMembershipIndex", "invalid-model"], ["BadGroupedMembershipIndex", "invalid-model"], ["BadLiteralMembershipIndex", "invalid-model"],
    ["GoodConcat", "unsupported"], ["GoodNamed", "unsupported"], ["GoodNamedIndex", "unsupported"], ["GoodBoundIndex", "unsupported"],
    ["BadChainedMembershipIndex", "invalid-model"], ["BadGroupedChainedIndex", "invalid-model"],
    ["BadLiteralChainedIndex", "invalid-model"], ["BadBoundChainedIndex", "invalid-model"],
    ["BadMapMembership", "invalid-model"], ["BadMapThirdIndex", "invalid-model"], ["BadGroupedMapMembership", "invalid-model"],
    ["BadCodeUnitMembership", "invalid-model"], ["BadCodeUnitSecondIndex", "invalid-model"],
    ["BadMapKey", "invalid-model"], ["BadGroupedMapKey", "invalid-model"], ["BadNestedMapKey", "invalid-model"],
    ["GoodStringMapLookup", "unsupported"], ["GoodNestedMapLookup", "unsupported"],
    ["GoodMapLookup", "unsupported"], ["GoodCodeUnitLookup", "unsupported"],
    ["BadSetLookup", "invalid-model"], ["BadGroupedSetLookup", "invalid-model"], ["BadNestedSetLookup", "invalid-model"],
    ["BadCodeUnitList", "invalid-model"], ["BadNamedCodeUnitList", "invalid-model"],
    ["GoodCodeUnitList", "unsupported"], ["GoodEmptyCodeUnitList", "unsupported"], ["GoodListValueLookup", "unsupported"],
    ["BadMixedCodeUnitList", "invalid-model"], ["BadMixedCodeUnitAlias", "invalid-model"], ["BadMixedCodeUnitConcat", "invalid-model"],
    ["BadUnitValueIndex", "invalid-model"], ["BadNamedUnitValueIndex", "invalid-model"], ["BadBoundUnitValueIndex", "invalid-model"],
    ["DependentUniverseMap", "unsupported"], ["DependentUniverseAliasMap", "unsupported"], ["InvalidDependentIntMap", "invalid-model"],
    ["BadUniverseMapLookup", "invalid-model"], ["GoodUniverseMapLookup", "unsupported"],
    ["BadMixedScalarLookupCodeUnits", "invalid-model"], ["BadMixedScalarBoundLookup", "invalid-model"], ["GoodNestedCodeUnitLookup", "unsupported"],
    ["BadDescriptorLookupCodeUnits", "invalid-model"], ["BadDescriptorLookupArithmetic", "invalid-model"],
    ["BadMixedLookupArithmetic", "invalid-model"], ["BadNestedMixedLookupArithmetic", "invalid-model"], ["GoodIntLookupArithmetic", "unsupported"], ["PossibleIntLookupArithmetic", "unsupported"],
    ["BadConditionalMixedRepeat", "invalid-model"], ["GoodConditionalMixedRepeat", "unsupported"],
    ["BadNestedMixedCodeUnits", "invalid-model"], ["BadNestedComputedCodeUnits", "invalid-model"], ["GoodNestedMixedCodeUnits", "unsupported"],
    ["BadConditionalEmptyListJoin", "invalid-model"], ["GoodConditionalEmptyListJoin", "unsupported"],
    ["BadConditionalEmptyRepeatResult", "invalid-model"], ["BadConditionalEmptyFoldResult", "invalid-model"],
    ["GoodConditionalEmptyRepeatResult", "unsupported"], ["PossibleIntConditionalNonemptyResult", "unsupported"],
    ["BadConditionalEntryValue", "invalid-model"], ["GoodConditionalEntryKey", "unsupported"], ["BadEntryOfConditionalMap", "invalid-model"],
    ["BadConditionalEntryProjection", "invalid-model"], ["PossibleIntConditionalEntryValue", "unsupported"],
    ["BadNamedProductField", "invalid-model"], ["GoodNamedProductField", "unsupported"],
    ["BadNamedNestedProductField", "invalid-model"], ["BadAliasedNamedProductField", "invalid-model"],
    ["BadProductField", "invalid-model"], ["GoodProductField", "unsupported"], ["BadNestedProductField", "invalid-model"],
    ["BadProductFoldField", "invalid-model"], ["PossibleIntProductField", "unsupported"],
    ["BadConditionalFoldEntryResult", "invalid-model"], ["BadConditionalRepeatEntryResult", "invalid-model"],
    ["GoodConditionalFoldEntryResult", "unsupported"], ["PossibleIntConditionalEntryResult", "unsupported"],
    ["BadEntryAccumulatorField", "invalid-model"], ["GoodEntryAccumulatorField", "unsupported"],
    ["BadEntryAccumulatorResult", "invalid-model"], ["GoodEntryAccumulatorResult", "unsupported"],
    ["BadIndependentEntryAccumulatorResult", "invalid-model"],
    ["BadEntryValueArithmetic", "invalid-model"], ["GoodEntryKeyArithmetic", "unsupported"], ["BadEntryValueFold", "invalid-model"],
    ["BadNestedEntryValue", "invalid-model"], ["GoodNamedEntryKey", "unsupported"],
    ["GoodEntryTypeVariants", "unsupported"],
    ["BadEntryFold", "invalid-model"], ["BadEntryQuantifier", "invalid-model"], ["GoodEntryFold", "unsupported"], ["GoodMapKeyQuantifier", "unsupported"],
    ["BadEmptyRepeatConcatIndex", "invalid-model"], ["BadEmptyFoldConcatIndex", "invalid-model"], ["BadNestedEmptyIterationIndex", "invalid-model"],
    ["GoodEmptyRepeatConcatIndex", "unsupported"], ["GoodEmptyFoldConcatIndex", "unsupported"],
    ["PossibleIntNonemptyRepeatIndex", "unsupported"], ["PossibleIntNonemptySeedIndex", "unsupported"],
    ["BadStringConcatChainIndex", "invalid-model"], ["BadRepeatConditionalChainIndex", "invalid-model"], ["BadFoldConditionalChainIndex", "invalid-model"],
    ["GoodIntConcatChainIndex", "unsupported"], ["GoodRepeatConditionalChainIndex", "unsupported"], ["PossibleIntConcatChainIndex", "unsupported"],
    ["BadRepeatConditionalAppendIndex", "invalid-model"], ["BadFoldConditionalAppendIndex", "invalid-model"],
    ["GoodRepeatConditionalAppendIndex", "unsupported"], ["GoodFoldConditionalAppendIndex", "unsupported"],
    ["PossibleIntConditionalAppendIndex", "unsupported"],
    ["BadRepeatConditionalEmptyIndex", "invalid-model"], ["BadFoldConditionalEmptyIndex", "invalid-model"],
    ["GoodRepeatConditionalEmptyIndex", "unsupported"], ["GoodFoldConditionalEmptyIndex", "unsupported"],
    ["BadRepeatConditionalEmptyAppend", "invalid-model"], ["BadFoldConditionalEmptyAppend", "invalid-model"],
    ["BadRepeatConditionalNonemptyAppend", "invalid-model"], ["GoodRepeatConditionalEmptyAppend", "unsupported"],
    ["GoodFoldConditionalEmptyAppend", "unsupported"],
    ["BadRepeatConditionalIdentity", "invalid-model"], ["BadFoldConditionalIdentity", "invalid-model"],
    ["GoodRepeatConditionalIdentity", "unsupported"], ["GoodFoldConditionalIdentity", "unsupported"], ["DifferentConditionalOrigins", "unsupported"],
    ["BadRepeatNestedInitializer", "invalid-model"], ["BadFoldNestedInitializer", "invalid-model"],
    ["GoodRepeatNestedInitializer", "unsupported"], ["GoodFoldNestedInitializer", "unsupported"],
    ["BadRepeatAliasAppend", "invalid-model"], ["BadFoldAliasAppend", "invalid-model"],
    ["GoodRepeatAliasAppend", "unsupported"], ["GoodFoldAliasAppend", "unsupported"],
    ["BadRepeatAppendCodeUnits", "invalid-model"], ["BadFoldAppendCodeUnits", "invalid-model"],
    ["BadFoldPrependCodeUnits", "invalid-model"], ["BadRepeatMixedAppendCodeUnits", "invalid-model"],
    ["GoodRepeatAppendCodeUnits", "unsupported"], ["GoodFoldAppendCodeUnits", "unsupported"],
    ["BadRepeatNewListCodeUnits", "invalid-model"], ["BadFoldNewListCodeUnits", "invalid-model"], ["BadFoldNewListIndex", "invalid-model"],
    ["GoodRepeatNewListCodeUnits", "unsupported"], ["GoodFoldNewListCodeUnits", "unsupported"],
    ["BadRepeatIdentityResult", "invalid-model"], ["BadFoldIdentityResult", "invalid-model"],
    ["BadRepeatIdentityCodeUnits", "invalid-model"], ["BadFoldIdentityCodeUnits", "invalid-model"],
    ["GoodRepeatIdentityCodeUnits", "unsupported"], ["GoodFoldIdentityResult", "unsupported"],
    ["BadFoldSeedAlternatives", "invalid-model"], ["BadRepeatSeedAlternatives", "invalid-model"], ["BadFoldSeedBodyMismatch", "invalid-model"],
    ["GoodFoldSeedAlternatives", "unsupported"], ["GoodRepeatSeedAlternatives", "unsupported"],
    ["BadBoolBranchAlternatives", "invalid-model"], ["GoodBoolBranchAlternatives", "unsupported"],
    ["BadFoldMixedLookup", "invalid-model"], ["BadForallMixedLookup", "invalid-model"], ["GoodFoldIntLookup", "unsupported"],
    ["BadListOfMixedLookups", "invalid-model"], ["BadBoundListOfMixedLookups", "invalid-model"], ["GoodListOfMixedLookups", "unsupported"],
    ["BadBoundMixedRepeat", "invalid-model"], ["BadBoundMixedCodeUnits", "invalid-model"],
    ["BadMixedLookupConcat", "invalid-model"], ["BadMixedLookupConcatRight", "invalid-model"],
    ["GoodBoundMixedRepeat", "unsupported"], ["GoodMixedLookupConcat", "unsupported"],
    ["BadMixedRepeatCount", "invalid-model"], ["GoodLookupRepeatCount", "unsupported"],
    ["BadMixedCodeUnitsInput", "invalid-model"], ["GoodLookupCodeUnitsInput", "unsupported"],
    ["BadMixedLookupMapKey", "invalid-model"], ["PossibleStringLookupCodeUnits", "unsupported"],
    ["BadDuplicateMap", "invalid-model"], ["BadDuplicateNumericMap", "invalid-model"], ["GoodDistinctMap", "unsupported"], ["GoodDifferentKeyTags", "unsupported"],
    ["BadDescriptorConcat", "invalid-model"], ["GoodLookupConcat", "unsupported"],
    ["BadDescriptorQuantifier", "invalid-model"], ["GoodLookupQuantifier", "unsupported"],
    ["BadDescriptorFold", "invalid-model"], ["GoodLookupFold", "unsupported"],
    ["BadBoundDescriptorArithmetic", "invalid-model"], ["GoodCodeUnitsLookupInput", "unsupported"],
    ["BadUnitCodeUnits", "invalid-model"], ["BadTypeCodeUnits", "invalid-model"], ["BadNamedDescriptorListIndex", "invalid-model"],
    ["BadDescriptorListIndex", "invalid-model"], ["BadGroupedDescriptorListIndex", "invalid-model"],
    ["GoodBoundDescriptorList", "unsupported"], ["GoodNamedDescriptorList", "unsupported"],
    ["BadUnitIndex", "invalid-model"], ["BadGroupedNeverIndex", "invalid-model"], ["BadBoundProductTypeIndex", "invalid-model"],
    ["BadBoundOpenProductTypeIndex", "invalid-model"], ["BadSumTypeIndex", "invalid-model"], ["BadTermDescriptorIndex", "invalid-model"],
    ["BadGroupedTermDescriptorIndex", "invalid-model"], ["BadBoundTermDescriptorIndex", "invalid-model"], ["GoodTermDescriptorMembership", "unsupported"],
    ["BadBoundDescriptorIndex", "invalid-model"], ["BadBoundGroupedDescriptorIndex", "invalid-model"], ["BadConditionalDescriptorIndex", "invalid-model"],
    ["BadDifferentCodeUnitBranches", "invalid-model"], ["BadOneCodeUnitBranch", "invalid-model"], ["GoodCodeUnitBranches", "unsupported"],
    ["BadMixedCodeUnitBranches", "invalid-model"], ["BadListDescriptorIndex", "invalid-model"],
    ["BadIntersectIndex", "invalid-model"], ["BadGroupedIntersectIndex", "invalid-model"],
    ["BadSingletonIndex", "invalid-model"], ["BadGroupedSingletonIndex", "invalid-model"],
    ["BadRestrictedIndex", "invalid-model"], ["BadGroupedRestrictedIndex", "invalid-model"], ["BadAppliedDescriptorIndex", "invalid-model"], ["BadGroupedAppliedDescriptorIndex", "invalid-model"],
    ["BadSetDescriptorIndex", "invalid-model"], ["BadGroupedDescriptorIndex", "invalid-model"], ["BadNamedDescriptorIndex", "invalid-model"],
    ["BadGridMembership", "invalid-model"], ["BadGridGroupedMembership", "invalid-model"], ["BadGridThirdIndex", "invalid-model"],
    ["BadIntersectedMembership", "invalid-model"], ["BadIntersectedThirdIndex", "invalid-model"],
    ["BadSingletonMembership", "invalid-model"], ["BadSingletonThirdIndex", "invalid-model"], ["BadWrappedMembership", "invalid-model"],
    ["GoodIntersectedLookup", "unsupported"], ["GoodSingletonLookup", "unsupported"], ["GoodWrappedLookup", "unsupported"],
    ["BadRestrictedMembership", "invalid-model"], ["BadRestrictedThirdIndex", "invalid-model"],
    ["BadRestrictedBinder", "invalid-model"], ["GoodRestrictedLookup", "unsupported"], ["GoodRestrictedBinder", "unsupported"],
    ["BadLiteralThirdIndex", "invalid-model"], ["BadNestedString", "invalid-model"], ["GoodGridCall", "unsupported"],
    ["GoodDirectTypeIndex", "unsupported"], ["GoodGroupedMembershipIndex", "unsupported"], ["GoodChainedTypeIndex", "unsupported"]] as const) {
    const oracle = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(oracle.kind, expected, name);
    assert.equal(language.analyzeModel(oracle, [[]]).diagnostics[expected], 1, name);
    if (expected === "invalid-model" && invalidIndexColumns[name] !== undefined) {
      assert.equal(oracle.span.start.column, invalidIndexColumns[name], name);
    }
  }
});

test("product domains preserve declared field sorts for restriction binders", async (t) => {
  const bases = ["Shape", "Restricted(Shape, p => p.key = 1)", "Intersect(Shape, Shape)",
    "Intersect(Keyed, Row)", "Intersect(Row, Keyed)", 'Literal(product key:1 value:"x" end product)'];
  const spec = await model(t, `module Main
    type Shape = exact product key:Int value:String end product end type
    type Keyed = open product key:Int end product end type
    type Row = open product key:Int value:String end product end type
    ${bases.flatMap((base, i) => ["value", "key"].map(field => `type T${i}${field} = Restricted(${base}, r => r.${field} + 1 = 0) end type`)).join("\n")}
    end module`);
  for (const [i, base] of bases.entries()) {
    for (const [field, expected] of [["value", "invalid-model"], ["key", "unsupported"]] as const) {
      const oracle = language.createSpecificationOracle(spec, language.declarationId(["Main", `T${i}${field}`]));
      assert.equal(oracle.kind, expected, `${base}: ${field}`);
      assert.equal(language.analyzeModel(oracle, [[]]).diagnostics[expected], 1);
    }
  }
});

test("canonical product types stay unsupported, but known scalar types cannot be indexed", async (t) => {
  const projectRoot = fileURLToPath(new URL("../", import.meta.url));
  const core = await language.loadSpecification({ projectRoot, specification: "examples/core.uv" });
  const box = language.createSpecificationOracle(core, language.declarationId(["CoreExample", "Box"]));
  assert.equal(box.kind, "unsupported");
  assert.equal(language.analyzeModel(box, [[0n]]).diagnostics.unsupported, 1);
  const spec = await model(t, `module Main
    type Base = Restricted(Int, n => "a" ++ "b" = "ab" and n >= 0) end type
    predicate Plain = 0 belongs to Base end predicate
    predicate BoundProduct = let T = exact product a:Int end product in 0 belongs to T end predicate
    predicate NestedBoundProduct = let T = exact product a:Int end product in let Alias = T in 0 belongs to Alias end predicate
    predicate DirectProduct = 0 belongs to exact product a:Int end product end predicate
    term T:Literal(exact product a:Int end product) = exact product a:Int end product end term
    predicate NamedProduct = 1 belongs to T end predicate
    predicate BoundNamedProduct = let Alias = T in 1 belongs to Alias end predicate
    predicate AliasIndex = 0 belongs to Base[0] end predicate
    predicate GroupedIndex = 0 belongs to (Base)[0] end predicate
    predicate ConstructedIndex = 0 belongs to Restricted(Int, n => "a" ++ "b" = "ab")[0] end predicate
    predicate ValueIndex = (Base)[0] = 0 end predicate
    end module`);
  for (const name of ["Plain", "BoundProduct", "NestedBoundProduct", "DirectProduct", "NamedProduct", "BoundNamedProduct"]) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "unsupported", name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics.unsupported, 1);
  }
  for (const [name, line, column] of [["AliasIndex", 10, 45], ["GroupedIndex", 11, 49],
    ["ConstructedIndex", 12, 86], ["ValueIndex", 13, 34]] as const) {
    const result = language.createSpecificationOracle(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, "invalid-model", name);
    assert.equal(result.span.start.line, line);
    assert.equal(result.span.start.column, column, name);
    assert.equal(language.analyzeModel(result, [[]]).diagnostics["invalid-model"], 1);
  }
});

test("unsupported and invalid models are located and exhaustion is not false", async (t) => {
  const spec = await model(t, `module Main
    predicate limited = false and (forall n:Int where n = n end forall) end predicate
    term illTyped:Null = 1 end term
    predicate valid = true or (1 + 1 = 2) end predicate
    term square(n:Int):Int = n*n end term
    predicate guarded = false and (square(8) = 64) end predicate
    term selected(flag:Bool):Int = if flag = true then 7 else square(8) end term
    predicate mixed(flag:Bool) = (if flag = true then 1 else "different") = 1 end predicate
    end module`);
  for (const [name, kind] of [["limited", "unsupported"], ["illTyped", "invalid-model"]] as const) {
    const result = language.compileExecutable(spec, language.declarationId(["Main", name]));
    assert.equal(result.kind, kind);
    assert.equal(result.span.file, "main.uv");
    assert.equal(result.span.start.line, name === "limited" ? 2 : 3);
  }
  assert.deepEqual(language.evaluateExecutable(plan(spec, "valid"), []), evaluated(true));
  assert.equal(language.evaluateExecutable(plan(spec, "valid"), [], { maxSteps: 1 }).kind, "exhausted");
  assert.equal(language.evaluateExecutable(plan(spec, "square"), [8n], { maxIntegerBits: 4 }).kind, "exhausted");
  assert.deepEqual(language.evaluateExecutable(plan(spec, "guarded"), []), evaluated(false));
  assert.equal(language.evaluateExecutable(plan(spec, "guarded"), [], { maxIntegerBits: 4 }).kind, "exhausted");
  assert.deepEqual(language.evaluateExecutable(plan(spec, "selected"), [true], { maxIntegerBits: 4 }), evaluated(7n));
  assert.equal(language.evaluateExecutable(plan(spec, "selected"), [false], { maxIntegerBits: 4 }).kind, "exhausted");
  assert.equal(language.evaluateExecutable(plan(spec, "valid"), [], { maxSteps: -1 }).kind, "evaluation-error");
  const mixed = language.compileExecutable(spec, language.declarationId(["Main", "mixed"]));
  assert.equal(mixed.kind, "unsupported");
});
