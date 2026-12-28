import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { auditExports } from "./stdlib-audit.mjs";
import { cases } from "../tests/language/fixtures/stdlib-cases.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const inventory = JSON.parse(await readFile(join(root,"../packages/language/reference/stdlib-verification-inventory.json"),"utf8"));
// Extract under the workspace so the packed entry can resolve its dependencies.
const directory = await mkdtemp(join(root,".stdlib-"));
try {
    const [archive] = JSON.parse(execFileSync("npm",["pack","./packages/language","--ignore-scripts",
        "--offline","--json","--pack-destination",directory],{cwd:root,encoding:"utf8"}));
    execFileSync("tar",["-xzf",join(directory,archive.filename),"-C",directory]);
    const {linkProject} = await import(pathToFileURL(join(directory,"package/dist/index.js")));
    const linked = await linkProject({projectRoot:root,specification:"spec/language/stdlib.uv"},
        {semanticsVersion:"native-stdlib-v1"});
    assert.equal(linked.status,"linked",JSON.stringify(linked.diagnostic));
    const reached = linked.snapshot.specification.files.map(f => f.path)
        .filter(path => path.startsWith(".unvibe-stdlib/")).sort();
    const packed = archive.files.map(f => f.path).filter(path => path.startsWith("stdlib/") && path.endsWith(".uv"))
        .map(path => ".unvibe-" + path).sort();
    assert.deepEqual(reached,packed,"Every packaged stdlib source must be imported");
    const {createLeanScalarService} = await import("../packages/cli/src/scalar-route.mjs");
    const service = await createLeanScalarService({toolchainRoot:process.env.UNVIBE_LEAN_TOOLCHAIN});
    try {
        const {checked,failures} = await auditExports(linked.snapshot,inventory,cases,service);
        console.log(`${checked.length} stdlib exports checked by Lean`);
        const {checkAssessments} = await import("../tests/language/fixtures/assessment.mjs");
        await checkAssessments(linked.snapshot,service);
        for (const [original,user] of [
            ["Metrics.Function","UserMetrics"],["Session.Message","UserMessage"],
            ["Collection.FieldSet","UserFieldSet"],["Collection.Count","UserCount"],
            ["Collection.ToSet","UserToSet"],["Ast.isKind","UserIsKind"],
            ["Ast.hasAncestorInFunction","UserHasAncestor"],["Strings.Units","UserUnits"],
            ["Strings.FromUnits","UserFromUnits"],["Strings.NonEmpty","UserNonEmpty"],
        ]) {
            const symbol = {snapshot:linked.snapshot.view.model.snapshot,symbol:JSON.stringify(["StdlibFixture",user])};
            for (const {query,expected} of cases.get(JSON.stringify(original.split(".")))) {
                const {result,provenance} = await service.evaluate(linked.snapshot,{...query,symbol});
                assert.equal(provenance?.name,"Lean",user);
                assert.deepEqual(result,expected,user);
            }
        }
        if (failures.length) throw new Error(failures.join("\n"));
    } finally {
        await service.close();
    }
} finally {
    await rm(directory,{force:true,recursive:true});
}
