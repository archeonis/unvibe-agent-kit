import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../packages/verification/src/", import.meta.url);
const toolUsers = new Map([
  ["fast-check", new Set(["bindings/fast-check-runtime.ts", "model.ts", "property/property.ts", "property/verifier.ts"])],
  ["archunit", new Set(["archunit.ts"])],
  ["@earendil-works/pi-coding-agent", new Set(["pi-judge.ts"])],
  ["oxlint", new Set(["bindings/oxlint.ts"])],
]);
for (const path of (await readdir(root,{recursive:true})).filter((path)=>path.endsWith(".ts"))) {
  const source = await readFile(new URL(path,root),"utf8");
  for (const [tool,allowed] of toolUsers) {
    if (source.includes(`"${tool}"`) || source.includes(`'${tool}'`)) assert.ok(allowed.has(path),`${path} refers to adapter tool ${tool}`);
  }
  assert.doesNotMatch(source,/createObligationWorkflow|deriveAnnotatedRelations|defineRefinementProject|scaffoldPropertyTest/u,path);
}
const installed=await readdir(new URL("../packages/verification/dist/",import.meta.url),{recursive:true});
assert.ok(!installed.some((path)=>/^(?:discovery|workflow)\//u.test(path)),"Retired workflow or discovery module remains in the distribution");
console.log("Verifier tools are confined to their adapter modules; no retired workflow or discovery module is emitted.");
