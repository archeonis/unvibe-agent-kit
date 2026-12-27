import assert from "node:assert/strict";
import { test } from "node:test";
import { linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean installation");
const source = `module WindowModel
    type Window(low:Int,high:Int) = Restricted(Int, value=>value>=low and value<=high) end type
    type Swapped(low:Int,high:Int) = Restricted(Int, value=>value>=high and value<=low) end type
    type Partial(anchor:Int) = Restricted(Int, value=>[0,1][value-anchor]=0) end type
    type IllFormed(anchor:Int) = Restricted(Int, value=>value+anchor) end type
    type All(upper:Int) =
        Restricted(Int, value=>forall offset in [0,1] where value+offset<=upper end forall)
    end type
    type AllPartial(anchor:Int) =
        Restricted(Int, value=>forall offset in [0,1] where [0,1][value+offset-anchor]=offset end forall)
    end type
    type SomePartial(anchor:Int) =
        Restricted(Int, value=>exists offset in [0,1] where [0,1][value+offset-anchor]=offset end exists)
    end type
    type IllFormedAll(anchor:Int) =
        Restricted(Int, value=>forall offset in [0] where value+offset-anchor end forall)
    end type
end module`;

test("Lean preserves the linked capture order when checking dependent integer membership",async t => {
    const linked = await linkSources([{id:"window.uv",text:source}],
        {byPath:async()=>undefined,byModule:async()=>[]},{semanticsVersion:"dependent-integer-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const rows = [
        ["Window",[2n,5n],2n,"true"],
        ["Window",[2n,5n],3n,"true"],
        ["Window",[2n,5n],5n,"true"],
        ["Window",[2n,5n],6n,"false"],
        ["Window",[2n,5n],true,"false"],
        ["Swapped",[2n,5n],3n,"false"],
        ["Partial",[2n],2n,"true"],
        ["Partial",[2n],3n,"false"],
        ["Partial",[2n],4n,"undefined"],
        ["IllFormed",[2n],3n,"invalid"],
        ["IllFormed",[2n],false,"invalid"],
        ["All",[3n],2n,"true"],
        ["All",[3n],3n,"false"],
        ["AllPartial",[2n],3n,"false"],
        ["AllPartial",[2n],4n,"undefined"],
        ["SomePartial",[2n],2n,"true"],
        ["SomePartial",[2n],4n,"undefined"],
        ["IllFormedAll",[1n],1n,"invalid"],
    ];
    for (const [name,args,point,kind] of rows) {
        const response = await service.evaluate(snapshot,{
            kind:"member",args,point,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["WindowModel",name])},
        });
        assert.equal(response.result.kind,kind,name);
        assert.equal(response.provenance.name,"Lean");
    }
});
