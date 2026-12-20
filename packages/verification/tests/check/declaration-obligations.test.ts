import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import * as api from "@archeonis/unvibe-verification";

// Contract: spec/check/obligations.uv.
const spec = (extra = "", comment = "") => `${comment}module Accounts
  type Balance = Int end type
  type Open : point Balance = 0 end type
  type Deposit(n : Balance) : point Balance = n + 1 end type
  type Unrelated : point Int = 7 ${extra} end type
  type Small = Restricted(Int, n => n < 10) end type
  type Large = Int end type
  type Scaled(concrete : Large) = concrete < 10 end type
end module`;

async function project(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-declarations-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "accounts.uv"), spec());
  await writeFile(join(projectRoot, "a.ts"), "a");
  await writeFile(join(projectRoot, "b.ts"), "b");
  await writeFile(join(projectRoot, "verify.ts"), "verify");
  return projectRoot;
}

const binding = (subject?: string[]) => ({ id: "check", files: ["verify.ts"], ...(subject ? { subject } : {}), run: () => "passed" as const });

test("a binding's own subject narrows drift and unexercised implementation files are reported", async (t) => {
  const projectRoot = await project(t);
  const make = (bindings: ReturnType<typeof binding>[]) => api.createObligationWorkflow({ projectRoot, relations: [{
    id: "impl", relation: "implementation", subject: ["a.ts", "b.ts"], reference: ["accounts.uv"],
    obligations: [{ id: "one", statement: "one", bindings }, { id: "two", statement: "two", bindings: [{ ...binding(["b.ts"]), id: "other" }] }],
  }] });
  const workflow = make([binding(["a.ts"])]);
  assert.deepEqual((await workflow.status()).uncovered, []);
  await workflow.evaluate();
  await workflow.review([{ relationId: "impl", obligationId: "one", bindingId: "check" }, { relationId: "impl", obligationId: "two", bindingId: "other" }]);
  assert.equal((await workflow.status()).obligations.every(({ assessment }) => assessment === "corroborated"), true);
  await writeFile(join(projectRoot, "a.ts"), "changed");
  const drifted = (await workflow.status()).obligations;
  assert.deepEqual(drifted.find(({ obligationId }) => obligationId === "one")!.bindings[0].evaluationDrift, ["subject"]);
  assert.deepEqual(drifted.find(({ obligationId }) => obligationId === "two")!.bindings[0].evaluationDrift, []);
  await writeFile(join(projectRoot, "c.ts"), "c");
  const wider = api.createObligationWorkflow({ projectRoot, relations: [{
    id: "impl", relation: "implementation", subject: ["a.ts", "b.ts", "c.ts"], reference: ["accounts.uv"],
    obligations: [{ id: "one", statement: "one", bindings: [binding(["a.ts"])] }],
  }] });
  assert.deepEqual((await wider.status()).uncovered, [{ relationId: "impl", files: ["b.ts", "c.ts"] }]);
});

test("a declaration reference drifts with the declaration, not with the rest of its file", async (t) => {
  const projectRoot = await project(t);
  const make = () => api.createObligationWorkflow({ projectRoot, relations: [{
    id: "accounts", relation: "accounts", subject: ["a.ts"],
    obligations: [
      { id: "open", statement: "open", declaration: { projectRoot, specification: "accounts.uv", target: ["Accounts", "Open"] }, bindings: [binding()] },
      { id: "deposit", statement: "deposit", declaration: { projectRoot, specification: "accounts.uv", target: ["Accounts", "Deposit"] }, bindings: [binding()] },
    ],
  }] });
  const workflow = make();
  await workflow.evaluate();
  const drift = async () => Object.fromEntries((await make().status()).obligations.map(({ obligationId, bindings }) => [obligationId, bindings[0].evaluationDrift]));
  assert.deepEqual(await drift(), { open: [], deposit: [] });
  await writeFile(join(projectRoot, "accounts.uv"), spec("", "// a comment\n"));
  assert.deepEqual(await drift(), { open: [], deposit: [] });
  await writeFile(join(projectRoot, "accounts.uv"), spec("", "").replace("type Unrelated : point Int = 7", "type Unrelated : point Int = 8"));
  assert.deepEqual(await drift(), { open: [], deposit: [] });
  await writeFile(join(projectRoot, "accounts.uv"), spec().replace("type Balance = Int", "type Balance = Restricted(Int, n => n >= 0)"));
  assert.deepEqual(await drift(), { open: ["reference"], deposit: ["reference"] });
  await writeFile(join(projectRoot, "accounts.uv"), spec().replace("n + 1", "n + 2"));
  assert.deepEqual(await drift(), { open: [], deposit: ["reference"] });
});

test("declaration obligations derive their correspondence and reject divergent text", async (t) => {
  const projectRoot = await project(t);
  const declaration = { projectRoot, specification: "accounts.uv", target: ["Accounts", "Scaled"] as ["Accounts", "Scaled"] };
  const relation = (correspondence: { subject: string; comparison?: string }) => ({ id: "r", relation: "r", subject: ["a.ts"], obligations: [{
    id: "scaled", statement: "scaled", declaration, correspondence, bindings: [binding()] }] });
  const workflow = api.createObligationWorkflow({ projectRoot, relations: [relation({ subject: "Observed sizes" })] });
  const [inventory] = await workflow.inventory();
  const [obligation] = inventory.obligations;
  assert.deepEqual(obligation.declaration, { entry: "accounts.uv", id: '["Accounts","Scaled"]', kind: "type" });
  assert.equal(obligation.correspondence?.subject, "Observed sizes");
  assert.equal(obligation.correspondence?.reference, "Accounts.Scaled");
  assert.match(obligation.correspondence?.comparison ?? "", /descriptor Scaled = concrete < 10/);
  assert.throws(() => api.createObligationWorkflow({ projectRoot, relations: [relation({ subject: "s", comparison: "free text" })] }), /derives its reference and comparison/);
  assert.throws(() => api.createObligationWorkflow({ projectRoot, relations: [{ id: "r", relation: "r", obligations: [{ id: "x", statement: "x", correspondence: { subject: "s" } }] }] }), /declaration or a relation reference/);
  await workflow.evaluate();
  const lock = JSON.parse(await readFile(join(projectRoot, "proof-obligations.lock"), "utf8"));
  assert.equal(lock.format, "unvibe-relation-lock-v3");
  assert.match(lock.relations[0].obligations[0].correspondence.comparison, /descriptor Scaled = concrete < 10/);
  await writeFile(join(projectRoot, "proof-obligations.lock"), JSON.stringify({ format: "unvibe-relation-lock-v1", relations: [], records: {} }));
  await assert.rejects(workflow.status(), /Delete proof-obligations\.lock/);
});

test("typed terms and refinements carry reasoned obligations that a review closes and a declaration change reopens", async (t) => {
  const projectRoot = await project(t);
  const reasoned = await api.deriveReasonedObligations({ projectRoot, truthClaims: ["Accounts.Scaled"], specification: "accounts.uv" });
  assert.deepEqual(reasoned.map(({ id }) => id).sort(), [
    'reasoning:["Accounts","Deposit"]', 'reasoning:["Accounts","Open"]', 'reasoning:["Accounts","Unrelated"]', 'truth:["Accounts","Scaled"]']);
  assert.ok(reasoned.every(({ kind, bindings }) => kind === "reasoned" && bindings === undefined));
  assert.match(reasoned.find(({ id }) => id.endsWith('"Scaled"]'))!.statement, /selected declaration denotes a true truth domain/);
  assert.throws(() => api.createObligationWorkflow({ projectRoot, relations: [{ id: "r", relation: "r", obligations: [{ ...reasoned[0], bindings: [binding()] }] }] }), /Reasoned obligation/);
  assert.throws(() => api.createObligationWorkflow({ projectRoot, relations: [{ id: "r", relation: "r", obligations: [{ id: "x", statement: "x", kind: "reasoned" }] }] }), /Reasoned obligation/);
  const make = () => api.createObligationWorkflow({ projectRoot, relations: [{ id: "Accounts", relation: "Accounts", obligations: reasoned }] });
  const status = async () => Object.fromEntries((await make().status()).obligations.map(({ obligationId, assessment }) => [obligationId, assessment]));
  const id = (name: string) => `${name === "Scaled" ? "truth" : "reasoning"}:["Accounts","${name}"]`;
  assert.deepEqual(Object.values(await status()), ["unknown", "unknown", "unknown", "unknown"]);
  const evaluated = await make().evaluate();
  assert.equal(evaluated.every(({ bindings }) => bindings.length === 1 && bindings[0].id === "reasoning" && bindings[0].outcome === "not-run"), true);
  await make().review(["Deposit", "Open"].map((name) => ({ relationId: "Accounts", obligationId: id(name), bindingId: "reasoning" })));
  assert.deepEqual(await status(), { [id("Deposit")]: "reasoned", [id("Open")]: "reasoned", [id("Scaled")]: "unknown", [id("Unrelated")]: "unknown" });
  await writeFile(join(projectRoot, "accounts.uv"), spec().replace("n + 1", "n + 2"));
  assert.deepEqual(await status(), { [id("Deposit")]: "unknown", [id("Open")]: "reasoned", [id("Scaled")]: "unknown", [id("Unrelated")]: "unknown" });
  const [deposit] = (await make().status()).obligations.filter(({ obligationId }) => obligationId === id("Deposit"));
  assert.deepEqual(deposit.bindings[0].reviewDrift, ["reference"]);
  assert.match(api.formatObligationStatus(await make().status()), /reasoning:\["Accounts","Deposit"\]: reasoning outdated \(reference changed\)/);
});

test("reviewed semantic selections drift with scope, valuation and observer inputs", async (t) => {
  const { setPoint } = await import("@archeonis/unvibe-language");
  const projectRoot = await project(t);
  await writeFile(join(projectRoot, "accounts.uv"), `module Accounts type Claim(n:Int) = n in Members(Int) end type end module`);
  const make = (values: bigint[], provenance: string, n = 1n, completeness?: "incomplete") => api.createObligationWorkflow({ projectRoot, relations: [{
    id: "model", relation: "finite model", obligations: [{ id: "claim", statement: "Selected membership", kind: "semantic",
      declaration: { specification: "accounts.uv", target: ["Accounts", "Claim"] }, bindings: [{ id: "chosen", files: ["verify.ts"],
        semantic: { judgment: "truth", args: [n], scope: { carrier: setPoint(values), provenance, completeness } },
      }],
    }],
  }] });
  const original = make([1n, 2n], "explicit test profile");
  const state = async (workflow: ReturnType<typeof make>) => (await workflow.status()).obligations[0];
  assert.equal((await original.evaluate())[0].assessment, "unknown");
  await original.review([{ relationId: "model", obligationId: "claim", bindingId: "chosen" }]);
  assert.equal((await state(original)).assessment, "verified-selection");
  assert.equal((await state(make([2n, 1n], "explicit test profile"))).assessment, "verified-selection");
  for (const changed of [make([1n], "explicit test profile"), make([1n, 2n], "new provenance"), make([1n, 2n], "explicit test profile", 2n)]) {
    const result = await state(changed);
    assert.equal(result.assessment, "unknown");
    assert.deepEqual(result.bindings[0].reviewDrift, ["verifier"]);
    assert.deepEqual(result.bindings[0].evaluationDrift, ["verifier"]);
  }
  await writeFile(join(projectRoot, "verify.ts"), "changed observation setup");
  assert.deepEqual((await state(original)).bindings[0].reviewDrift, ["verifier"]);
  const incomplete = make([1n, 2n], "explicit test profile", 1n, "incomplete");
  await incomplete.review([{ relationId: "model", obligationId: "claim", bindingId: "chosen" }]);
  const result = (await incomplete.evaluate())[0];
  assert.equal(result.assessment, "unknown");
  assert.equal(result.bindings[0].outcome, "inconclusive");
});
