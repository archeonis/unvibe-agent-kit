import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, relative, resolve } from "node:path";
import { parseSync } from "oxc-parser";

const roots=["index.js","refinement/verifier-kernel.js","refinement/binding-plan.js","refinement/verifier-state.js","refinement/semantic-verifier.js"];
const tools = ["fast-check", "archunit", "@earendil-works/pi-coding-agent", "oxlint"];

export function auditVerifierDistribution(directory, read=(file)=>readFileSync(resolve(directory,file),"utf8"), entries=roots, files) {
  const seen=new Set();
  const resolveLocal=(from,ref)=>relative(directory,resolve(directory,dirname(from),ref));
  function scan(file) {
    const source=read(file), parsed=parseSync(file,source);
    assert.equal(parsed.errors.length,0,file);
    const refs=new Set();
    // The v4/v5 wire protocol has this historical value. Only its declaration
    // is allowed. Dependency specifiers and tool discovery remain prohibited.
    const wireProtocol = file === "refinement/plugin-runtime.js"
      ? parsed.program.body.flatMap((node) => node.type === "ExportNamedDeclaration" && node.declaration?.type === "VariableDeclaration" && node.declaration.kind === "const"
        ? node.declaration.declarations : []).find((node) => node.id.type === "Identifier" && node.id.name === "fastCheckSamplingProtocol")?.init
      : undefined;
    const pending=[parsed.program];
    while (pending.length) {
      const node=pending.pop();
      if (!node || typeof node !== "object") continue;
      if (node.type === "Literal" && typeof node.value === "string") {
        const value=node.value;
        assert.ok((node === wireProtocol && value === "fast-check") || !tools.some((tool) => value === tool || value.startsWith(tool+"/")),
          `${file} refers to adapter tool ${value}`);
      }
      if (node.type === "ImportDeclaration" || node.type === "ExportNamedDeclaration" || node.type === "ExportAllDeclaration" || node.type === "ImportExpression") {
        if (typeof node.source?.value === "string") {
          const ref=node.source.value;
          refs.add(ref);
        }
      }
      if (node.type === "CallExpression" && node.callee?.type === "Identifier" && /^(?:require|adapterRequire)$/u.test(node.callee.name) && typeof node.arguments[0]?.value === "string") {
        refs.add(node.arguments[0].value);
      }
      pending.push(...Object.values(node));
    }
    assert.doesNotMatch(source,/createObligationWorkflow|deriveAnnotatedRelations|defineRefinementProject|scaffoldPropertyTest/u,file);
    return [...refs].filter((ref)=>ref.startsWith("./") || ref.startsWith("../")).map((ref)=>resolveLocal(file,ref));
  }
  const pending=[...entries];
  while (pending.length) {
    const file=pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    pending.push(...scan(file));
  }
  for (const file of files ?? readdirSync(directory,{recursive:true})) {
    assert.doesNotMatch(file,/^(?:discovery|workflow)\//u,"Retired workflow or discovery module remains in the distribution");
    if (file.endsWith(".js") && !seen.has(file)) scan(file);
  }
  return seen;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const fixture=(sources,roots,files=[])=>auditVerifierDistribution("/fixture",(file)=>sources[file],roots,files);
  assert.throws(()=>fixture({"entry.js":'import "archunit/package.json";'},["entry.js"]),/adapter tool/);
  assert.throws(()=>fixture({"entry.js":"export {};", "sampling.js":'await import(import.meta.resolve("fast-check"));'},
    ["entry.js"], ["sampling.js"]),/adapter tool fast-check/);
  assert.throws(()=>fixture({"entry.js":'export * from "./nested.js";',"nested.js":'const sdk="@earendil-works/pi-coding-agent"; import(sdk);'},["entry.js"]),/adapter tool/);
  assert.throws(()=>fixture({"entry.js":'import "./archunit.js";',"archunit.js":'import "archunit";'},["entry.js"]),/adapter tool/);
  assert.equal(fixture({"entry.js":'import "./neutral.js";',"neutral.js":"export {};"},["entry.js"]).size,2);
  const protocolFile = "refinement/plugin-runtime.js";
  assert.equal(fixture({[protocolFile]:'export const fastCheckSamplingProtocol = "fast-check";'}, [protocolFile]).size, 1);
  assert.throws(() => fixture({[protocolFile]:'export const fastCheckSamplingProtocol = "fast-check"; import("fast-check");'}, [protocolFile]), /adapter tool fast-check/);
  auditVerifierDistribution(fileURLToPath(new URL("../packages/kernel/dist/",import.meta.url)));
  console.log("Neutral emitted dependency graph and adapter tool boundaries verified.");
}
