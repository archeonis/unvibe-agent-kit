import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const next = fileURLToPath(new URL("../../",import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/k01/",import.meta.url));
const compiler = join(next,"node_modules/typescript/bin/tsc");
const scratch = mkdtempSync(join(realpathSync(tmpdir()),"unvibe-k01-"));
const prefix = "@archeonis/unvibe-";
const npmEnv = {PATH:process.env.PATH,HOME:scratch,npm_config_userconfig:join(scratch,"user.npmrc"),
    npm_config_globalconfig:join(scratch,"global.npmrc"),npm_config_cache:join(scratch,"npm-cache")};
const npm = (cwd,...args) => execFileSync("npm",[...args,"--ignore-scripts","--no-audit","--no-fund"],{cwd,env:npmEnv,encoding:"utf8"});
const json = path=>JSON.parse(readFileSync(path,"utf8"));
const node = (cwd,...args)=>execFileSync(process.execPath,args,{cwd,env:{PATH:process.env.PATH},encoding:"utf8"});

test("strict consumers compile and observe the packed versioned contracts",t=>{
    t.after(()=>rmSync(scratch,{recursive:true,force:true}));
    const packages = new Map();
    for (const name of ["plugin-api","sut-api"]) {
        const [pack] = JSON.parse(npm(next,"pack","--offline","--json","--workspace",prefix+name,"--pack-destination",scratch));
        assert(pack.files.some(file=>file.path==="dist/index.d.ts"),name+" declaration entry");
        assert(pack.files.every(file=>!file.path.startsWith("src/")),name+" source leaked into tarball");
        packages.set(name,pack);
    }

    for (const mode of ["plugin","sut"]) {
        const consumer = join(scratch,mode);
        mkdirSync(consumer);
        const names = mode==="plugin" ? ["plugin-api"] : ["plugin-api","sut-api"];
        const dependencies = Object.fromEntries(names.map(name=>[prefix+name,"file:../"+packages.get(name).filename]));
        writeFileSync(join(consumer,"package.json"),JSON.stringify({name:"k01-"+mode,private:true,type:"module",dependencies}));
        npm(consumer,"install","--offline","--package-lock-only");
        npm(consumer,"ci","--offline");
        const lock = json(join(consumer,"package-lock.json"));
        assert.deepEqual(Object.keys(lock.packages).sort(),["",...names.map(name=>"node_modules/"+prefix+name)].sort());
        for (const name of names) {
            const path = "node_modules/"+prefix+name;
            const installed = realpathSync(join(consumer,path));
            assert.equal(installed,join(consumer,path),name+" installation must be local");
            assert.equal(lock.packages[path].version,packages.get(name).version);
            assert.equal(lock.packages[path].integrity,packages.get(name).integrity);
            assert.equal(lock.packages[path].link,undefined);
            console.log(JSON.stringify({consumer:mode,package:prefix+name,path:installed,version:lock.packages[path].version}));
        }
        const file = mode==="plugin" ? "consumer.ts" : "sut-consumer.ts";
        copyFileSync(join(fixtures,file),join(consumer,file));
        node(consumer,compiler,"--strict","--skipLibCheck","false","--module","NodeNext","--moduleResolution","NodeNext","--target","es2024",file);
        if (mode==="plugin") {
            for (const fixture of ["boundary.cases.mjs","linked-view.json"]) copyFileSync(join(fixtures,fixture),join(consumer,fixture));
            writeFileSync(join(consumer,"check.mjs"),`
                import assert from "node:assert/strict";
                import { readFileSync } from "node:fs";
                import { fileURLToPath } from "node:url";
                import * as api from "@archeonis/unvibe-plugin-api";
                import { checkBoundary } from "./boundary.cases.mjs";
                import { submit } from "./consumer.js";
                const fixture=JSON.parse(readFileSync("linked-view.json"));
                assert.equal(fileURLToPath(import.meta.resolve("@archeonis/unvibe-plugin-api")),
                    process.cwd()+"/node_modules/@archeonis/unvibe-plugin-api/dist/index.js");
                assert.throws(()=>import.meta.resolve("@archeonis/unvibe-next-kernel"),{code:"ERR_MODULE_NOT_FOUND"});
                const request=checkBoundary(api,fixture);
                assert.equal(submit(api.freezeLinkedModel(fixture.view),request).kind,"incomplete");
                console.log("Pinned linked fixture: binder resolved, stale and unknown references rejected.");
            `);
            console.log(node(consumer,"check.mjs").trim());
        }
    }
});

test("kernel and public contracts are functional and engine-independent",async()=>{
    const {default:ts}=await import("typescript");
    const {readdirSync}=await import("node:fs");
    const workspace=join(next,"packages");
    const nodeImports = new Map([
        ["plugin-backend.ts",new Set(["node:url","node:util"])],
        ["plugin-loader.ts",new Set(["node:fs/promises","node:path","node:util"])],
        ["plugin-isolation.ts",new Set(["node:child_process","node:crypto","node:fs/promises","node:os","node:path","node:url"])],
    ]);
    for (const name of ["kernel","plugin-api","sut-api"]) {
        const directory=join(workspace,name,"src");
        for (const file of readdirSync(directory,{recursive:true}).filter(path=>path.endsWith(".ts"))) {
            const source=ts.createSourceFile(file,readFileSync(join(directory,file),"utf8"),ts.ScriptTarget.ESNext,true);
            function inspect(node) {
                assert(!ts.isClassDeclaration(node)&&!ts.isClassExpression(node)&&!ts.isInterfaceDeclaration(node),
                    file+" must use functions and type aliases");
                const staticImport = ts.isImportDeclaration(node) || ts.isExportDeclaration(node);
                const dynamicImport = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;
                const target = staticImport ? node.moduleSpecifier : dynamicImport ? node.arguments[0] : undefined;
                const selectedBackend = name === "kernel" && file === "plugin-backend.ts" && dynamicImport
                    && target && ts.isIdentifier(target) && target.text === "entryUrl";
                if ((target || dynamicImport) && !selectedBackend) {
                    assert(target && ts.isStringLiteral(target), file+" imports an unresolved dependency");
                    const path=target.text;
                    assert(path.startsWith("./") || (name!=="plugin-api" && path==="@archeonis/unvibe-plugin-api")
                        || (name === "kernel" && nodeImports.get(file)?.has(path)),
                        file+" imports unapproved dependency "+path);
                }
                ts.forEachChild(node,inspect);
            }
            inspect(source);
        }
    }
    const lock=json(join(next,"package-lock.json")).packages;
    const kernelClosure=Object.keys(lock["packages/kernel"].dependencies??{});
    assert.deepEqual(kernelClosure,["@archeonis/unvibe-plugin-api"]);
    assert.deepEqual(lock["packages/plugin-api"].dependencies??{},{});
});
