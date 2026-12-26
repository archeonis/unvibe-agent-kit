import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const next = fileURLToPath(new URL("../", import.meta.url));
const root = resolve(next, "..");
const output = resolve(process.argv[2] ?? "");
const outsideCheckout = path => {
    const from = relative(root,path);
    return from === ".." || from.startsWith("../") || isAbsolute(from);
};
assert(process.argv.length === 3 && outsideCheckout(output) && outsideCheckout(realpathSync(resolve(output,".."))),
    "Provide a new output directory outside the checkout");
const git = (...args) => execFileSync("git", args, {cwd:root, encoding:"utf8"}).trim();
const read = path => JSON.parse(readFileSync(path, "utf8"));
const hash = (path, algorithm="sha256") => createHash(algorithm).update(readFileSync(path));
const prefix = "@archeonis/unvibe-";
const scratch = mkdtempSync(join(realpathSync(tmpdir()), "unvibe-candidate-"));
const npmEnv = {PATH:process.env.PATH, HOME:scratch, npm_config_userconfig:join(scratch,"empty.npmrc"),
    npm_config_globalconfig:join(scratch,"empty-global.npmrc"), npm_config_cache:join(scratch,"cache")};
const npm = (cwd,...args) => execFileSync("npm", [...args,"--ignore-scripts","--no-audit","--no-fund"], {
    cwd,env:npmEnv,encoding:"utf8",stdio:["ignore","pipe","inherit"],
});

try {
    assert.equal(git("status","--porcelain","--untracked-files=all"),"","Use a clean candidate checkout");
    mkdirSync(output);
    const lockDir=join(scratch,"lock");
    const consumer=join(scratch,"consumer");
    mkdirSync(lockDir);
    mkdirSync(consumer);
    const packages=["plugin-api","sut-api","cli"];
    const dependencies={};
    const expected={};
    const packageFiles=[];
    const nextLock=read(join(next,"package-lock.json"));
    for (const name of packages) {
        const staged=join(scratch,name);
        mkdirSync(join(staged,"dist"),{recursive:true});
        const source=join(next,"packages",name,"package.json");
        const manifest=read(source);
        assert.equal(manifest.name,prefix+name);
        assert.equal(manifest.version,nextLock.packages["packages/"+name].version);
        // The fixture uses a private test subpath even when the real package seals its public exports.
        const fixtureManifest=manifest.exports ? {...manifest,exports:{...manifest.exports,"./dist/smoke.mjs":"./dist/smoke.mjs"}} : manifest;
        writeFileSync(join(staged,"package.json"),JSON.stringify(fixtureManifest));
        copyFileSync(join(next,"fixtures/package-smoke",name+".mjs"),join(staged,"dist/smoke.mjs"));
        const [packed]=JSON.parse(npm(staged,"pack","--offline","--json","--pack-destination",scratch));
        assert.equal(packed.name,manifest.name);
        assert.equal(packed.version,manifest.version);
        assert.deepEqual(packed.files.map(file=>file.path).sort(),["dist/smoke.mjs","package.json"]);
        const archive=join(scratch,packed.filename);
        const integrity="sha512-"+hash(archive,"sha512").digest("base64");
        assert.equal(integrity,packed.integrity);
        dependencies[manifest.name]="file:../"+packed.filename;
        expected[manifest.name]={version:manifest.version,integrity};
        packageFiles.push(packed.filename);
    }
    const manifest={name:"unvibe-candidate-smoke-consumer",private:true,dependencies};
    writeFileSync(join(lockDir,"package.json"),JSON.stringify(manifest,null,2)+"\n");
    npm(lockDir,"install","--offline","--package-lock-only");
    for (const path of ["package.json","package-lock.json"]) copyFileSync(join(lockDir,path),join(consumer,path));
    const lock=read(join(consumer,"package-lock.json"));
    assert.deepEqual(Object.keys(lock.packages).sort(),["",...Object.keys(dependencies).map(name=>"node_modules/"+name)].sort());
    npm(consumer,"ci","--offline");
    const check=new URL("../fixtures/package-smoke/consumer-check.mjs",import.meta.url);
    copyFileSync(check,join(consumer,"check.mjs"));
    writeFileSync(join(consumer,"expected.json"),JSON.stringify(expected));
    const observations=JSON.parse(execFileSync(process.execPath,["check.mjs"],{
        cwd:consumer,env:{PATH:process.env.PATH},encoding:"utf8",
    }));
    const fallback=join(scratch,"fallback-consumer");
    mkdirSync(fallback);
    for (const file of ["check.mjs","expected.json","package-lock.json"]) copyFileSync(join(consumer,file),join(fallback,file));
    symlinkSync(join(consumer,"node_modules"),join(scratch,"node_modules"),"dir");
    const rejected=spawnSync(process.execPath,["check.mjs"],{cwd:fallback,env:{PATH:process.env.PATH},encoding:"utf8"});
    assert.ifError(rejected.error);
    assert.equal(rejected.status,1,rejected.stdout+rejected.stderr);
    assert.match(rejected.stderr,/must resolve in the clean candidate consumer/);
    assert.equal(git("status","--porcelain","--untracked-files=all"),"","Smoke check must not modify the checkout");

    const archive=join(output,"candidate-smoke.tar");
    execFileSync("tar",["--sort=name","--mtime=@0","--owner=0","--group=0","--numeric-owner","-cf",archive,"-C",scratch,...packageFiles.sort()]);
    const packageSha256=hash(archive).digest("hex");
    copyFileSync(join(consumer,"package-lock.json"),join(output,"candidate-lock.json"));
    const receipt={candidate:git("rev-parse","HEAD"),runner:"candidate-smoke",packageSha256,
        candidateLockSha256:hash(join(consumer,"package-lock.json")).digest("hex"),
        baselineLockSha256:hash(join(next,"baseline/registry-consumer/package-lock.json")).digest("hex"),
        checks:[{criterion:"H03-A2", checkStatus:"passed",command:"node next/scripts/candidate-smoke.mjs",
            subject:"three clean installed smoke packages",scope:"packaging fixture",outcome:"isolated imports passed and parent workspace fallback was rejected"}],
        observations};
    assert.notEqual(receipt.candidateLockSha256,receipt.baselineLockSha256);
    writeFileSync(join(output,"smoke-receipt.json"),JSON.stringify(receipt,null,2)+"\n");
    console.log("Candidate smoke archive SHA-256 "+packageSha256);
} finally {
    rmSync(scratch,{recursive:true,force:true});
}
