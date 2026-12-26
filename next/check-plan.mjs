import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compileDeclaration, loadSpecification, mapPoint, parseSpecification, recordPoint, setPoint, variantPoint } from "@archeonis/unvibe-language";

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
const candidate = "fixture-candidate";
function fixtureRequirement(family, construction) {
  return [
    recordPoint({ family, construction, judgment: "fixture-judgment" }),
    recordPoint({ generalRouteRequired: family !== "EVD-04", replayRequired: true }),
  ];
}
const requiredEntries = [
  ...families.map((family) => fixtureRequirement(family, "fixture-construction")),
  fixtureRequirement(families[0], "composed-construction"),
];
const acceptedRows = requiredEntries.map(([key, requirement]) => recordPoint({
  key, candidate, derivation: true,
  generalRoute: requirement.fields.generalRouteRequired
    ? variantPoint("Checked", "proof check")
    : variantPoint("Inapplicable", "mutation discrimination"),
  preservesClaimScopeAndAssumptions: true, correspondence: true, evidenceKindsChecked: true,
  replay: variantPoint("Checked", "fixture replay"), acceptanceBindingsChecked: true,
}));
const ready = {
  candidate, nativeStdlib: true, combinedModels: true, publicSurfaces: true, cleanCandidate: true,
  currentScopeParity: true, coreBindingsChecked: true, noLegacyRuntimeFallback: true, rollbackExercised: true,
};
const final = { candidate, desAccepted: true, desBindingsChecked: true };
const required = mapPoint(requiredEntries);
const rows = setPoint(acceptedRows);
checkTruth("CoverageReady", true, candidate, required, rows);
checkTruth("CoverageReady", false, candidate, required, setPoint(acceptedRows.slice(0, -1)));
const duplicateRow = recordPoint({ ...acceptedRows[0].fields, replay: variantPoint("Checked", "second receipt") });
checkTruth("CoverageReady", false, candidate, required, setPoint([...acceptedRows, duplicateRow]));
const changedRequirement = mapPoint([
  [requiredEntries[0][0], recordPoint({ generalRouteRequired: true, replayRequired: false })],
  ...requiredEntries.slice(1),
]);
checkTruth("CoverageReady", false, candidate, changedRequirement, rows);
for (const field of ["preservesClaimScopeAndAssumptions", "correspondence", "acceptanceBindingsChecked"]) {
  const lessEvidence = setPoint([recordPoint({ ...acceptedRows[0].fields, [field]: false }), ...acceptedRows.slice(1)]);
  checkTruth("CoverageReady", false, candidate, required, lessEvidence);
}
const evasion = setPoint([
  recordPoint({ ...acceptedRows[0].fields, generalRoute: variantPoint("Inapplicable", "unsupported") }), ...acceptedRows.slice(1),
]);
checkTruth("CoverageReady", false, candidate, required, evasion);
checkTruth("CoreReady", true, required, rows, recordPoint(ready));
checkTruth("CoreReady", false, required, rows, recordPoint({ ...ready, candidate: "another-candidate" }));
checkTruth("CoreReady", false, required, rows, recordPoint({ ...ready, coreBindingsChecked: false }));
checkTruth("CutoverReady", true, required, rows, recordPoint(ready), recordPoint(final));
checkTruth("CutoverReady", false, required, rows, recordPoint(ready), recordPoint({ ...final, desAccepted: false }));
checkTruth("CutoverReady", false, required, rows, recordPoint(ready), recordPoint({ ...final, candidate: "another-candidate" }));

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
const taskCriteria = new Map();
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
  const idsForTask = [];
  for (const [i, line] of criteria.entries()) {
    const [, criterion, category] = line.match(criterionPattern) ?? [];
    assert.equal(criterion, id + "-A" + (i + 1), id + " requires labelled, stable acceptance criteria");
    idsForTask.push(criterion);
    if (category === "Model and evidence") modelCriteria.add(criterion);
  }
  assert.equal(modelCriteria.size === 0, target === "Delivery evidence only", id + " .uv criterion coverage");
  requiredBindings.set(id, modelCriteria);
  taskCriteria.set(id, idsForTask);
  for (const [, target] of content.matchAll(/\]\(([^)]+)\)/g)) {
    const [path, anchor] = target.split("#", 2);
    const linkedFile = resolve(dirname(file), path);
    assert.ok((await stat(linkedFile)).isFile(), id + " " + target);
    if (anchor) {
      const linkedText = await readFile(linkedFile, "utf8");
      assert.ok(linkedText.includes(`<a name="${anchor}"></a>`), id + " missing anchor in " + target);
    }
  }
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
assert.ok(ancestry("L03").has("L05"), "The early integration slice must precede language expansion");
assert.ok(ancestry("Q03").has("Q04"), "Core acceptance must include the intent outcome study");

const models = new Map();
async function verifyBindings(id) {
  assert.ok(documents.has(id), "Specify a known task");
  const content = await readFile(documents.get(id), "utf8");
  const bindingSection = content.split("## .uv acceptance bindings\n\n")[1]?.split("\n## ")[0] ?? "";
  const bindings = [...bindingSection.matchAll(/^- ([A-Z]\d{2}-A[1-9]\d*) → `(next\/spec\/[\w/-]+\.uv)` `([\w.]+)`$/gm)];
  assert.deepEqual([...new Set(bindings.map((row) => row[1]))].sort(), [...requiredBindings.get(id)].sort(),
    id + " must bind every model criterion to an actual .uv declaration");
  for (const [, criterion, file, name] of bindings) {
    if (!models.has(file)) models.set(file, await loadSpecification({ projectRoot: repo, specification: file }));
    const targetId = JSON.stringify(name.split("."));
    const declaration = models.get(file).exports.find((item) => item.targetId === targetId);
    assert.ok(declaration, criterion + " does not bind to an exported .uv declaration: " + name);
  }
  return bindings;
}

const acceptIndex = process.argv.indexOf("--accept");
if (acceptIndex >= 0) {
  const id = process.argv[acceptIndex + 1];
  await verifyBindings(id);
  console.log("Checked declared .uv acceptance bindings for " + id + ". Verify the linked evidence separately.");
}

function inventoryKeyIds(keys, label) {
  const identities = new Set();
  for (const key of keys) {
    assert.deepEqual(Object.keys(key).sort(), ["construction", "family", "judgment"], label + " key fields");
    const fields = [key.construction, key.family, key.judgment];
    assert.ok(fields.every((field) => typeof field === "string" && field.trim()), label + " nonempty key");
    const identity = JSON.stringify(fields);
    assert.ok(!identities.has(identity), label + " duplicate key " + identity);
    identities.add(identity);
  }
  return identities;
}

const firstKey = requiredEntries[0][0].fields;
assert.throws(() => inventoryKeyIds([firstKey, firstKey], "Coverage fixture"), /duplicate key/);

const gateIndex = process.argv.indexOf("--gate");
if (gateIndex >= 0) {
  const [gate, manifestPath] = process.argv.slice(gateIndex + 1);
  assert.ok(["Q03", "D05"].includes(gate) && manifestPath, "Use --gate Q03|D05 <evidence.json>");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const bundleDir = await realpath(dirname(resolve(manifestPath)));
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const taskIds = [...ancestry(gate)].sort();
  const commitPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
  assert.equal(manifest.gate, gate);
  assert.match(manifest.candidate, commitPattern);
  assert.equal(git("rev-parse", "HEAD"), manifest.candidate, "Check out the exact candidate");
  assert.equal(git("status", "--porcelain", "--untracked-files=all"), "", "Candidate files must be clean");
  assert.deepEqual(Object.keys(manifest.tasks).sort(), taskIds, "Required task evidence set");

  async function artifact(ref) {
    assert.match(ref.sha256, /^[a-f0-9]{64}$/);
    assert.ok(!isAbsolute(ref.path), "Evidence paths are bundle-relative");
    const path = await realpath(resolve(bundleDir, ref.path));
    const localPath = relative(bundleDir, path);
    assert.ok(localPath && !localPath.startsWith("../") && !isAbsolute(localPath), "Evidence outside its bundle");
    const contents = await readFile(path);
    assert.equal(createHash("sha256").update(contents).digest("hex"), ref.sha256, "Evidence digest for " + ref.path);
    return contents;
  }

  function checkoutRevision(revision) {
    assert.match(revision, commitPattern);
    git("merge-base", "--is-ancestor", revision, manifest.candidate);
  }

  const pak = manifest.packageArchive;
  await artifact(pak);
  await artifact(manifest.inventory);
  const review = JSON.parse(await artifact(manifest.review));
  assert.equal(review.candidate, manifest.candidate, "Review must identify the same candidate");
  assert.equal(review.packageSha256, pak.sha256, "Review must identify the same packed install");
  assert.equal(review.inventorySha256, manifest.inventory.sha256, "Review must identify the same coverage inventory");
  assert.equal(review.tasksSha256, createHash("sha256").update(JSON.stringify(manifest.tasks)).digest("hex"),
    "Review must identify the same criterion and development records");
  assert.equal(review.decision, "accept");
  assert.equal(review.gate, gate, "Review must identify the same gate");
  assert.deepEqual([...review.tasks].sort(), taskIds, "Review scope");
  const completed = [];
  for (const id of taskIds) {
    const task = manifest.tasks[id];
    const bindings = await verifyBindings(id);
    assert.deepEqual(Object.keys(task.criteria).sort(), [...taskCriteria.get(id)].sort(), id + " criteria");
    assert.ok(task.owner && task.owner !== review.reviewer, id + " requires independent acceptance");
    if (bindings.length) {
      const expected = new Set(bindings.map(([, ...binding]) => JSON.stringify(binding)));
      const covered = new Set();
      assert.ok(task.increments?.length, id + " has no specification/check increments");
      for (const increment of task.increments) {
        checkoutRevision(increment.specRevision);
        checkoutRevision(increment.oracleRevision);
        assert.ok(increment.bindings.length, id + " increment has no bound criterion");
        for (const binding of increment.bindings) {
          const key = JSON.stringify(binding);
          assert.ok(expected.has(key), id + " unknown increment binding " + key);
          covered.add(key);
          const [criterion, file, name] = binding;
          const [module, declaration] = name.split(".");
          const historical = parseSpecification(git("show", increment.specRevision + ":" + file), file);
          const owner = historical.ast.modules.find((entry) => entry.name.name === module);
          assert.ok(owner && [...owner.declarations, ...(owner.refinements ?? [])].some((entry) => entry.name.name === declaration),
            criterion + " binding is absent at its declared specification revision");
        }
        assert.match(increment.oraclePath, /^(?:next\/|spec\/)[A-Za-z0-9_./-]+$/);
        git("cat-file", "-e", increment.oracleRevision + ":" + increment.oraclePath);
        if (increment.behaviorRevision) {
          checkoutRevision(increment.behaviorRevision);
          for (const pre of [increment.specRevision, increment.oracleRevision]) {
            assert.notEqual(pre, increment.behaviorRevision, id + " spec/check must precede behavior");
            git("merge-base", "--is-ancestor", pre, increment.behaviorRevision);
          }
        } else {
          assert.ok(increment.noBehaviorChangeReason?.trim(), id + " requires behavior revision or reviewed evidence-only reason");
          assert.ok(review.evidenceOnly?.includes(id), id + " missing reviewed exception");
        }
      }
      assert.deepEqual([...covered].sort(), [...expected].sort(), id + " increment binding coverage");
    }
    for (const [criterion, ref] of Object.entries(task.criteria)) {
      const observed = JSON.parse(await artifact(ref));
      assert.equal(observed.criterion, criterion);
      assert.equal(observed.candidate, manifest.candidate, criterion + " stale evidence");
      assert.equal(observed.packageSha256, pak.sha256, criterion + " package identity");
      assert.equal(observed.checkStatus, "passed", criterion);
      if (id === "Q02" || id === "D05") assert.ok(!observed.reuse, criterion + " requires fresh candidate evidence");
      for (const field of ["command", "subject", "scope", "outcome"]) assert.ok(observed[field]?.trim(), criterion + " " + field);
    }
    completed.push(recordPoint({
      id, candidate: manifest.candidate, criteria: setPoint(taskCriteria.get(id)),
      owner: task.owner, reviewer: review.reviewer, reviewRef: manifest.review.sha256,
    }));
  }
  const requiredTasks = mapPoint(taskIds.map((id) => [id, setPoint(taskCriteria.get(id))]));
  checkTruth("TasksAccepted", true, manifest.candidate, requiredTasks, setPoint(completed));

  const inventory = JSON.parse(await artifact(manifest.inventory));
  const requiredIds = inventoryKeyIds(inventory.requirements.map(({ key }) => key), "Required coverage");
  const observedIds = inventoryKeyIds(inventory.rows.map(({ key }) => key), "Observed coverage");
  assert.deepEqual(observedIds, requiredIds, "Required and observed coverage keys");
  const requirements = mapPoint(inventory.requirements.map(({ key, generalRouteRequired, replayRequired }) => {
    assert.equal(typeof generalRouteRequired, "boolean", "General-route requirement");
    assert.equal(typeof replayRequired, "boolean", "Replay requirement");
    return [recordPoint(key), recordPoint({ generalRouteRequired, replayRequired })];
  }));
  const results = [];
  for (const { record, ...row } of inventory.rows) {
    const observed = JSON.parse(await artifact(record));
    assert.deepEqual(observed.key, row.key);
    assert.equal(observed.candidate, manifest.candidate, "Stale coverage evidence");
    assert.equal(observed.packageSha256, pak.sha256);
    assert.ok(observed.correspondence?.trim(), "Missing reviewed correspondence");
    for (const field of ["generalRoute", "replay"]) assert.deepEqual(observed[field], row[field], "Unreviewed " + field);
    results.push(recordPoint({
      ...row, key: recordPoint(row.key), generalRoute: variantPoint(row.generalRoute.kind, row.generalRoute.ref),
      replay: variantPoint(row.replay.kind, row.replay.ref),
    }));
  }
  assert.equal(review.core.candidate, manifest.candidate);
  if (gate === "Q03") checkTruth("CoreReady", true, requirements, setPoint(results), recordPoint(review.core));
  else checkTruth("CutoverReady", true, requirements, setPoint(results), recordPoint(review.core), recordPoint(review.final));
  console.log("Checked candidate evidence bundle for " + gate + ": " + manifest.candidate);
}
if (process.argv.includes("--mermaid")) {
  console.log("flowchart LR");
  for (const [id, { fields }] of tasks)
    for (const from of fields.dependencies.items) console.log("  " + from + " --> " + id);
} else {
  console.log("Checked " + tasks.size + " delivery tasks, " + families.length + " catalog families, and the DES and cutover guards.");
}
