import assert from "node:assert/strict";
import { test } from "node:test";
import { formatObligationList, formatObligationStatus } from "@archeonis/unvibe-verification";

// Contract: spec/check/obligations.uv.
test("inventory prints paths and statements only in detail mode", () => {
  const inventory = [{ id: "protocol", relation: "Weak simulation", subject: ["concrete.uv"], reference: ["abstract.uv"],
    obligations: [
      { id: "initial", statement: "Initial states correspond", bindings: [] },
      { id: "reasoning:x", statement: "The refinement is valid", kind: "reasoned" as const, bindings: [] },
    ] }];
  assert.equal(formatObligationList(inventory), [
    "Relations: 1 | Obligations: 2 (0 bound, 1 unbound, 1 reasoned)", "protocol: Weak simulation", "  initial: unbound", "  reasoning:x: reasoned"].join("\n"));
  assert.match(formatObligationList(inventory, { details: true }), /Subject: concrete\.uv\n  Reference: abstract\.uv\n  initial: unbound\n    Initial states correspond/);
});

test("compact status separates unbound obligations, drift, recorded outcomes and reasoning", () => {
  const text = formatObligationStatus({ inventoryChanged: false, obligations: [
    { relationId: "protocol", obligationId: "initial", kind: "verified", assessment: "unknown", bindings: [] },
    { relationId: "protocol", obligationId: "step", kind: "verified", assessment: "unknown", bindings: [{
      id: "observer", reviewed: true, outcome: "passed", reviewDrift: ["reference"], evaluationDrift: ["verifier"],
    }] },
    { relationId: "protocol", obligationId: "stable", kind: "verified", assessment: "corroborated", bindings: [{
      id: "observer", reviewed: true, outcome: "passed", reviewDrift: [], evaluationDrift: [],
    }] },
    { relationId: "protocol", obligationId: "reasoning:new", kind: "reasoned", assessment: "unknown", bindings: [{
      id: "reasoning", reviewed: false, outcome: "not-run", reviewDrift: ["definition", "subject", "reference", "verifier"], evaluationDrift: [],
    }] },
    { relationId: "protocol", obligationId: "reasoning:old", kind: "reasoned", assessment: "unknown", bindings: [{
      id: "reasoning", reviewed: true, outcome: "not-run", reviewDrift: ["reference"], evaluationDrift: [],
    }] },
    { relationId: "protocol", obligationId: "reasoning:done", kind: "reasoned", assessment: "reasoned", bindings: [{
      id: "reasoning", reviewed: true, outcome: "not-run", reviewDrift: [], evaluationDrift: [],
    }] },
  ] });
  assert.equal(text, [
    "Inventory: current | Obligations: 6 (1 corroborated, 1 reasoned, 0 challenged, 4 unknown)",
    "protocol",
    "  Unbound: initial",
    "  reasoning:new: needs reasoning",
    "  reasoning:old: reasoning outdated (reference changed)",
    "  step: unknown",
    "    observer: passed (recorded); review drift: reference; evaluation drift: verifier",
    "  Reasoned: reasoning:done",
    "  Corroborated: stable",
  ].join("\n"));
});
