import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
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
  acceptanceBindingsChecked: true,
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
checkTruth("CoverageReady", false, setPoint([
  recordPoint({ ...acceptedRows[0].fields, acceptanceBindingsChecked: false }), ...acceptedRows.slice(1),
]));

const documents = new Map();
for (const folder of await readdir(planRoot, { withFileTypes: true })) {
  assert.ok(folder.isDirectory(), folder.name);
  const packageRoot = join(planRoot, folder.name);
  const names = await readdir(packageRoot);
  const overview = await readFile(join(packageRoot, "README.md"), "utf8");
  for (const section of ["Why this package exists", "Inputs and ownership", "Handoff and completion", "Tasks"]) {
    assert.ok(overview.includes("\n## " + section + "\n"), folder.name + " missing " + section);
  }
  const taskNames = names.filter((name) => name !== "README.md");
  const taskLinks = [...overview.matchAll(/\]\(([a-z]\d{2}\.md)\)/g)].map((match) => match[1]);
  assert.deepEqual(taskLinks.sort(), taskNames.sort(), folder.name + " overview task links");
  for (const link of overview.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    assert.ok((await stat(resolve(packageRoot, link[1]))).isFile(), folder.name + " " + link[1]);
  }
  for (const name of taskNames) {
    assert.match(name, /^[a-z]\d{2}\.md$/);
    const id = name.slice(0, -3).toUpperCase();
    assert.ok(!documents.has(id), "Duplicate task document: " + id);
    assert.equal(folder.name.slice(3), tasks.get(id)?.fields.packageId, id + " package folder");
    documents.set(id, join(packageRoot, name));
  }
}
assert.deepEqual([...documents.keys()].sort(), [...tasks.keys()].sort());
const linkedFamilies = new Set();
const requiredBindings = new Map();
const criterionPattern = /^- \*\*([A-Z]\d{2}-A[1-9]\d*) · (Model and evidence|Evidence)\*\* .+$/;
for (const [id, file] of documents) {
  const content = await readFile(file, "utf8");
  assert.ok(content.startsWith("# " + id + " · "), id);
  assert.ok(content.includes("**Package context** [Work-package overview](README.md)"), id + " package context");
  const dependencyLine = content.match(/^\*\*Depends on\*\* (.+)$/m)?.[1];
  assert.ok(dependencyLine, id + " dependency links");
  const dependencyLinks = [...dependencyLine.matchAll(/\[([A-Z]\d{2})\]\(([^)]+)\)/g)];
  assert.deepEqual(dependencyLinks.map((m) => m[1]).sort(), [...tasks.get(id).fields.dependencies.items].sort(), id);
  for (const [, dependency, target] of dependencyLinks)
    assert.equal(resolve(dirname(file), target), documents.get(dependency), id + " dependency target");

  const target = content.match(/^\*\*Spec target\*\* (.+)$/m)?.[1];
  assert.match(target ?? "", /^(?:`next\/spec\/(?:[a-z][a-z-]+\/)*[a-z][a-z-]+\.uv`|Delivery evidence only)$/);
  const designLine = content.match(/^\*\*Design\*\* (.+)$/m)?.[1];
  assert.match(designLine ?? "", /\]\(\.\.\/\.\.\/architecture\/(?:README|kernel-model)\.md\)/, id + " has no architecture reference");
  assert.match(content, /^## Specification slice\n\n\S/m, id);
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
  const criteria = content.split("## Acceptance criteria\n\n")[1]?.split("\n## ")[0].trim().split("\n");
  assert.ok(criteria?.length >= 2, id + " acceptance criteria");
  const modelCriteria = new Set();
  for (const [i, line] of criteria.entries()) {
    const [, criterion, category] = line.match(criterionPattern) ?? [];
    assert.equal(criterion, id + "-A" + (i + 1), id + " requires labelled, stable acceptance criteria");
    if (category === "Model and evidence") modelCriteria.add(criterion);
  }
  assert.equal(modelCriteria.size === 0, target === "Delivery evidence only", id + " .uv criterion coverage");
  requiredBindings.set(id, modelCriteria);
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

const acceptIndex = process.argv.indexOf("--accept");
if (acceptIndex >= 0) {
  const id = process.argv[acceptIndex + 1];
  assert.ok(documents.has(id), "Specify a known task after --accept");
  const content = await readFile(documents.get(id), "utf8");
  const bindingSection = content.split("## .uv acceptance bindings\n\n")[1]?.split("\n## ")[0] ?? "";
  const bindings = [...bindingSection.matchAll(/^- ([A-Z]\d{2}-A[1-9]\d*) → `(next\/spec\/[\w/-]+\.uv)` `([\w.]+)`$/gm)];
  assert.deepEqual([...new Set(bindings.map((row) => row[1]))].sort(), [...requiredBindings.get(id)].sort(),
    id + " must bind every model criterion to an actual .uv declaration");
  for (const [ , criterion, file, name] of bindings) {
    const model = await loadSpecification({ projectRoot: repo, specification: file });
    const targetId = JSON.stringify(name.split("."));
    const declaration = model.exports.find((item) => item.targetId === targetId);
    assert.ok(declaration, criterion + " does not bind to an exported .uv declaration: " + name);
  }
  console.log("Checked declared .uv acceptance bindings for " + id + ". Verify the linked evidence separately.");
}
if (process.argv.includes("--mermaid")) {
  console.log("flowchart LR");
  for (const [id, { fields }] of tasks)
    for (const from of fields.dependencies.items) console.log("  " + from + " --> " + id);
} else {
  console.log("Checked " + tasks.size + " delivery tasks, " + families.length + " catalog families, and the DES and cutover guards.");
}
