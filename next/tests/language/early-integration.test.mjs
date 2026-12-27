import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { linkSources } from "../../packages/language/dist/index.js";
import { checkLeanCounterInvariant, checkLeanDependentQuote, createLeanScalarService } from "../../packages/cli/src/scalar-route.mjs";
import { openCounter } from "./fixtures/l05/counter.ts";

const toolchainRoot = process.env.UNVIBE_LEAN_TOOLCHAIN;
assert(toolchainRoot,"Set UNVIBE_LEAN_TOOLCHAIN to the verified Lean installation");
const source = await readFile(new URL("../../spec/language/early-integration.uv",import.meta.url),"utf8");
const specifications = [{id:"early-integration.uv",text:source}];
const noImports = {byPath:async () => undefined,byModule:async () => []};
const semanticsVersion = "native-early-integration-v1";

test("the bounded counter links and its frozen transition vector goes through Lean",async t => {
    const linked = await linkSources(specifications,noImports,{semanticsVersion});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const {snapshot} = linked;
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    const query = (name,kind,args=[]) => service.evaluate(snapshot,{
        kind,args,symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["EarlyCounter",name])},
    });
    let count = BigInt((await query("Initial","point")).result.value[1]);
    const trace = [count];
    for (let step=0; step<3; step++) {
        const outcome = await query("Advance","point",[count]);
        assert.equal(outcome.provenance.name,"Lean");
        count = BigInt(outcome.result.value[1]);
        assert.equal((await query("Safe","truth",[count])).result.kind,"true");
        trace.push(count);
    }
    assert.deepEqual(trace,[0n,1n,2n,2n]);
    const temporal = [];
    for (const state of trace) temporal.push((await query("ReachedBound","truth",[state])).result.kind);
    assert.deepEqual(temporal,["false","false","true","true"]);
    const unsafe = await query("MutatedAdvance","point",[2n]);
    assert.deepEqual(unsafe.result,{kind:"point",value:["int","3"]});
    assert.equal((await query("Safe","truth",[BigInt(unsafe.result.value[1])])).result.kind,"false");
    assert.equal((await query("Safe","truth",[true])).result.kind,"invalid");
});

test("one linked step relation distinguishes real TypeScript traces, a fault and missing observation",async t => {
    const linked = await linkSources(specifications,noImports,{semanticsVersion});
    assert.equal(linked.status,"linked");
    const {snapshot} = linked;
    const refinement = snapshot.specification.files[0].ast.modules
        .find(({id}) => id === '["EarlyCounter"]').refinements[0];
    assert.equal(refinement.id,'["EarlyCounter","CounterTrace"]');
    assert.equal(refinement.mode,"traces");
    assert.equal(refinement.concrete.path,"../../tests/language/fixtures/l05/counter.ts");
    const service = await createLeanScalarService({toolchainRoot});
    t.after(() => service.close());
    async function observe(fault) {
        const subject = openCounter(fault);
        let before = subject.observe();
        if (before === undefined) return {kind:"open",reason:"missing-observation"};
        const states = [before];
        for (let step=0; step<3; step++) {
            subject.step();
            const after = subject.observe();
            if (after === undefined) return {kind:"open",reason:"missing-observation"};
            const outcome = await service.evaluate(snapshot,{
                kind:"truth",args:[before,after],
                symbol:{snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify(["EarlyCounter","ObservedStep"])},
            });
            assert.equal(outcome.provenance.name,"Lean");
            states.push(after);
            if (outcome.result.kind === "false") return {kind:"violating-trace",states};
            assert.equal(outcome.result.kind,"true");
            before = after;
        }
        return {kind:"observed",states};
    }
    assert.deepEqual(await observe("none"),{kind:"observed",states:[0n,1n,2n,2n]});
    assert.deepEqual(await observe("uncapped"),{kind:"violating-trace",states:[0n,1n,2n,3n]});
    assert.deepEqual(await observe("missing"),{kind:"open",reason:"missing-observation"});
});

test("the pinned Lean tactic proves the linked guarded step and leaves the mutation open",async () => {
    const linked = await linkSources(specifications,noImports,{semanticsVersion});
    assert.equal(linked.status,"linked");
    const symbol = name => JSON.stringify(["EarlyCounter",name]);
    const options = {toolchainRoot,initial:symbol("Initial"),invariant:symbol("Safe")};
    const proof = await checkLeanCounterInvariant(linked.snapshot,{...options,advance:symbol("Advance")});
    assert.equal(proof.kind,"checked-proof",JSON.stringify(proof));
    assert.equal(proof.scope,"inductive-invariant");
    assert.equal(proof.model,linked.snapshot.view.model);
    assert.match(proof.proof,/^[a-f0-9]{64}$/u);
    const rejected = await checkLeanCounterInvariant(linked.snapshot,{...options,advance:symbol("MutatedAdvance")});
    assert.deepEqual(rejected,{kind:"open",reason:"proof-not-established",model:linked.snapshot.view.model});
});

test("Lean checks dependent Quote/El formation and rejects the elevated universe",async () => {
    const symbol = JSON.stringify(["EarlyUniverse","Witness"]);
    const linked = await linkSources(specifications,noImports,{semanticsVersion});
    assert.equal(linked.status,"linked");
    const admitted = await checkLeanDependentQuote(linked.snapshot,{toolchainRoot,symbol});
    assert.equal(admitted.kind,"formed",JSON.stringify(admitted));
    assert.equal(admitted.value,"7");
    const changed = await linkSources([{id:"early-integration.uv",text:source.replace("Quote(Int),7","Quote(U₀),7")}],
        noImports,{semanticsVersion});
    assert.equal(changed.status,"linked");
    const invalid = await checkLeanDependentQuote(changed.snapshot,{toolchainRoot,symbol});
    assert.deepEqual(invalid,{kind:"invalid",reason:"invalid-universe-level",model:changed.snapshot.view.model});
});
