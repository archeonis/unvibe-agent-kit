import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lowerQueryPoints } from "../../packages/kernel/src/general-judgment.mjs";
import { test } from "node:test";
import { auditExports, inventoryIds } from "../../scripts/stdlib-audit.mjs";
import { cases } from "./fixtures/stdlib-cases.mjs";

const inventory = {Ast:{isKind:{},Removed:{category:"retired"}}};
const id = '["Ast","isKind"]';
const model = {snapshot:"fixture"};
const entry = {moduleId:'["Ast"]',targetId:id};
function snapshot(exports=[entry]) {
    return {view:{model},specification:{
        symbols:[{kind:"module",id:entry.moduleId,span:{file:".unvibe-stdlib/ast.uv"}}],
        exports:[...exports,{moduleId:'["User"]',targetId:'["User","isKind"]'}],
    }};
}

// Exercise evidence accounting in isolation. Only the packed command runs Lean.
const rows = new Map([[id,cases.get(id)]]);
function fixture(overrides={}) {
    return {async evaluate(input,query) {
        assert.equal(input.view.model,model);
        assert.deepEqual(query.symbol,{snapshot:model.snapshot,symbol:id});
        return {model,provenance:{name:"Lean",worker:1},
            result:{kind:query.args[1] === "x" ? "true":"false"},...overrides};
    }};
}

test("active inventory excludes retired rows and user declarations",async () => {
    assert.deepEqual(inventoryIds(inventory),[id]);
    assert.deepEqual(await auditExports(snapshot(),inventory,rows,fixture()),{checked:[id],failures:[]});
});

test("missing, extra and duplicate exports and absent cases fail the audit",async () => {
    for (const [exports,checks,reason] of [
        [[],rows,"Missing export"],
        [[entry,entry],rows,"Duplicate export"],
        [[entry,{...entry,targetId:'["Ast","Added"]'}],rows,"Unexpected export"],
        [[entry],new Map(),"Missing contrasting cases"],
    ]) {
        const {failures} = await auditExports(snapshot(exports),inventory,checks,fixture());
        assert.ok(failures.some(message => message.startsWith(reason)),reason);
    }
});

test("unsupported translation, wrong answers and unbound evidence cannot close an export",async () => {
    for (const overrides of [
        {result:{kind:"unknown",diagnostic:"unsupported-primitive"}},
        {result:{kind:"false"}},{model:{snapshot:"other"}},{provenance:undefined},
    ]) {
        const {checked,failures} = await auditExports(snapshot(),inventory,rows,fixture(overrides));
        assert.deepEqual(checked,[]);
        assert.ok(failures.length);
    }
});

test("registered cases target active published IDs and include distinct inputs and answers",async () => {
    const published = JSON.parse(await readFile(new URL(
        "../../../packages/language/reference/stdlib-verification-inventory.json",import.meta.url),"utf8"));
    const ids = new Set(inventoryIds(published));
    assert.equal(ids.size,184);
    assert.deepEqual(new Set(cases.keys()),ids);
    for (const [key,samples] of cases) {
        for (const {query} of samples) {
            lowerQueryPoints(query.args,query.point,query.kind === "member",atom => {
                assert.ok(["string","boolean","bigint"].includes(typeof atom),key);
                return atom;
            });
        }
        const first = samples[0];
        assert.ok(samples.some(({query,expected}) => query.kind === first.query.kind
            && JSON.stringify(expected) !== JSON.stringify(first.expected)),key);
        assert.notDeepEqual(first.query,samples.at(-1).query,key);
    }
});

test("every registered query is submitted, even after an unsupported judgment",async () => {
    const published = JSON.parse(await readFile(new URL(
        "../../../packages/language/reference/stdlib-verification-inventory.json",import.meta.url),"utf8"));
    const symbols = Object.keys(published).map(name => ({
        id:JSON.stringify([name]),kind:"module",span:{file:".unvibe-stdlib/" + name + ".uv"},
    }));
    const exports = inventoryIds(published).map(targetId => ({
        targetId,moduleId:JSON.stringify([JSON.parse(targetId)[0]]),
    }));
    const submitted = [];
    const {checked,failures} = await auditExports({view:{model},specification:{symbols,exports}},published,cases,{
        async evaluate(_,query) {
            submitted.push(query.symbol.symbol);
            return {model,result:{kind:"unknown",diagnostic:"unsupported-primitive"}};
        },
    });
    assert.deepEqual(checked,[]);
    assert.deepEqual(submitted.sort(),[...cases].flatMap(([key,rows]) => rows.map(() => key)).sort());
    assert.equal(failures.length,submitted.length);
});
