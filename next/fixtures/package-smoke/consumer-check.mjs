import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const consumer=realpathSync(process.cwd());
const read=name=>JSON.parse(readFileSync(join(consumer,name),"utf8"));
const lock=read("package-lock.json").packages;
const expected=read("expected.json");
const observations=[];
for (const [name,identity] of Object.entries(expected)) {
    const path="node_modules/"+name;
    const directory=join(consumer,path);
    const entry=lock[path];
    assert.equal(entry.link,undefined,name+" workspace link");
    assert.equal(entry.version,identity.version,name+" locked version");
    assert.equal(entry.integrity,identity.integrity,name+" locked integrity");
    const resolved=realpathSync(fileURLToPath(import.meta.resolve(name+"/dist/smoke.mjs")));
    assert.equal(resolved,join(directory,"dist/smoke.mjs"),name+" must resolve in the clean candidate consumer");
    const installed=read(path+"/package.json");
    assert.equal(installed.name,name);
    assert.equal(installed.version,identity.version);
    observations.push({name,version:installed.version,integrity:entry.integrity,resolved});
}

const {contracts}=await import("@archeonis/unvibe-cli/dist/smoke.mjs");
assert.deepEqual(contracts,["h03-plugin-contract","h03-sut-contract"]);
console.log(JSON.stringify(observations));
