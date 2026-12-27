import assert from "node:assert/strict";
import { test } from "node:test";
import { linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean installation");
const text = `module QuoteFixture
    type Code = Quote(Int) end type
    type Alias = Int end type
    type Same = Quote(Alias)=Code end type
    type Different = Quote(String)=Code end type
    type Eliminate = El(Quote(7)) end type
    type Nested = El(Quote(Quote(Int)))=Code end type
    type InvalidElimination = El(7) end type
    type Decode(T:U₀) = El(T) end type
    type ValueCode = Quote(9007199254740993) end type
    type RankOne = Quote(U₀) end type
    type RankTwo = Quote(Quote(U₀)) end type
    type UniverseZero = U₀ end type
    type UniverseOne = U₁ end type
    type UniverseTwo = U₂ end type
    type Applied = Decode(Quote(7)) end type
    type Elevated = Decode(Quote(U₀)) end type
    type Ignore(T:U₀) = 7 end type
    type ElevatedUnused = Ignore(Quote(U₀)) end type
    type Low = Quote(Int) belongs to U₀ end type
    type TooHigh = Quote(U₀) belongs to U₀ end type
    type Cumulative = Quote(U₀) belongs to U₁ end type
end module`;

test("Lean retains structural quotes, eliminates code and checks universe levels",async t => {
    const linked = await linkSources([{id:"quoted.uv",text}],
        {byPath:async()=>undefined,byModule:async()=>[]},{semanticsVersion:"closed-universes-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = (name,kind,fields) => service.evaluate(snapshot,{
        kind,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["QuoteFixture",name])},...fields,
    });
    for (const [name,kind,result] of [
        ["Code","point",{kind:"point",value:["code",["primitive","int"]]}],
        ["Same","truth",{kind:"true"}],
        ["Different","truth",{kind:"false"}],
        ["Eliminate","point",{kind:"point",value:["int","7"]}],
        ["Nested","truth",{kind:"true"}],
        ["InvalidElimination","point",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["Applied","point",{kind:"point",value:["int","7"]}],
        ["Elevated","point",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["ElevatedUnused","point",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["Low","truth",{kind:"true"}],
        ["TooHigh","truth",{kind:"false"}],
        ["Cumulative","truth",{kind:"true"}],
    ]) {
        const response = await query(name,kind);
        assert.deepEqual(response.result,result,name);
        assert.equal(response.provenance.name,"Lean");
    }

    const value = (await query("ValueCode","point")).result.value;
    const rankOne = (await query("RankOne","point")).result.value;
    const rankTwo = (await query("RankTwo","point")).result.value;
    assert.deepEqual(value,["code",["int","9007199254740993"]]);
    assert.deepEqual(rankOne,["code",["universe","0"]]);
    assert.deepEqual(rankTwo,["code",["quote",["universe","0"]]]);
    for (const [name,kind,fields,expected] of [
        ["Decode","point",{args:[value]},{kind:"point",value:["int","9007199254740993"]}],
        ["Decode","point",{args:[rankOne]},{kind:"invalid",diagnostic:"invalid-argument"}],
        ["UniverseZero","member",{point:value},{kind:"true"}],
        ["UniverseZero","member",{point:rankOne},{kind:"false"}],
        ["UniverseOne","member",{point:rankOne},{kind:"true"}],
        ["UniverseOne","member",{point:rankTwo},{kind:"false"}],
        ["UniverseTwo","member",{point:rankTwo},{kind:"true"}],
        ["Decode","member",{args:[["code",["int-interval","2",null]]],point:2n},{kind:"true"}],
        ["Decode","member",{args:[["code",["int-interval","2",null]]],point:1n},{kind:"false"}],
    ]) {
        const response = await query(name,kind,fields);
        assert.deepEqual(response.result,expected,name);
        assert.equal(response.provenance.name,"Lean");
    }
    const malformed = await query("UniverseZero","member",{point:["code",["primitive","unknown"]]});
    assert.deepEqual(malformed.result,{kind:"invalid",diagnostic:"invalid-judgment"});
    let nested = ["unit"];
    for (let i=0;i<96;i++) nested = ["quote",nested];
    const budget = await query("UniverseZero","member",{point:["code",nested]});
    assert.deepEqual(budget.result,{kind:"unknown",diagnostic:"linked-budget"});
    assert.equal(budget.provenance.name,"Lean");
});
