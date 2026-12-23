import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSpecification } from "@archeonis/unvibe-language";

const communication = "session, role and composition projections drive concrete protocol verification";
const contractChecks = {
  "static-observations": ["static","installed TypeScript observation plugin applies a new .uv-only AST rule"],
  "typescript-policy": ["static","TypeScript replaces lint rules, architecture scopes, and exact rule fixtures"],
  "pi-evidence": ["qualitative","installed TypeScript and Pi plugins expose typed diagnostics and cited qualitative evidence"],
  "behavior-contracts": ["selected-specification","bundled Behavior checks and projects a concretely typed machine",
    "a direct machine refinement derives and replays both counterexamples","a direct lts refinement derives and replays both counterexamples","behavior traces preserve initial alternatives, silent transitions and passive events",
    "finite model verifies counter evidence independently","finite model verifies simulation evidence independently"],
  "session-contracts": ["selected-specification","all bundled declarations form; recursive protocol computations agree with independent observations",communication],
  "role-contracts": ["selected-specification","migration/role-realization","migration/role-realized",communication],
  "composition-contracts": ["selected-specification","migration/composition-bound-plan","refinement/assignment-is-not-refinement",communication,
    "finite model verifies handshake evidence independently"],
  "operation-contracts": ["selected-specification","operation-coverage: every concrete outcome needs a correctly oriented witness",
    "operation refinement selects PBT and the .uv contract gates every generated call"],
  "graph-contracts": ["selected-specification","stdlib/semantic-models"],
  "refinement-contracts": ["selected-specification","stdlib/semantic-models","actual-witnesses: membership, witness coverage and all-pair admission are separate"],
  "relation-contracts": ["selected-specification","stdlib/semantic-models"],
  "collection-contracts": ["selected-specification","stdlib/semantic-models"],
  "string-contracts": ["selected-specification","stdlib/semantic-models"],
  "cli-sut": ["empirical","CLI SUT and Node examples use the same canonical application contracts"],
  "node-examples": ["empirical","CLI SUT and Node examples use the same canonical application contracts"],
};

function audit(exports, inventory, results) {
  const expected = [];
  for (const [module,entries] of Object.entries(inventory)) for (const [name,contract] of Object.entries(entries)) {
    const id = module+"."+name;
    assert.ok(["model","claim","support"].includes(contract.role),`Missing verification role for ${id}`);
    const [basis,...tests] = contractChecks[contract.check] ?? [];
    assert.ok(tests.length,`Missing check specification for ${id}`);
    assert.equal(contract.basis,basis,`Incorrect evidence class for ${id}`);
    if (contract.category !== "retired") expected.push(id);
    for (const test of tests) assert.ok(results.has(test),`No passing acceptance case for ${id}: ${test}`);
  }
  assert.deepEqual([...exports].sort(),expected.sort(),"Stdlib export coverage differs from the verification inventory");
}

export async function auditStdlibVerification(log) {
  const language = new URL("../packages/language/",import.meta.url);
  const files = (await readdir(new URL("stdlib/",language))).filter((file)=>file.endsWith(".uv")).sort();
  const spec = await loadSpecification({projectRoot:fileURLToPath(language),specification:files.map((file)=>"stdlib/"+file)});
  const inventory = JSON.parse(await readFile(new URL("reference/stdlib-verification-inventory.json",language),"utf8"));
  const moduleNames = new Map(spec.files.flatMap(({ast})=>ast.modules.map(({id,name})=>[id,name.name])));
  const exports = spec.exports.map(({moduleId,name})=>`${moduleNames.get(moduleId)}.${name}`);
  const results = new Set([...log.matchAll(/^\s*✔ (.+) \([\d.]+ms\)$/gm)].map(([,name])=>name));
  audit(exports,inventory,results);
  assert.throws(()=>audit([...exports,"Graph.Unclassified"],inventory,results),/export coverage/);
  const missing = new Set(results);
  missing.delete("stdlib/semantic-models");
  assert.throws(()=>audit(exports,inventory,missing),/No passing acceptance case/);
  const wrong = structuredClone(inventory);
  wrong.Graph.Acyclic.basis = "empirical";
  assert.throws(()=>audit(exports,wrong,results),/Incorrect evidence class/);
  console.log(`Stdlib verification gate passed: ${exports.length} exports across ${files.length} modules.`);
}
