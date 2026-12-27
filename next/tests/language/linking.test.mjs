import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const language = () => import("../../packages/language/dist/index.js");
const pluginApi = () => import("../../packages/plugin-api/dist/index.js");
const declaration = JSON.stringify(["Support", "Value"]);
const support = "module Support provides Value end provides type Value:point Int = 1 end type end module";
const rootText = 'import "dep.uv"\nmodule Main requires Support.Value end requires\n'
    + "  type Result(x:Int):point Int = x + Support.Value end type\nend module";
const roots = [{id:"main.uv", text:rootText}];
const supportFile = {id:"dep.uv", text:support};
const unused = async () => { throw new Error("unexpected lookup"); };
const versions = {semanticsVersion:"fixture-semantic-v1"};

test("links user imports and preserves original declaration and binder locations", async () => {
    const { linkSources } = await language();
    const { resolveSymbol } = await pluginApi();
    const linked = await linkSources(roots, {
        byPath: async (from, path) => {
            assert.deepEqual([from, path], ["main.uv", "dep.uv"]);
            return supportFile;
        },
        byModule: unused,
    }, versions);
    assert.equal(linked.status, "linked");
    const {view} = linked.snapshot;
    assert.deepEqual(view.model.entrypoints, ["main.uv"]);
    const importStart = rootText.indexOf('"dep.uv"');
    assert.deepEqual(view.imports[0], {
        target:"dep.uv",
        source:{snapshot:view.model.snapshot,file:"main.uv",start:importStart,end:importStart + '"dep.uv"'.length},
    });
    const identifierStart = support.indexOf("Value:point");
    assert.deepEqual(resolveSymbol(view, {snapshot:view.model.snapshot, symbol:declaration}), {
        ok:true,
        value:{id:declaration, name:"Value", source:{snapshot:view.model.snapshot, file:"dep.uv",
            start:identifierStart, end:identifierStart + "Value".length}},
    });
    const usage = view.references.find(({source}) => source.start === rootText.lastIndexOf("Support.Value"));
    assert.deepEqual(usage?.target, {snapshot:view.model.snapshot, symbol:declaration});
    assert.equal(rootText.slice(usage.source.start,usage.source.end), "Support.Value");
    const binder = view.binders.find(({name}) => name === "x");
    assert.ok(binder);
    assert.equal(rootText.slice(binder.source.start, binder.source.end), "x");
    assert.deepEqual(view.lexicalReferences.map(({target}) => target.symbol), [binder.id]);
    assert(Object.isFrozen(view) && Object.isFrozen(linked.snapshot.specification.files[0].ast));

    const wildcard = await linkSources([{id:"main.uv",text:rootText.replace('import "dep.uv"', "import Support.*")}], {
        byPath:unused,
        byModule:async name => {
            assert.equal(name, "Support");
            return [supportFile];
        },
    }, versions);
    assert.equal(wildcard.status, "linked");
    assert.equal(wildcard.snapshot.view.imports[0].target, "dep.uv");
    const revised = await linkSources(roots, {
        byPath:async () => ({...supportFile,text:support.replace("= 1", "= 2")}), byModule:unused,
    }, versions);
    assert.equal(revised.status, "linked");
    assert.notEqual(revised.snapshot.view.model.snapshot, view.model.snapshot);
    assert.ok(revised.snapshot.view.declarations.some(({id}) => id === declaration));
});

test("the filesystem entry loads project and bundled standard-library imports", async t => {
    const { linkProject } = await language();
    const root = await mkdtemp(join(tmpdir(),"unvibe-linking-"));
    t.after(() => rm(root,{recursive:true,force:true}));
    await writeFile(join(root,"main.uv"),"import Collection.*\n"+rootText);
    await writeFile(join(root,"dep.uv"),support);
    const linked = await linkProject({projectRoot:root,specification:"main.uv"},versions);
    assert.equal(linked.status, "linked");
    const {view} = linked.snapshot;
    assert.deepEqual(view.imports.filter(({source}) => source.file === "main.uv").map(({target}) => target),
        [".unvibe-stdlib/collection.uv","dep.uv"]);
    assert.ok(view.modules.some(({id,source}) => id === '["Collection"]' && source.file === ".unvibe-stdlib/collection.uv"));
});

test("syntax, missing names and duplicate declarations report the original source span", async () => {
    const { linkSources } = await language();
    const prefix = 'describe "🚀"\nmodule Support provides Value end provides\n  type Value:point Int = 1 end type\n';
    for (const [kind, member, token] of [
        ["syntax", "  type Result:point Int = @ end type", "@"],
        ["linkage", "  type Result:point Int = Unknown end type", "Unknown"],
        ["linkage", "  type Result = Int end type\n  type Result = Int end type", "Result"],
    ]) {
        const text = prefix + member + "\nend module";
        const start = text.lastIndexOf(token);
        const row = text.slice(0, start).split("\n");
        const result = await linkSources(roots, {byPath:async () => ({id:"dep.uv",text}), byModule:unused}, versions);
        assert.equal(result.phase, "linking");
        assert.equal(result.status, "rejected");
        assert.equal(result.diagnostic.kind, kind);
        assert.equal(result.diagnostic.span.file, "dep.uv");
        assert.deepEqual(result.diagnostic.span.start, {offset:start,line:row.length,column:row.at(-1).length+1});
        assert.equal(result.diagnostic.span.end.offset, start + token.length);
    }
    const missing = await linkSources(roots, {byPath:async () => undefined,byModule:unused}, versions);
    assert.equal(missing.status, "rejected");
    assert.equal(missing.diagnostic.kind, "source-unavailable");
    assert.equal(rootText.slice(missing.diagnostic.span.start.offset,missing.diagnostic.span.end.offset), '"dep.uv"');
});

test("formation consumes the linked snapshot without source reads or identity changes", async () => {
    const { linkSources, formLinkedSnapshot } = await language();
    let resolutions = 0;
    const linked = await linkSources(roots, {
        byPath:async () => {
            assert.equal(++resolutions, 1, "source resolution must not run again");
            return supportFile;
        },
        byModule:unused,
    }, versions);
    assert.equal(linked.status, "linked");
    const result = await formLinkedSnapshot(linked.snapshot, input => {
        assert.equal(input, linked.snapshot);
        assert.equal(input.specification.files.find(({path}) => path === "dep.uv").ast.modules[0].declarations[0].id, declaration);
        return {status:"incomplete",diagnostics:[{kind:"unavailable-semantics"}]};
    });
    assert.equal(linked.phase, "linking");
    assert.equal(result.phase, "formation");
    assert.equal(result.model, linked.snapshot.view.model);
    assert.equal(result.result.status, "incomplete");
    assert.equal(resolutions, 1);
});
