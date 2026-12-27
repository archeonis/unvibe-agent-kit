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
        const response = await service.evaluate(snapshot,{
            kind,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["QuoteFixture",name])},
        });
        assert.deepEqual(response.result,result,name);
        assert.equal(response.provenance.name,"Lean");
    }
});
