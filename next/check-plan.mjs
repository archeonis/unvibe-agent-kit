import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compileDeclaration, loadSpecification, mapPoint, recordPoint, setPoint } from "@archeonis/unvibe-language";

const repo = fileURLToPath(new URL("../", import.meta.url));
const planRoot = join(repo, "next/work-packages");
const specification = await loadSpecification({ projectRoot: repo, specification: "next/spec/delivery.uv" });
function formed(name) {
  const declaration = compileDeclaration(specification, JSON.stringify(["UnvibeDelivery", name]));
  assert.equal(declaration.kind, "formed", name + ": " + declaration.reason);
  return declaration;
}

function checkTruth(name, expected, ...args) {
  assert.deepEqual(formed(name).truth(args), { kind: "truth", value: expected }, name);
}

function point(name) {
  const result = formed(name).point([]);
  assert.equal(result.kind, "point", name);
  return result.value;
}

const plan = point("WorkPlan");
checkTruth("WellOrdered", true, plan);
checkTruth("DelaysSimulation", true, plan);
const tasks = new Map(plan.entries);
const withChangedTask = (id, fields) => mapPoint(plan.entries.map(([key, task]) => [
  key, key === id ? recordPoint({ ...task.fields, ...fields }) : task,
]));
checkTruth("WellOrdered", false, withChangedTask("H01", { dependencies: setPoint(["H01"]) }));
checkTruth("WellOrdered", false, withChangedTask("H02", { dependencies: setPoint(["absent"]) }));
checkTruth("DelaysSimulation", false, withChangedTask("D01", { dependencies: setPoint(["Q02"]) }));

const catalogPath = join(repo, "docs/plans/08-verification-obligation-catalog.md");
const catalog = await readFile(catalogPath, "utf8");
const families = [...catalog.matchAll(/^\| ((?:SEM|BEH|REF|EVD)-\d{2}) \|/gm)].map((match) => match[1]);
assert.deepEqual([...point("CompletionFamilies").items].sort(), families.sort());
const acceptedRows = families.map((family) => recordPoint({
  family, derivation: true, generalRoute: true, preservesClaimAndScope: true, replay: true,
}));
const ready = {
  nativeStdlib: true, combinedModels: true, publicSurfaces: true, cleanCandidate: true,
  currentScopeParity: true, desAccepted: true, rollbackExercised: true,
};
checkTruth("CutoverReady", true, setPoint(acceptedRows), recordPoint(ready));
checkTruth("CutoverReady", false, setPoint(acceptedRows.slice(1)), recordPoint(ready));
checkTruth("CutoverReady", false, setPoint(acceptedRows), recordPoint({ ...ready, desAccepted: false }));
checkTruth("CoverageReady", false, setPoint([
  recordPoint({ ...acceptedRows[0].fields, generalRoute: false }), ...acceptedRows.slice(1),
]));

const documents = new Map();
for (const folder of await readdir(planRoot, { withFileTypes: true })) {
  assert.ok(folder.isDirectory(), folder.name);
  for (const name of await readdir(join(planRoot, folder.name))) {
    assert.match(name, /^[a-z]\d{2}\.md$/);
    const id = name.slice(0, -3).toUpperCase();
    assert.ok(!documents.has(id), "Duplicate task document: " + id);
    assert.equal(folder.name.slice(3), tasks.get(id)?.fields.packageId, id + " package folder");
    documents.set(id, join(planRoot, folder.name, name));
  }
}
assert.deepEqual([...documents.keys()].sort(), [...tasks.keys()].sort());
const linkedFamilies = new Set();
const knownClaims = new Set(specification.exports.map(({ targetId }) => JSON.parse(targetId).join(".")));
for (const [id, file] of documents) {
  const content = await readFile(file, "utf8");
  assert.ok(content.startsWith("# " + id + " · "), id);
  const dependencyLine = content.match(/^\*\*Depends on\*\* (.+)$/m)?.[1];
  assert.ok(dependencyLine, id + " dependency links");
  const dependencyLinks = [...dependencyLine.matchAll(/\[([A-Z]\d{2})\]\(([^)]+)\)/g)];
  assert.deepEqual(dependencyLinks.map((m) => m[1]).sort(), [...tasks.get(id).fields.dependencies.items].sort(), id);
  for (const [, dependency, target] of dependencyLinks)
    assert.equal(resolve(dirname(file), target), documents.get(dependency), id + " dependency target");

  const modelLine = content.match(/^\*\*Model\*\* \[([^\]]+)\]/m)?.[1];
  assert.ok(modelLine, id + " model link");
  for (const claim of modelLine.split(", ")) assert.ok(knownClaims.has(claim), id + " unknown claim " + claim);
  const ids = content.match(/^\*\*Catalog\*\* (.+)$/m)?.[1];
  assert.ok(ids, id + " catalog link");
  for (const selection of ids.split(", ")) {
    const [first, last] = selection.split("–");
    assert.ok(families.includes(first) && (!last || families.includes(last)), id + " " + selection);
    const covered = last
      ? families.filter((family) => family.slice(0, 3) === first.slice(0, 3) && family >= first && family <= last)
      : [first];
    for (const family of covered) linkedFamilies.add(family);
  }
  assert.match(content, /^## Implementation$/m, id);
  assert.match(content, /^## Acceptance criteria\n\n- .+\n- .+/m, id);
  for (const link of content.matchAll(/\]\(([^)]+)\)/g))
    assert.ok((await stat(resolve(dirname(file), link[1]))).isFile(), id + " " + link[1]);
}
assert.deepEqual([...linkedFamilies].sort(), families);

function ancestry(tip) {
  const reached = new Set();
  const pending = [tip];
  while (pending.length) {
    const id = pending.pop();
    if (reached.has(id)) continue;
    reached.add(id);
    pending.push(...tasks.get(id).fields.dependencies.items);
  }
  return reached;
}

assert.equal(ancestry("D05").size, tasks.size, "Some tasks do not feed the final gate");
const core = [...tasks].filter(([, task]) => task.fields.packageId !== "des").map(([id]) => id);
assert.deepEqual([...ancestry("Q03")].sort(), core.sort(), "The DES gate must include the complete core");

if (process.argv.includes("--mermaid")) {
  console.log("flowchart LR");
  for (const [id, { fields }] of tasks)
    for (const from of fields.dependencies.items) console.log("  " + from + " --> " + id);
} else {
  console.log("Checked " + tasks.size + " delivery tasks, " + families.length + " catalog families, and the DES and cutover guards.");
}
