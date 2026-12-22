import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = join(root,"packages/agents");
const metadata = JSON.parse(await readFile(join(pkg,"package.json"),"utf8"));
const report = JSON.parse(execFileSync(process.platform==="win32"?"npm.cmd":"npm",[
  "pack","--workspace",metadata.name,"--dry-run","--json","--ignore-scripts","--offline",
],{cwd:root,encoding:"utf8",stdio:["ignore","pipe","inherit"]}))[0];
assert.equal(report.name,metadata.name);
assert.equal(report.version,metadata.version);
const included = new Set(report.files.map(x=>x.path));
async function walk(dir) {
  for (const e of await readdir(dir,{withFileTypes:true})) {
    const path = join(dir,e.name);
    if (e.isDirectory()) await walk(path);
    else assert.ok(included.has(relative(pkg,path).replaceAll("\\","/")),"Missing from npm tarball: "+path);
  }
}
await walk(join(pkg,"skills"));
await walk(join(pkg,"runtime"));
for (const path of [".claude-plugin/plugin.json","plugin.json","compatibility.json","package.json","README.md"]) {
  assert.ok(included.has(path),"Missing from npm tarball: "+path);
}
for (const path of included) {
  assert.ok(path.startsWith("skills/")||path.startsWith("runtime/")||
    [".claude-plugin/plugin.json","plugin.json","compatibility.json","package.json","README.md"].includes(path)||
    /^(LICENSE|LICENCE|COPYING|NOTICE)(\..*)?$/i.test(path),"Unexpected publication artifact: "+path);
}
console.log("Verified npm publication file list: "+included.size+" files, one shared skill tree, native agent profiles and plugin manifests.");
