import assert from "node:assert/strict";
import { test } from "node:test";
import { linkSources } from "../../packages/language/dist/index.js";
import { createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean installation");

const largeRelation = Array.from({length:65},(_,i) => `record first:${i}, second:${i} end record`).join(",");
const fixture = `module FiniteFixture
    type Equal = set[1,"1",1]=set["1",1] end type
    type OrderedIntegers = set[10,2,-2,-10,2] end type
    type OrderedPairs = set[record first:10,second:1 end record,
                            record first:2,second:10 end record,
                            record first:2,second:2 end record] end type
    type OrderedScalars = set["a",10,true,null,unit,false] end type
    type OrderedText = set["","a","𐀀","a"] end type
    type Distinct = set[1]=set["1"] end type
    type InUnion = 3 in (set[1,2] union set[2,3]) end type
    type InIntersection = 1 in (set[1,2] intersection set[2,3]) end type
    type InDifference = 1 in (set[1,2] difference set[2,3]) end type
    type Empty = (set[] intersection set[1])=set[] end type
    type Edges = set[record first:1, second:7 end record,
                     record first:2, second:8 end record,
                     record first:1, second:8 end record] end type
    type Tail = set[record first:8, second:4 end record,
                    record first:7, second:5 end record,
                    record first:9, second:6 end record] end type
    type Joined = collect set p in Edges, q in Tail where p.second=q.first
        yield record second:q.second, first:p.first end record end collect end type
    type LastHop = set[record first:4, second:9 end record] end type
    type TwiceJoined = collect set p in Joined, q in LastHop where p.second=q.first
        yield record first:p.first, second:q.second end record end collect end type
    type TwiceMatches = TwiceJoined=set[record first:2, second:9 end record,
                                        record first:1, second:9 end record] end type
    type Sources = collect set edge in Joined yield edge.first end collect end type
    type Destinations = collect set edge in Joined yield edge.second end collect end type
    type Reversed = collect set edge in Joined yield record first:edge.second, second:edge.first end record
        end collect end type
    type Projections = Sources=set[1,2] end type
    type RangeMatches = Destinations=set[4,5] end type
    type ReverseMatches = Reversed=set[record first:4, second:1 end record,
                                       record first:5, second:1 end record,
                                       record first:4, second:2 end record] end type
    type JoinEmpty = collect set p in Edges, q in set[] where p.second=q.first
        yield record first:p.first, second:q.second end record end collect end type
    type Malformed = collect set p in set[1], q in Tail where p.second=q.first
        yield record first:p.first, second:q.second end record end collect end type
    type InvalidElement = set[Int] end type
    type Partial = set[[1][4]] end type
    type Large = set[${largeRelation}] end type
    type TooManyPairs = collect set p in Large, q in Large where p.second=q.first
        yield record first:p.first, second:q.second end record end collect end type
end module`;

test("Lean checks finite extensional sets and composes pair relations by their shared endpoint",async t => {
    const linked = await linkSources([{id:"finite.uv",text:fixture}],
        {byPath:async()=>undefined,byModule:async()=>[]},{semanticsVersion:"closed-finite-relations-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    async function evaluate(name,kind) {
        const response = await service.evaluate(snapshot,{
            kind,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["FiniteFixture",name])},
        });
        assert.equal(response.provenance?.name,"Lean",JSON.stringify(response.result));
        return response.result;
    }
    for (const [name,kind] of [
        ["Equal","true"], ["Distinct","false"], ["InUnion","true"],
        ["InIntersection","false"], ["InDifference","true"], ["Empty","true"], ["TwiceMatches","true"],
        ["Projections","true"], ["RangeMatches","true"], ["ReverseMatches","true"],
    ]) assert.deepEqual(await evaluate(name,"truth"),{kind},name);

    for (const [name,expected] of [
        ["OrderedIntegers",[["int","-10"],["int","-2"],["int","2"],["int","10"]]],
        ["OrderedPairs",[[2,2],[2,10],[10,1]].map(([first,second])=>
            ["record",[["first",["int",String(first)]],["second",["int",String(second)]]]])],
        ["OrderedScalars",[["unit"],["null"],["bool",false],["bool",true],["int","10"],["string",[97]]]],
        ["OrderedText",[["string",[97]],["string",[55296,56320]],["string",[57344]]]],
    ]) {
        assert.deepEqual(await evaluate(name,"point"),{kind:"point",value:["set",expected]},name);
    }

    const joined = await evaluate("Joined","point");
    assert.equal(joined.kind,"point");
    assert.equal(joined.value[0],"set");
    const fields = joined.value[1].map(([tag,fields]) => {
        assert.equal(tag,"record");
        assert.deepEqual(fields.map(([name,value]) => [name,value[0]]),[["first","int"],["second","int"]]);
        return fields.map(([,value]) => value[1]);
    });
    assert.deepEqual(fields.sort(),[["1","4"],["1","5"],["2","4"]]);
    assert.deepEqual(await evaluate("JoinEmpty","point"),{kind:"point",value:["set",[]]});
    assert.deepEqual(await evaluate("Malformed","point"),{kind:"invalid",diagnostic:"invalid-formation"});
    assert.deepEqual(await evaluate("InvalidElement","point"),{kind:"invalid",diagnostic:"invalid-formation"});
    assert.deepEqual(await evaluate("Partial","point"),{kind:"undefined"});
    assert.deepEqual(await evaluate("TooManyPairs","point"),{kind:"unknown",diagnostic:"finite-budget"});
});
