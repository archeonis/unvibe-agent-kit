import assert from "node:assert/strict";
import { mkdtemp, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseIntentDecisions, readIntentDecisions, resolveIntentDecisions } from "../../src/intent/decisions.ts";

const confirmed = {
  id: "permit.revoked-on-denial",
  state: "confirmed",
  source: "workshop/permitting",
  approval: { by: "permit owner", evidence: "workshop/decision-1" },
  links: [{ entry: "permit.uv", declaration: ["Permit", "DeniedReview"] }],
};
const open = { id: "permit.review-deadline", state: "open", source: "workshop/permitting", note: "When does the review deadline expire?", links: [] };
const document = (...decisions: unknown[]) => JSON.stringify({ version: 1, decisions });

test("intent register retains author IDs and links canonical rules across source moves", async t => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-intent-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const rule = "module Permit type DeniedReview = Unit end type end module";
  await writeFile(join(root, "permit.uv"), rule);
  await writeFile(join(root, "intent.json"), document(confirmed, open));
  const register = await readIntentDecisions(root);
  assert.deepEqual(register, JSON.parse(document(confirmed, open)));
  const before = await resolveIntentDecisions(root, register);
  assert.deepEqual(before.decisions.map(row => row.decision.state), ["confirmed", "open"]);
  assert.equal(before.decisions[0].links[0].status, "resolved");
  assert.deepEqual(before.decisions[1].links, []);
  const duplicateAlias = { ...confirmed, links: [confirmed.links[0], { ...confirmed.links[0], entry: "./permit.uv" }] };
  const aliasReport = await resolveIntentDecisions(root, parseIntentDecisions(document(duplicateAlias)));
  assert.deepEqual(aliasReport.decisions[0].links.map(link => link.status), ["resolved", "invalid"]);

  await rename(join(root, "permit.uv"), join(root, "moved.uv"));
  await writeFile(join(root, "moved.uv"), rule.replace("= Unit", "= Never"));
  assert.equal((await resolveIntentDecisions(root, register)).decisions[0].links[0].status, "dangling");
  const moved = { ...confirmed, links: [{ ...confirmed.links[0], entry: "moved.uv" }] };
  const after = await resolveIntentDecisions(root, parseIntentDecisions(document(moved)));
  assert.equal(after.decisions[0].decision.id, confirmed.id);
  const from = before.decisions[0].links[0], to = after.decisions[0].links[0];
  assert.ok(from.status === "resolved" && to.status === "resolved");
  assert.equal(to.declarationId, from.declarationId);
  assert.notEqual(to.modelDigest, from.modelDigest);

  await writeFile(join(root, "moved.uv"), rule.replace("DeniedReview", "ReviewDenied"));
  const staleLink = await resolveIntentDecisions(root, parseIntentDecisions(document(moved)));
  assert.equal(staleLink.decisions[0].links[0].status, "dangling");
  const relinked = { ...moved, links: [{ ...moved.links[0], declaration: ["Permit", "ReviewDenied"] }] };
  const updated = await resolveIntentDecisions(root, parseIntentDecisions(document(relinked)));
  const target = updated.decisions[0].links[0];
  assert.ok(target.status === "resolved");
  assert.notEqual(target.declarationId, from.declarationId);
});

test("intent register rejects duplicate IDs, ambiguous JSON and unsupported states", () => {
  assert.throws(() => parseIntentDecisions(document(confirmed, confirmed)), /Duplicate intent decision ID: permit\.revoked-on-denial/u);
  assert.throws(() => parseIntentDecisions(document({ ...confirmed, links: [...confirmed.links, ...confirmed.links] })), /Duplicate canonical/u);
  assert.throws(() => parseIntentDecisions('{"version":1,"version":1,"decisions":[]}'), /duplicate object keys/u);
  assert.throws(() => parseIntentDecisions(document({ ...confirmed, approval: undefined })), /invalid approval/u);
  assert.throws(() => parseIntentDecisions(document({ ...open, approval: confirmed.approval })), /Invalid state, note or approval/u);
  assert.throws(() => parseIntentDecisions(document({ ...open, note: undefined })), /Invalid state, note or approval/u);
  assert.throws(() => parseIntentDecisions(document({ ...open, requirement: "duplicate normative text" })), /Invalid intent decision/u);
  assert.throws(() => parseIntentDecisions('{"version":2,"decisions":[]}'), /version 1/u);
  const states = parseIntentDecisions(document(
    { ...open, state: "assumption" }, { ...open, id: "permit.review-transport", state: "delegated" },
  ));
  assert.deepEqual(states.decisions.map(decision => decision.state), ["assumption", "delegated"]);
});

test("intent targets distinguish dangling, invalid and escaping sources", async t => {
  const workspace = await mkdtemp(join(tmpdir(), "unvibe-intent-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const root = await mkdtemp(join(workspace, "project-"));
  await writeFile(join(workspace, "outside.uv"), "module Permit type DeniedReview = Unit end type end module");
  await symlink(join(workspace, "outside.uv"), join(root, "alias.uv"));
  await writeFile(join(root, "broken.uv"), "module");
  const links = ["missing.uv", "broken.uv", "alias.uv", "../outside.uv"].map(entry => ({
    ...confirmed.links[0], entry,
  }));
  const result = await resolveIntentDecisions(root, parseIntentDecisions(document({ ...confirmed, links })));
  assert.deepEqual(result.decisions[0].links.map(link => link.status), ["dangling", "invalid", "invalid", "invalid"]);
});

test("intent links resolve exported declarations only within the entry's visibility", async t => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-intent-visible-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "rules.uv"), "module Permit provides DeniedReview end provides type DeniedReview = Unit end type end module");
  await writeFile(join(root, "visible.uv"), 'import "rules.uv" module Visible requires Permit.DeniedReview end requires type UseRule = Permit.DeniedReview end type end module');
  await writeFile(join(root, "unrelated.uv"), 'import "rules.uv" module Unrelated type Local = Unit end type end module');
  const links = ["visible.uv", "unrelated.uv"].map(entry => ({ ...confirmed.links[0], entry }));
  const result = await resolveIntentDecisions(root, parseIntentDecisions(document({ ...confirmed, links })));
  assert.deepEqual(result.decisions[0].links.map(link => link.status), ["resolved", "dangling"]);
});
