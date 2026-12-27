import assert from "node:assert/strict";
import { test } from "node:test";
import { linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean installation");

const library = {id:"chain.uv",text:`module Chains
    provides Chain Measure Partial NoDescent end provides
    type Chain = recursive X . sum End:Unit, Next:X end sum end type
    type Measure(xs:Chain): point Int = match xs
        case End then El(Quote(0)) end case
        case Next(tail) then 1+Measure(tail) end case end match end type
    type Partial(xs:Chain): point Int = match xs
        case End then 2 end case
        case Next(tail) then [7][Partial(tail)] end case end match end type
    type NoDescent(xs:Chain): point Int = match xs
        case End then 0 end case
        case Next(tail) then NoDescent(xs) end case end match end type
end module`};

const longChain = Array.from({length:65},(_,i) =>
    `type Link${i}=Variant("Next",${i===0?"Empty":"Link"+(i-1)}) end type`).join("\n");
const caller = {id:"main.uv",text:`import "./chain.uv"
module Client
    requires Chains.Measure Chains.Partial Chains.NoDescent end requires
    type Empty = Variant("End",Unit) end type
    type One = Variant("Next",Empty) end type
    type Three = Variant("Next",Variant("Next",One)) end type
    ${longChain}
    type Base = Chains.Measure(Empty) end type
    type Recursive = Chains.Measure(Three) end type
    type PartialBase = Chains.Partial(Empty) end type
    type UndefinedStep = Chains.Partial(One) end type
    type BadInput = Chains.Measure(Variant("End",7)) end type
    type Nondecreasing = Chains.NoDescent(One) end type
    type AtBudget = Chains.Measure(Link63) end type
    type Exhausted = Chains.Measure(Link64) end type
end module`};

test("Lean distinguishes structurally decreasing folds, an undefined step, bad descent and exhaustion",async t => {
    const linked = await linkSources([caller],
        {byPath:async()=>library,byModule:async()=>[]},{semanticsVersion:"closed-chain-fold-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    for (const [name,expected] of [
        ["Base",{kind:"point",value:["int","0"]}],
        ["Recursive",{kind:"point",value:["int","3"]}],
        ["PartialBase",{kind:"point",value:["int","2"]}],
        ["UndefinedStep",{kind:"undefined"}],
        ["BadInput",{kind:"invalid",diagnostic:"invalid-formation"}],
        ["Nondecreasing",{kind:"invalid",diagnostic:"invalid-recursion"}],
        ["AtBudget",{kind:"point",value:["int","64"]}],
        ["Exhausted",{kind:"unknown",diagnostic:"recursion-budget"}],
    ]) {
        const response = await service.evaluate(snapshot,{
            kind:"point",symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["Client",name])},
        });
        assert.deepEqual(response.result,expected,name);
        assert.equal(response.provenance?.name,"Lean",name);
    }
});
