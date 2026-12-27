import assert from "node:assert/strict";
import { copyFile, mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { linkProject, linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";
import { scalarUnit, scalarTranslation } from "../../packages/kernel/dist/scalar-service.mjs";
import { openLeanScalarWorker } from "../../plugins/lean/worker.mjs";
import { materializeNativeWorker, nativeWorkerFilename } from "../../plugins/lean/native-worker.mjs";
import { pointEncoding } from "@archeonis/unvibe-plugin-api";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean 4.19.0 installation");
const duplicateLocals = Array.from({length:13},(_,i) => `let x${i+1} = x${i}+x${i} in `).join("");
const loneSurrogate = String.fromCharCode(0xd800);
const repeatedFields = Array.from({length:32},(_,i) => `field${i}: value`).join(",");
const roots = [{id:"main.uv",text:`import "numbers.uv"
module Main requires Numbers.Base Numbers.Increment end requires
    type Big = Numbers.Base + 7 end type
    type Alias = Numbers.Base end type
    type Equal = Alias = Numbers.Base end type
    type Different = Alias = 9007199254740992 end type
    type IntegerDomain = Int end type
    type Undefined = [unit][3] and unit end type
    type Decisive = [unit][3] and Never end type
    type IllFormed = true and unit end type
    type Outside = Restricted(Int, x=>x*x>0) end type
    type RecordProjection = let data = record x: Numbers.Base end record in data.x = Numbers.Base end type
    type NestedRecord = let data = record ignored:7,pair:record key:Numbers.Base,other:2 end record end record
        in let nested = data.pair in nested.key+nested.other end type
    type UndefinedSibling = let data = record x:1,missing:[1][3] end record in data.x end type
    type InvalidSibling = let data = record x:1,missing:Int end record in data.x end type
    type MissingField = let data = record x:[1][3] end record in data.absent end type
    type RecordShape = product x:Int end product end type
    type DependentRecord = product source:Int, copy:source end product end type
    type ReadRecord(value:RecordShape) = value.x end type
    type ListDomain = List(Int) end type
    type SetDomain = Set(Int) end type
    type MapDomain = Map(Int,String) end type
    type VariantDomain = sum Case:Int end sum end type
    type QuoteDomain = U₁ end type
    type WholeRecord = let data = record x:Numbers.Base end record in data end type
    type NestedValue = record "😀":null,"__proto__":record z:true,a:Numbers.Base end record,${JSON.stringify(loneSurrogate)}:unit end record end type
    type UndefinedRecord = record x:1,missing:[1][3] end record end type
    type InvalidRecord = record x:1,missing:Int end record end type
    type BoundedRecord = let value = "${"a".repeat(1600)}" in record ${repeatedFields} end record end type
    type DependentArguments(first:Int, second:first) = record original:first,copy:second end record end type
    type ScalarArguments(flag:Bool, name:String) = record selected:flag,label:name end record end type
    type UndefinedArgumentDomain(sample:[1][4]) = sample end type
    type ArgumentOrder(first:1, second:[1][4]) = first end type
    type LocalNested = let n = 7 in DependentArguments(n,n).copy end type
    type CrossModule = Numbers.Increment(LocalNested) end type
    type PartialCall(value:Int) = [1][value] end type
    type BodyUndefined = PartialCall(4) end type
    type RejectedCall = DependentArguments(7,6).copy end type
    type UndefinedCall = PartialCall([1][4]) end type
    type ScalarDependent(first:Int, second:first) = second+2 end type
    type RejectedScalarCall = ScalarDependent(7,6) end type
    type SelectedRejectedCall = if Never then 11 else ScalarDependent(7,6) end type
    type UnreachedCall = if unit then 11 else ScalarDependent(7,6) end type
    type UnreachedUndefinedCall = if Never then PartialCall([1][4]) else 11 end type
    type UndefinedConditionCall = if ([unit][4] and unit) then ScalarDependent(7,6) else 11 end type
    type BadCallBody(v:Int) = true and unit end type
    type InvalidDeadCall = if unit then 11 else BadCallBody(1) end type
    type MatchingResult(n:Int) : point (n+1) = n+1 end type
    type NonmatchingResult : point Int = "outside" end type
    type UndefinedAnnotation(n:Int) : point [1][n] = 2 end type
    type PointBodyFailure : point Int = Int end type
    type InvalidAnnotation : point (true and unit) = 2 end type
    type InclusionPoint : Int = 1 end type
    type InclusionDomain : Int = Int end type
    type InclusionVacuous : Int = Never end type
    type InclusionDisjoint : String = Int end type
    type InclusionSingleton : true = Bool end type
    type InclusionUniverse : U₂ = U₁ end type
    type InclusionUniverseRefuted : U₀ = U₁ end type
    type InclusionMixed : U₀ = Int end type
    type InclusionUnresolved : Restricted(Int,x=>x*x>0) = Int end type
    type Window = Restricted(Int,x=>x>=1 and x<=3) end type
    type WindowAlias = Window end type
    type WindowIncluded(lo:Int,hi:Int) : Restricted(Int,x=>lo<=x and hi>=x) = Window end type
    type WindowRefuted : Restricted(Int,x=>x>=0 and x<=2) = Restricted(Int,x=>x<=3 and x>=1) end type
    type EmptyWindow : String = Restricted(Int,x=>x>=4 and x<=3) end type
    type WindowTargetRefuted : Restricted(Int,x=>x>=0 and x<=2) = Int end type
    type SingletonWindow : 1 = Restricted(Int,x=>x>=1 and x<=1) end type
    type NegativeWindow : Int = Restricted(Int,x=>x>= -2 and x<= -1) end type
    type StrictWindow = Restricted(Int,x=>0<x and x<4) end type
    type StrictWindowAlias = StrictWindow end type
    type StrictWindowIncluded(lo:Int,hi:Int) : Restricted(Int,x=>x>lo and hi>x) = Window end type
    type GroupedBounds : Window = Restricted(Int,x=>(x>=0 and x<4) and (1<=x and 5>x)) end type
    type GroupedBoundsRefuted : Window = Restricted(Int,x=>(x>0 and x<=4) and (0<=x and 6>x)) end type
    type StrictEmpty : String = Restricted(Int,x=>x>0 and x<1) end type
    type LowerRay = Restricted(Int,x=>x>0) end type
    type LowerRayAlias = LowerRay end type
    type LowerRayInInt : Int = LowerRay end type
    type LowerRayIncluded : Restricted(Int,x=>x>=0) = LowerRay end type
    type UpperRayIncluded : Restricted(Int,x=>x<=7) = Restricted(Int,x=>x<5) end type
    type UpperRayRefuted : Restricted(Int,x=>x<2) = Restricted(Int,x=>x<5) end type
    type LowerRayRefuted : Restricted(Int,x=>x>1) = Restricted(Int,x=>x>=0) end type
    type RayCrossing : Restricted(Int,x=>x<=2) = Restricted(Int,x=>x>=0) end type
    type IntInRayRefuted : Restricted(Int,x=>x<=4) = Int end type
    type RayInIntervalRefuted : Restricted(Int,x=>x>=0 and x<=5) = Restricted(Int,x=>x<=2) end type
    type IntervalInRay : Restricted(Int,x=>x>=0) = Window end type
    type WindowEquality = Window = Restricted(Int,x=>x<=3 and x>=1) end type
    type UndefinedBound = [1][4] end type
    type PartialWindow = Restricted(Int,x=>x>=UndefinedBound and x<=3) end type
    type PartialWindowAlias = PartialWindow end type
    type AnnotatedNested = MatchingResult(4)+2 end type
    type NestedMismatch = NonmatchingResult++"!" end type
    type Shadow = let x = Numbers.Base in let y = x+2 in let x = 1 in x+y end type
    type UnusedPartial = let x = [1][3] in 2 end type
    type UsedPartial = let x = [1][3] in x+2 end type
    type InvalidLet = let x = (true and unit) in 2 end type
    type LetDomain = let x = Numbers.Base in x end type
    type EmptyLookup = let x = [][0] in x end type
    type MixedLookup = let x = [1,"a"][0] in x end type
    type LargeLet = let x0 = 1 in ${duplicateLocals}x13 end type
end module`}];

async function linked(base = "9007199254740993", semanticsVersion = "native-fixture-v1") {
    const report = await linkSources(roots,{
        byPath:async (_from,path) => {
            assert.equal(path,"numbers.uv");
            return {id:path,text:`module Numbers provides Base Increment end provides
                type Base = ${base} end type type Increment(n:Int) = n+Base end type end module`};
        },
        byModule:async () => [],
    },{semanticsVersion});
    assert.equal(report.status,"linked",JSON.stringify(report.diagnostic));
    return report.snapshot;
}
function request(snapshot,name,kind = "truth",point) {
    return {kind,point,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["Main",name])}};
}
function judge(service,snapshot,name,kind,point,options) {
    return service.evaluate(snapshot,request(snapshot,name,kind,point),options);
}

test("all five outcomes, exact points, membership and operational failures come through Lean",async t => {
    const model = await linked();
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const big = await judge(service,model,"Big","point");
    assert.deepEqual(big.result,{kind:"point",value:["int","9007199254741000"]});
    assert.equal(big.provenance.name,"Lean");
    assert.equal(big.provenance.translation,scalarTranslation);
    assert.match(big.provenance.correspondence,/^[a-f0-9]{64}$/);
    if (process.env.UNVIBE_LEAN_NATIVE_MANIFEST) {
        assert.equal(big.provenance.nativeManifest,process.env.UNVIBE_LEAN_NATIVE_MANIFEST_SHA256);
        assert.match(big.provenance.nativeBinary,/^[a-f0-9]{64}$/);
    }
    for (const [name,expected] of [
        ["Equal","true"],["Different","false"],["Undefined","undefined"],["Decisive","false"],
        ["IllFormed","invalid"],["Outside","unknown"],["RecordProjection","true"],
    ]) {
        assert.equal((await judge(service,model,name)).result.kind,expected,name);
    }
    const deferred = await judge(service,model,"Outside");
    assert.deepEqual(deferred.result,{kind:"unknown",diagnostic:"formation-required"});
    assert.equal(deferred.provenance.name,"Lean");
    assert.equal(deferred.provenance.reused,true);
    for (const [name,expected] of [
        ["Shadow",{kind:"point",value:["int","9007199254740996"]}],
        ["NestedRecord",{kind:"point",value:["int","9007199254740995"]}],
        ["UndefinedSibling",{kind:"undefined"}],
        ["InvalidSibling",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["MissingField",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["WholeRecord",{kind:"point",value:["record",[["x",["int","9007199254740993"]]]]}],
        ["NestedValue",{kind:"point",value:["record",[
            ["__proto__",["record",[["a",["int","9007199254740993"]],["z",["bool",true]]]]],
            [loneSurrogate,["unit"]],
            ["😀",["null"]],
        ]]}],
        ["UndefinedRecord",{kind:"undefined"}],
        ["InvalidRecord",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["BoundedRecord",{kind:"unknown",diagnostic:"linked-budget"}],
        ["UnusedPartial",{kind:"undefined"}],
        ["UsedPartial",{kind:"undefined"}],
        ["InvalidLet",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["EmptyLookup",{kind:"unknown",diagnostic:"formation-required"}],
        ["MixedLookup",{kind:"unknown",diagnostic:"formation-required"}],
        ["LargeLet",{kind:"unknown",diagnostic:"linked-budget"}],
        ["LocalNested",{kind:"point",value:["int","7"]}],
        ["CrossModule",{kind:"point",value:["int","9007199254741000"]}],
        ["BodyUndefined",{kind:"undefined"}],
        ["RejectedCall",{kind:"unknown",diagnostic:"call-admission-required"}],
        ["UndefinedCall",{kind:"undefined"}],
        ["RejectedScalarCall",{kind:"invalid",diagnostic:"invalid-argument"}],
        ["SelectedRejectedCall",{kind:"invalid",diagnostic:"invalid-argument"}],
        ["UnreachedCall",{kind:"point",value:["int","11"]}],
        ["UnreachedUndefinedCall",{kind:"point",value:["int","11"]}],
        ["UndefinedConditionCall",{kind:"undefined"}],
        ["InvalidDeadCall",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["PointBodyFailure",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["InvalidAnnotation",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["AnnotatedNested",{kind:"point",value:["int","7"]}],
        ["NestedMismatch",{kind:"point",value:["string",[111,117,116,115,105,100,101,33]]}],
    ]) {
        const judgment = await judge(service,model,name,"point");
        assert.deepEqual(judgment.result,expected,name);
        assert.equal(judgment.provenance.name,"Lean");
    }
    assert.deepEqual((await judge(service,model,"LetDomain","member",9007199254740993n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"LetDomain","member",9007199254740994n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"UnreachedCall","member",11n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"WindowAlias","member",1n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"WindowAlias","member",3n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"WindowAlias","member",4n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"StrictWindowAlias","member",0n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"StrictWindowAlias","member",1n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"StrictWindowAlias","member",3n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"StrictWindowAlias","member",4n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"LowerRayAlias","member",0n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"LowerRayAlias","member",1n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"WindowEquality")).result,{kind:"unknown",diagnostic:"formation-required"});
    assert.deepEqual((await judge(service,model,"PartialWindowAlias","member",5n)).result,
        {kind:"unknown",diagnostic:"formation-required"});
    assert.deepEqual((await judge(service,model,"WholeRecord","member",9007199254740993n)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"UndefinedRecord","member",1n)).result,{kind:"undefined"});
    assert.deepEqual((await judge(service,model,"WholeRecord")).result,{kind:"invalid",diagnostic:"invalid-formation"});
    for (const [name,args,expected] of [
        ["DependentArguments",[7n,7n],{kind:"point",value:["record",[["copy",["int","7"]],["original",["int","7"]]]]}],
        ["DependentArguments",[7n,6n],{kind:"invalid",diagnostic:"invalid-argument"}],
        ["DependentArguments",["wrong",1n],{kind:"invalid",diagnostic:"invalid-argument"}],
        ["ScalarArguments",[true,"A"],{kind:"point",value:["record",[["label",["string",[65]]],["selected",["bool",true]]]]}],
        ["UndefinedArgumentDomain",[1n],{kind:"undefined"}],
        ["ArgumentOrder",[2n,1n],{kind:"invalid",diagnostic:"invalid-argument"}],
        ["ArgumentOrder",[1n,1n],{kind:"undefined"}],
    ]) {
        const judgment = await service.evaluate(model,{...request(model,name,"point"),args});
        assert.deepEqual(judgment.result,expected,name);
        assert.equal(judgment.provenance.name,"Lean");
    }
    const record = (await judge(service,model,"WholeRecord","point")).result.value;
    const nested = (await judge(service,model,"NestedValue","point")).result.value;
    const reordered = ["record",nested[1].toReversed().map(([name,value]) =>
        [name,value[0] === "record" ? ["record",value[1].toReversed()] : value])];
    const structured = {kind:"unknown",diagnostic:"structured-judgment-required"};
    const missingFormation = {kind:"unknown",diagnostic:"formation-required"};
    for (const [name,point,expected] of [
        ["WholeRecord",record,{kind:"true"}],
        ["WholeRecord",["record",[["x",["int","9007199254740992"]]]],{kind:"false"}],
        ["WholeRecord",["record",[["wrong",["int","9007199254740993"]]]],{kind:"false"}],
        ["WholeRecord",["record",[]],{kind:"false"}],
        ["WholeRecord",["list",[]],{kind:"false"}],
        ["UndefinedRecord",record,{kind:"undefined"}],
        ["InvalidRecord",record,{kind:"invalid",diagnostic:"invalid-formation"}],
        ["NestedValue",reordered,{kind:"true"}],
        ["NestedValue",["record",reordered[1].map(([label,value]) =>
            [label,label === loneSurrogate ? ["null"] : value])],{kind:"false"}],
        ["NestedValue",["record",[["__proto__",["quote","quote","snapshot","Main","RecordShape",null,[],"0","identity"]]]],structured],
        ["ListDomain",["list",[["int","7"]]],{kind:"true"}],
        ["ListDomain",["list",[["bool",true]]],{kind:"false"}],
        ["SetDomain",["set",[["int","7"]]],{kind:"true"}],
        ["SetDomain",["list",[["int","7"]]],{kind:"false"}],
        ["MapDomain",["map",[[["int","7"],["string",loneSurrogate]]]],{kind:"true"}],
        ["MapDomain",["map",[[["int","7"],["unit"]]]],{kind:"false"}],
        ["VariantDomain",["variant","Case",["int","7"]],{kind:"true"}],
        ["VariantDomain",["variant","Other",["int","7"]],{kind:"false"}],
        ["DependentRecord",["record",[["source",["int","7"]],["copy",["int","7"]]]],missingFormation],
        ["QuoteDomain",["quote","quote","snapshot","Main","RecordShape",null,[],"0","identity"],structured],
    ]) {
        const judgment = await judge(service,model,name,"member",["unvibe-point-v1",point]);
        assert.deepEqual(judgment.result,expected,name);
        assert.equal(judgment.provenance.name,"Lean");
    }
    const field = await service.evaluate(model,{...request(model,"ReadRecord","point"),args:[record]});
    assert.deepEqual(field.result,{kind:"point",value:["int","9007199254740993"]});
    assert.equal(field.provenance.name,"Lean");
    assert.deepEqual((await judge(service,model,"IntegerDomain","member",["int","7"])).result,{kind:"true"});
    for (const malformed of [
        ["record",[["x",["unit"]],["x",["null"]]]],
        ["map",[[["int","7"]]]],
        ["list",[["string",[65536]]]],
        ["quote","unknown","snapshot","Main","RecordShape",null,[],"0","identity"],
    ]) {
        assert.deepEqual((await judge(service,model,"WholeRecord","member",malformed)).result,
            {kind:"invalid",diagnostic:"invalid-judgment"});
    }
    let deep = ["unit"];
    for (let i=0;i<96;i++) deep = ["list",[deep]];
    const boundedPoint = await judge(service,model,"ListDomain","member",deep);
    assert.deepEqual(boundedPoint.result,{kind:"unknown",diagnostic:"linked-budget"});
    assert.equal(boundedPoint.provenance.name,"Lean");

    const outside = ["string",[111,117,116,115,105,100,101]];
    for (const [name,kind,args,expected] of [
        ["MatchingResult","contract",[4n],{kind:"contract",satisfied:true,observation:["int","5"]}],
        ["NonmatchingResult","contract",[],{kind:"contract",satisfied:false,observation:outside,witness:outside}],
        ["NonmatchingResult","point",[],{kind:"point",value:outside}],
        ["UndefinedAnnotation","contract",[5n],{kind:"undefined"}],
        ["UndefinedAnnotation","point",[5n],{kind:"point",value:["int","2"]}],
        ["InclusionPoint","contract",[],{kind:"contract",satisfied:true,observation:["int","1"]}],
        ["InclusionDomain","contract",[],{kind:"contract",satisfied:true}],
        ["InclusionVacuous","contract",[],{kind:"contract",satisfied:true}],
        ["InclusionDisjoint","contract",[],{kind:"contract",satisfied:false,witness:["int","0"]}],
        ["InclusionSingleton","contract",[],{kind:"contract",satisfied:false,witness:["bool",false]}],
        ["InclusionUniverse","contract",[],{kind:"contract",satisfied:true}],
        ["InclusionUniverseRefuted","contract",[],{kind:"contract",satisfied:false,witness:["code",["universe","0"]]}],
        ["InclusionMixed","contract",[],{kind:"contract",satisfied:false,witness:["int","0"]}],
        ["InclusionUnresolved","contract",[],{kind:"unknown",diagnostic:"formation-required"}],
        ["WindowIncluded","contract",[0n,4n],{kind:"contract",satisfied:true}],
        ["WindowIncluded","contract",[2n,4n],{kind:"contract",satisfied:false,witness:["int","1"]}],
        ["WindowRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","3"]}],
        ["EmptyWindow","contract",[],{kind:"contract",satisfied:true}],
        ["WindowTargetRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","-1"]}],
        ["SingletonWindow","contract",[],{kind:"contract",satisfied:true}],
        ["NegativeWindow","contract",[],{kind:"contract",satisfied:true}],
        ["StrictWindowIncluded","contract",[0n,4n],{kind:"contract",satisfied:true}],
        ["StrictWindowIncluded","contract",[1n,4n],{kind:"contract",satisfied:false,witness:["int","1"]}],
        ["GroupedBounds","contract",[],{kind:"contract",satisfied:true}],
        ["GroupedBoundsRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","4"]}],
        ["StrictEmpty","contract",[],{kind:"contract",satisfied:true}],
        ["LowerRayInInt","contract",[],{kind:"contract",satisfied:true}],
        ["LowerRayIncluded","contract",[],{kind:"contract",satisfied:true}],
        ["UpperRayIncluded","contract",[],{kind:"contract",satisfied:true}],
        ["UpperRayRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","4"]}],
        ["LowerRayRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","1"]}],
        ["RayCrossing","contract",[],{kind:"contract",satisfied:false,witness:["int","3"]}],
        ["IntInRayRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","5"]}],
        ["RayInIntervalRefuted","contract",[],{kind:"contract",satisfied:false,witness:["int","-1"]}],
        ["IntervalInRay","contract",[],{kind:"contract",satisfied:true}],
        ["Big","contract",[],{kind:"invalid",diagnostic:"invalid-formation"}],
    ]) {
        const judgment = await service.evaluate(model,{...request(model,name,kind),args});
        assert.deepEqual(judgment.result,expected,name+" "+kind);
        assert.equal(judgment.provenance.name,"Lean");
    }
    assert.deepEqual((await judge(service,model,"IntegerDomain","member",9007199254740993n)).result,{kind:"true"});
    assert.deepEqual((await judge(service,model,"IntegerDomain","member",scalarUnit)).result,{kind:"false"});
    assert.deepEqual((await judge(service,model,"IntegerDomain","member",undefined)).result,
        {kind:"invalid",diagnostic:"invalid-judgment"});
    const unavailable = await createLeanScalarService({toolchainRoot:toolchainRoot+"/missing"});
    t.after(() => unavailable.close());
    assert.deepEqual((await judge(unavailable,model,"Equal")).result,{kind:"unknown",diagnostic:"tool-unavailable"});
});

test("warm requests reuse Lean state and invalidate on a transitive import or revision change",async t => {
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const model = await linked();
    const [first,second] = await Promise.all([
        judge(service,model,"Big","point"),judge(service,model,"Big","point"),
    ]);
    assert.deepEqual(second.result,first.result);
    assert.equal(first.provenance.reused,false);
    assert.equal(second.provenance.reused,true);
    assert.equal(first.provenance.worker,second.provenance.worker);
    assert.equal(first.provenance.input,second.provenance.input);
    const changed = await linked("9007199254740994");
    const transitive = await judge(service,changed,"Big","point");
    assert.deepEqual(transitive.result,{kind:"point",value:["int","9007199254741001"]});
    assert.notEqual(transitive.model.snapshot,first.model.snapshot);
    assert.notEqual(transitive.provenance.input,first.provenance.input);
    assert.equal(transitive.provenance.reused,false);
    const migrated = await linked("9007199254740993","native-fixture-v2");
    const versioned = await judge(service,migrated,"Big","point");
    assert.deepEqual(versioned.result,first.result);
    assert.notEqual(versioned.provenance.input,first.provenance.input);
    assert.equal(versioned.provenance.reused,false);
    assert.equal(versioned.provenance.worker,first.provenance.worker);
});

test("timeout and cancellation discard the worker and the next request can succeed",async t => {
    const model = await linked();
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const timedOut = await judge(service,model,"Big","point",undefined,{timeoutMs:1});
    assert.deepEqual(timedOut.result,{kind:"unknown",diagnostic:"timeout"});
    assert.equal(timedOut.provenance.worker,undefined);
    const abort = new AbortController();
    const cancelled = judge(service,model,"Big","point",undefined,{signal:abort.signal});
    setImmediate(() => abort.abort());
    assert.deepEqual((await cancelled).result,{kind:"unknown",diagnostic:"cancelled"});
    const after = await judge(service,model,"Different");
    assert.deepEqual(after.result,{kind:"false"});
    assert.ok(after.provenance.worker >= 2);
    assert.equal(after.provenance.reused,false);
});

test("well-formed requests reach Lean when they exceed the quick route or shadow Int",async t => {
    const linked = await linkSources([{id:"general-fallback.uv",text:`module Main
        type Captured(Int:Int, value:Int) = value end type
        type Deep = ${"-(".repeat(110)}1${")".repeat(110)} end type
        type Oversized = "${"A".repeat(45000)}" end type
        end module`}],{byPath:async()=>undefined,byModule:async()=>[]},{semanticsVersion:"general-fallback-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    for (const [name,args,expected] of [
        ["Captured",[7n,7n],{kind:"point",value:["int","7"]}],
        ["Captured",[7n,8n],{kind:"invalid",diagnostic:"invalid-argument"}],
        ["Deep",[],{kind:"unknown",diagnostic:"linked-budget"}],
        ["Oversized",[],{kind:"unknown",diagnostic:"linked-budget"}],
    ]) {
        const response = await service.evaluate(snapshot,{...request(snapshot,name,"point"),args});
        assert.deepEqual(response.result,expected,name);
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1,name);
    }
});

test("a published stdlib product and a user product use the same native membership rules",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    assert.ok(snapshot.view.modules.some(({id,source}) => id === '["Metrics"]'
        && source.file === ".unvibe-stdlib/metrics.uv"));
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const fields = [
        ["parameterCount",["int","1"]],
        ["statementReads",["list",[["set",[["string","value"]]]]]],
        ["sharedPairs",["int","0"]],
        ["totalPairs",["int","1"]],
    ];
    for (const [module,name] of [["Metrics","Function"],["StdlibFixture","UserMetrics"],["StdlibFixture","ImportedMetrics"]]) {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        for (const [point,kind] of [
            [["record",fields], "true"],
            [["record",[...fields.toReversed(),["extra",["unit"]]]], "true"],
            [["record",fields.slice(0,-1)], "false"],
            [["record",fields.map(([name,value]) => [name,name === "statementReads"
                ? ["list",[["set",[["bool",false]]]]] : value])], "false"],
            [["list",[]], "false"],
        ]) {
            const result = await service.evaluate(snapshot,{kind:"member",symbol,point});
            assert.deepEqual(result.result,{kind},symbol.symbol);
            assert.equal(result.provenance.name,"Lean");
            assert.ok(result.provenance.worker >= 1);
        }
    }
});

test("closed stdlib products check the exact field set through linked declarations",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const fields = [["sender",["string","alice"]],["receiver",["string","bob"]],["operation",["string","ping"]]];
    const query = async (module,name,point,args=[]) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{kind:"member",symbol,point,args});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    for (const [module,name] of [["Session","Message"],["StdlibFixture","UserMessage"],["StdlibFixture","ImportedMessage"]]) {
        for (const [point,expected] of [
            [["record",fields.toReversed()],{kind:"true"}],
            [["record",fields.slice(0,-1)],{kind:"false"}],
            [["record",[...fields,["extra",["unit"]]]],{kind:"false"}],
            [["record",fields.map(([label,value]) => [label,label === "sender" ? ["unit"] : value])],{kind:"false"}],
            [["list",[]],{kind:"false"}],
        ]) {
            assert.deepEqual(await query(module,name,point),expected,name);
        }
    }
    const names = ["set",[["string","operation"],["string","sender"],["string","receiver"],["string","sender"]]];
    for (const [module,name] of [["Collection","FieldSet"],["StdlibFixture","UserFieldSet"]]) {
        assert.deepEqual(await query(module,name,["record",fields],[names]),{kind:"true"});
        assert.deepEqual(await query(module,name,["record",fields.slice(0,-1)],[names]),{kind:"false"});
        assert.deepEqual(await query(module,name,["record",fields],[["set",[["int","7"]]]]),
            {kind:"invalid",diagnostic:"invalid-argument"});
    }
    assert.deepEqual(await query("StdlibFixture","DifferentFields",["record",fields],[names]),
        {kind:"unknown",diagnostic:"structured-judgment-required"});
});

test("stdlib UTF-16 conversions preserve exact code units and check the result contract",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = async (module,name,kind,args) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{kind,symbol,args});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    for (const [source,units] of [
        ["",[]],["A😀"+loneSurrogate,[65,55357,56832,55296]],
    ]) {
        const list = ["list",units.map(unit => ["int",String(unit)])];
        for (const [module,toList,toString] of [
            ["Strings","Units","FromUnits"],["StdlibFixture","UserUnits","UserFromUnits"],
        ]) {
            const result = await query(module,toList,"point",[source]);
            assert.deepEqual(result,{kind:"point",value:list});
            assert.deepEqual(await query(module,toString,"point",[result.value]),{kind:"point",value:["string",units]});
            assert.deepEqual(await query(module,toList,"contract",[source]),
                {kind:"contract",satisfied:true,observation:list});
        }
    }
    const observation = ["list",[["int","65"]]];
    assert.deepEqual(await query("StdlibFixture","UserShortUnits","contract",["A"]),
        {kind:"contract",satisfied:false,observation,witness:observation});
    assert.deepEqual(await query("Strings","Units","point",[1n]),
        {kind:"invalid",diagnostic:"invalid-argument"});
    for (const int of ["-1","65536"]) {
        const bad = ["list",[["int",int]]];
        assert.deepEqual(await query("Strings","FromUnits","point",[bad]),
            {kind:"invalid",diagnostic:"invalid-argument"});
        assert.deepEqual(await query("StdlibFixture","UserFromUnits","point",[bad]),
            {kind:"invalid",diagnostic:"invalid-formation"});
    }
});

test("stdlib prefix and nonempty membership follow UTF-16 code units",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = async (module,name,judgment) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{symbol,...judgment});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    for (const [prefix,text,kind] of [
        ["","",{kind:"true"}],["","😀",{kind:"true"}],
        ["😀","😀a",{kind:"true"}],["😀a","😀",{kind:"false"}],
        [String.fromCharCode(0xd83d),"😀",{kind:"true"}],
        [loneSurrogate,"😀",{kind:"false"}],["a","😀",{kind:"false"}],
        [1n,"",{kind:"invalid",diagnostic:"invalid-argument"}],
    ]) {
        assert.deepEqual(await query("Strings","Prefix",{kind:"truth",args:[prefix,text]}),kind);
    }
    for (const [module,name] of [["Strings","NonEmpty"],["StdlibFixture","UserNonEmpty"]]) {
        for (const [point,expected] of [["","false"],["😀","true"],[loneSurrogate,"true"],[0n,"false"]]) {
            assert.deepEqual(await query(module,name,{kind:"member",point}),{kind:expected},name);
        }
    }
});

test("recursive stdlib membership follows guarded subpoints and reports budget exhaustion",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = async (module,name,point) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{kind:"member",symbol,point});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    const done = ["variant","Done",["unit"]];
    const wrong = ["variant","Unknown",["unit"]];
    const loop = body => ["variant","Loop",["record",[["controller",["string","alice"]],["body",body]]]];
    const branch = child => ["variant","Branch",["record",[
        ["decider",["string","alice"]],["cases",["map",[[["string","go"],child]]]],
    ]]];
    for (const [point,expected] of [
        [done,{kind:"true"}],
        [wrong,{kind:"false"}],
        [["variant","Seq",["list",[]]],{kind:"true"}],
        [["variant","Seq",["list",[done,branch(loop(done))]]],{kind:"true"}],
        [["variant","Seq",["list",[done,branch(loop(wrong))]]],{kind:"false"}],
        [["variant","Seq",["list",Array(750).fill(done)]],{kind:"unknown",diagnostic:"linked-budget"}],
    ]) {
        assert.deepEqual(await query("Session","Protocol",point),expected);
    }
    const stop = ["variant","Stop",["unit"]];
    assert.deepEqual(await query("StdlibFixture","UserChain",["variant","Next",stop]),{kind:"true"});
    assert.deepEqual(await query("StdlibFixture","UserChain",["variant","Next",done]),{kind:"false"});
    assert.deepEqual(await query("StdlibFixture","Unguarded",stop),{kind:"unknown",diagnostic:"formation-required"});
});

/**
 * @param {import("@archeonis/unvibe-plugin-api").SymbolRef} type
 * @param {string | undefined} verdict
 * @returns {import("@archeonis/unvibe-plugin-api").ObservationBatch}
 */
function observeAssessment(type,verdict) {
    /** @type {import("@archeonis/unvibe-plugin-api").SubjectRef} */
    const subject = {kind:"sut",profile:"assessment-fixture",setupVersion:"1",observationVersion:"1"};
    const projection = "assessment";
    if (verdict === undefined) return {subject,projection,coverage:"partial",values:[]};
    const finding = ["record",[
        ["id",["string","criterion"]],
        ["verdict",["string",verdict]],
        ["reason",["string","Observed criterion"]],
        ["references",["list",[]]],
    ]];
    const point = [pointEncoding,["record",[["criteria",["list",[finding]]]]]];
    return {
        subject,projection,coverage:"complete",
        values:[{type,encoding:pointEncoding,value:JSON.stringify(point)}],
    };
}

test("typed assessment observations check the published verdict domain and report missing data",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    for (const [module,name] of [["Judge","Assessment"],["StdlibFixture","UserAssessment"]]) {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        let membershipRequests = 0;
        const check = async verdict => {
            const batch = observeAssessment(symbol,verdict);
            assert.equal(batch.subject.kind,"sut");
            const [observation] = batch.values;
            if (!observation) return {kind:"unknown",diagnostic:"missing-observation"};
            assert.equal(batch.projection,"assessment");
            assert.equal(batch.coverage,"complete");
            assert.deepEqual(observation.type,symbol);
            assert.equal(observation.encoding,"unvibe-point-v1");
            membershipRequests++;
            const result = await service.evaluate(snapshot,{
                kind:"member",symbol:observation.type,point:JSON.parse(observation.value),
            });
            assert.equal(result.provenance.name,"Lean");
            assert.ok(result.provenance.worker >= 1);
            return result.result;
        };
        assert.deepEqual(await check("met"),{kind:"true"});
        assert.deepEqual(await check("unmet"),{kind:"true"});
        assert.deepEqual(await check("pending"),{kind:"false"});
        assert.deepEqual(await check(undefined),{kind:"unknown",diagnostic:"missing-observation"});
        assert.equal(membershipRequests,3);
    }
    const symbol = {snapshot:snapshot.view.model.snapshot,symbol:'["Strings","CodeUnit"]'};
    for (const point of [["record",[]],["list",[]],["set",[]],["map",[]]]) {
        const result = await service.evaluate(snapshot,{kind:"member",symbol,point});
        assert.deepEqual(result.result,{kind:"false"});
        assert.equal(result.provenance.name,"Lean");
    }
});

test("stdlib AST predicates and user projections check structured arguments",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = async (module,name,kind,args) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{kind,symbol,args});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    const fields = [["kind",["string","If"]],["ancestorsInFunction",["set",[["string","Body"],["string","Block"]]]]];
    const node = ["record",fields];
    for (const [module,isKind,hasAncestor] of [
        ["Ast","isKind","hasAncestorInFunction"],
        ["StdlibFixture","UserIsKind","UserHasAncestor"],
    ]) {
        assert.deepEqual(await query(module,isKind,"truth",[node,"If"]),{kind:"true"});
        assert.deepEqual(await query(module,isKind,"truth",[node,"Return"]),{kind:"false"});
        assert.deepEqual(await query(module,hasAncestor,"truth",[node,"Block"]),{kind:"true"});
        assert.deepEqual(await query(module,hasAncestor,"truth",[node,"If"]),{kind:"false"});
        assert.deepEqual(await query(module,hasAncestor,"truth",[["record",fields.slice(0,1)],"Block"]),
            {kind:"invalid",diagnostic:"invalid-argument"});
        assert.deepEqual(await query(module,isKind,"truth",[node,7n]),{kind:"invalid",diagnostic:"invalid-argument"});
    }
    const observation = ["string",[73,102]];
    assert.deepEqual(await query("StdlibFixture","KindOf","point",[node]),{kind:"point",value:observation});
    assert.deepEqual(await query("StdlibFixture","KindOfNested","point",[["record",[["node",node]]]]),
        {kind:"point",value:observation});
    assert.deepEqual(await query("StdlibFixture","KindOf","contract",[node]),
        {kind:"contract",satisfied:true,observation});
    assert.deepEqual(await query("StdlibFixture","KindAsBoolean","contract",[node]),
        {kind:"contract",satisfied:false,observation,witness:observation});
});

test("generic scalar collections use the supplied type code for native list and set judgments",async t => {
    const linked = await linkProject({
        projectRoot:fileURLToPath(new URL("../../",import.meta.url)),
        specification:"spec/language/stdlib.uv",
    },{semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const integer = ["code",["primitive","int"]];
    const string = ["code",["primitive","string"]];
    const high = ["code",["universe","0"]];
    const ints = (...values) => ["list",values.map(value => ["int",String(value)])];
    const query = async (module,name,kind,args) => {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        const response = await service.evaluate(snapshot,{symbol,kind,args});
        assert.equal(response.provenance.name,"Lean");
        assert.ok(response.provenance.worker >= 1);
        return response.result;
    };
    const exact = ["set",[["int","-2"],["int","1"],["int","10"],["int","9007199254740993"]]];
    for (const [module,name] of [["Collection","ToSet"],["StdlibFixture","UserToSet"]]) {
        assert.deepEqual(await query(module,name,"point",[integer,ints(10,-2,1,-2,9007199254740993n)]),
            {kind:"point",value:exact});
        assert.deepEqual(await query(module,name,"contract",[integer,ints(10,-2,1,-2,9007199254740993n)]),
            {kind:"contract",satisfied:true,observation:exact});
        assert.deepEqual(await query(module,name,"point",[string,ints(1)]),{kind:"invalid",diagnostic:"invalid-argument"});
        assert.deepEqual(await query(module,name,"point",[high,ints()]),{kind:"invalid",diagnostic:"invalid-argument"});
    }
    for (const [module,name] of [["Collection","Count"],["StdlibFixture","UserCount"]]) {
        assert.deepEqual(await query(module,name,"point",[integer,ints(5,5,7),5n]),{kind:"point",value:["int","2"]});
        assert.deepEqual(await query(module,name,"point",[integer,ints(5,5,7),9n]),{kind:"point",value:["int","0"]});
        assert.deepEqual(await query(module,name,"point",[integer,ints(5),"5"]),{kind:"invalid",diagnostic:"invalid-argument"});
    }
    assert.deepEqual(await query("Collection","Indices","point",[string,["list",[["string","x"],["string","x"]]]]),
        {kind:"point",value:["set",[["int","0"],["int","1"]]]});
    assert.deepEqual(await query("Collection","Indices","point",[integer,ints()]),
        {kind:"point",value:["set",[]]});
});

test("a Lean protocol fault is distinct from a truth judgment or timeout",async t => {
    const worker = await openLeanScalarWorker(toolchainRoot);
    t.after(() => worker.close());
    const bad = await worker.evaluate({judgment:"truth",key:"invalid-wire",expression:["not-a-term"]});
    assert.deepEqual(bad.result,{kind:"unknown",diagnostic:"tool-failure"});
    const valid = await worker.evaluate({judgment:"truth",key:"valid-wire",expression:["empty"]});
    assert.deepEqual(valid.result,{kind:"false"});
    assert.equal(valid.trace.worker,2);
    const linked = {
        target:0,kind:"truth",args:[],point:null,definitions:[{arity:0,root:2}],
        terms:[["local",0],["bind",0,0],["node","declaration",[[..."inferred"].map(c => c.charCodeAt(0))],[1]]],
    };
    const dangling = await worker.evaluate({judgment:"general",key:"unbound-wire",expression:linked});
    assert.deepEqual(dangling.result,{kind:"invalid",diagnostic:"invalid-linked-judgment"});
    linked.terms[0] = ["builtin","Never"];
    const closed = await worker.evaluate({judgment:"general",key:"closed-wire",expression:linked});
    assert.deepEqual(closed.result,{kind:"false"});
    const budget = await worker.evaluate({judgment:"general",key:"linked-budget",expression:null});
    assert.deepEqual(budget.result,{kind:"unknown",diagnostic:"linked-budget"});
    const oversized = {...linked,terms:[["atom",["string",Array(27000).fill(65535)]],...linked.terms.slice(1)]};
    const wireBudget = await worker.evaluate({judgment:"general",key:"linked-wire-budget",expression:oversized});
    assert.deepEqual(wireBudget.result,{kind:"unknown",diagnostic:"linked-budget"});
    assert.equal(wireBudget.trace.worker,valid.trace.worker);
    const structured = {...linked,kind:"member",point:["record",[[[120],["int","7"]]]]};
    const structuredReply = await worker.evaluate({judgment:"general",key:"structured-wire",expression:structured});
    assert.deepEqual(structuredReply.result,{kind:"unknown",diagnostic:"structured-judgment-required"});
    const malformedPoint = {...structured,point:["record",[[[120],["string",[65536]]]]]};
    const malformedReply = await worker.evaluate({judgment:"general",key:"malformed-point-wire",expression:malformedPoint});
    assert.deepEqual(malformedReply.result,{kind:"unknown",diagnostic:"tool-failure"});
});

test("the native worker refuses an altered executable before starting it",
    {skip:!process.env.UNVIBE_LEAN_NATIVE_MANIFEST},async t => {
    const original = process.env.UNVIBE_LEAN_NATIVE_MANIFEST;
    const manifestSha256 = process.env.UNVIBE_LEAN_NATIVE_MANIFEST_SHA256;
    const directory = await mkdtemp(join(tmpdir(),"unvibe-native-worker-test-"));
    t.after(() => rm(directory,{force:true,recursive:true}));
    const manifestPath = join(directory,"manifest.json");
    const executable = join(directory,nativeWorkerFilename);
    await copyFile(original,manifestPath);
    await assert.rejects(materializeNativeWorker({manifestPath,manifestSha256:"0".repeat(64)},directory,{}),
        /Unrecognized native Lean manifest/u);
    await copyFile(join(dirname(original),nativeWorkerFilename),executable);
    const handle = await open(executable,"r+");
    try { await handle.write(Buffer.from([0]),0,1,0); }
    finally { await handle.close(); }
    await assert.rejects(openLeanScalarWorker(toolchainRoot,{manifestPath,manifestSha256}),
        /Unrecognized native Lean worker binary/u);
});
