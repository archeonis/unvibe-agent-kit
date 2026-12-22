import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = join(root, "packages/agents");
const skillRoot = join(pkg, "skills");
const skills = ["unvibe","unvibe-elicitation","unvibe-specification","unvibe-syntax","unvibe-verification","unvibe-implementation","unvibe-assessment"];
const readJson = async path => JSON.parse(await readFile(path,"utf8"));
const metadata = await readJson(join(pkg,"package.json"));
const agents = await readJson(join(pkg,"agent-definitions/manifest.json"));
async function files(dir) {
  const result = [];
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name);
    if (entry.isDirectory()) result.push(...await files(path));
    else result.push(path);
  }
  return result.sort();
}
assert.deepEqual((await readdir(skillRoot)).sort(), skills.toSorted());
for (const name of skills) {
  const body = await readFile(join(skillRoot,name,"SKILL.md"),"utf8");
  assert.match(body,new RegExp("^---\\nname: "+name+"\\ndescription: "));
}
const skillFiles = await files(skillRoot);
for (const file of skillFiles.filter(x=>x.endsWith(".md"))) {
  const body = await readFile(file,"utf8");
  for (const m of body.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    if (/^(https?:|mailto:)/.test(m[1])) continue;
    const dest = resolve(dirname(file),m[1]);
    assert.ok((await stat(dest)).isFile(),"Missing reference: "+dest);
  }
  assert.ok(!body.includes("transition implementation"),"Obsolete workflow instruction: "+file);
}
for (const [skill,guide] of [["unvibe-specification","project-layout.md"],["unvibe-syntax","syntax.md"],["unvibe-verification","test-layout.md"]]) {
  const body = await readFile(join(skillRoot,skill,"SKILL.md"),"utf8");
  assert.ok(body.includes("(references/"+guide+")"),"Missing skill routing: "+guide);
  assert.ok((await stat(join(skillRoot,skill,"references",guide))).isFile());
}
for (const [name,def] of Object.entries(agents)) {
  assert.ok(skills.includes(def.skill));
  const canonical = await readFile(join(pkg,"agent-definitions",name+".md"),"utf8");
  assert.match(canonical,new RegExp("name: "+name));
  const body = canonical.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n([\s\S]*)$/)[1];
  for (const runtime of ["pi","claude"]) {
    const str = await readFile(join(pkg,"runtime",runtime,"agents",name+".md"),"utf8");
    assert.ok(str.endsWith(body),"Agent body diverges from canonical source");
    assert.ok(str.includes("description: "+JSON.stringify(def.description)));
    assert.ok(str.includes(runtime==="pi"?"skills: "+def.skill:"  - unvibe:"+def.skill));
    if (def.readonly) assert.ok(str.includes(runtime==="pi"?"tools: read, grep, find, ls":"tools: Read, Grep, Glob"));
  }
  const profile = await readFile(join(pkg,"runtime/codex/agents",name+".toml"),"utf8");
  const fields = Object.fromEntries(profile.trimEnd().split("\n").map(line => {
    const [, key, value] = line.match(/^(\w+) = (.+)$/) ?? [];
    return [key, JSON.parse(value)];
  }));
  assert.deepEqual(fields, {name,description:def.description,developer_instructions:`Use the ${def.skill} skill.\n\n${body}`});
}
assert.equal(metadata.name,"@archeonis/unvibe-agents");
assert.equal(metadata.publishConfig.registry,"https://npm.pkg.github.com");
assert.deepEqual(metadata.repository,{
  type:"git",url:"git+https://github.com/archeonis/unvibe-agent-kit.git",directory:"packages/agents",
});
assert.deepEqual(metadata.pi.skills,["./skills"]);
assert.deepEqual(metadata.pi.subagents.agents,["./runtime/pi/agents"]);
assert.ok(metadata.files.includes(".claude-plugin/plugin.json"));
assert.ok(!metadata.private);
assert.ok(!metadata.dependencies || Object.keys(metadata.dependencies).length===0);
const codex = await readJson(join(pkg,"plugin.json"));
assert.equal(codex.$schema,"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
assert.equal(codex.name,"unvibe");
assert.equal(codex.version,metadata.version);
assert.equal(codex.description,metadata.description);
const claude = await readJson(join(pkg,".claude-plugin/plugin.json"));
assert.equal(claude.name,"unvibe");
assert.equal(claude.version,metadata.version);
assert.deepEqual(claude.agents,Object.keys(agents).map(n=>"./runtime/claude/agents/"+n+".md"));
for (const file of claude.agents) assert.ok((await stat(join(pkg,file))).isFile());
const marketplace = await readJson(join(root,".claude-plugin/marketplace.json"));
assert.deepEqual(marketplace.plugins,[{name:claude.name,source:{
  source:"npm",package:metadata.name,version:metadata.version,registry:metadata.publishConfig.registry,
}}]);
const compatibility = await readJson(join(pkg,"compatibility.json"));
assert.equal(compatibility.verificationApiReferenceVersion,(await readJson(join(root,"packages/verification/package.json"))).version);
assert.deepEqual(await readFile(join(skillRoot,"unvibe-specification/references/Unvibe.g4")),
  await readFile(join(root,"packages/language/grammar/Unvibe.g4")),"Packaged grammar diverges from the parser source; run npm run build:agents");
for (const [source, target] of [["language.md", "language-reference.md"], ["semantics.md", "semantics.md"]]) {
  assert.deepEqual(await readFile(join(skillRoot,"unvibe-specification/references",target)),
    await readFile(join(root,"packages/language/reference",source)), "Packaged language reference diverges; run npm run build:agents");
}
const workspace = await readJson(join(root,"package-lock.json"));
const verification = await readJson(join(root,"packages/verification/package.json"));
const language = await readJson(join(root,"packages/language/package.json"));
const cli = await readJson(join(root,"packages/cli/package.json"));
assert.equal(verification.name,"@archeonis/unvibe-verification");
assert.equal(language.name,"@archeonis/unvibe-language");
assert.equal(verification.dependencies[language.name],language.version);
assert.equal(cli.dependencies[verification.name],verification.version);
assert.equal(cli.dependencies[language.name],language.version);
const oldName = ["@archeonis/", "unvibe", "-check"].join("");
const oldPath = ["packages", "check"].join("/");
assert.ok(!Object.hasOwn(workspace.packages, `node_modules/${oldName}`));
assert.ok(!Object.hasOwn(workspace.packages,oldPath));
assert.ok((await readdir(join(root,"packages"))).includes("verification"));
assert.ok(!(await readdir(join(root,"packages"))).includes("check"));
const historical = new Set(["REFINEMENT-IMPLEMENTATION-PLAN.md", "packages/language/tests/fixtures/refinement-migration/constructive-baseline.json"]);
const active = execFileSync("git",["ls-files","--cached","--others","--exclude-standard","-z"],{cwd:root,encoding:"utf8"}).split("\0");
for (const path of new Set(active)) {
  if (!path || historical.has(path) || !/\.(?:tsx?|[cm]?js|json|md|ya?ml|uv|g4)$/.test(path)) continue;
  const text = await readFile(join(root,path),"utf8").catch((error) => { if (error.code !== "ENOENT") throw error; });
  if (text !== undefined) assert.ok(!text.includes(oldName) && !text.includes(oldPath), `Obsolete Verification package identity in ${path}`);
}
for (const folder of ["packages/language/dist", "packages/verification/dist"]) {
  const compiled = await files(join(root,folder)).catch((error) => {if (error.code !== "ENOENT") throw error; return [];});
  for (const path of compiled) {
    const text = await readFile(path,"utf8");
    assert.ok(!text.includes(oldName) && !text.includes(oldPath), `Obsolete Verification package identity in ${path}`);
  }
}
console.log("Validated shared skills, layout references, canonical agent bodies, native profiles, npm manifest, plugin and marketplace version alignment.");
