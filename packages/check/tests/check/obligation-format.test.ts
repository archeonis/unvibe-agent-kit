import assert from "node:assert/strict";
import { test } from "node:test";
import { formatObligationList, formatObligationStatus } from "@archeonis/unvibe-check";

test("inventory prints paths and statements only in detail mode", () => {
  const inventory = [{ id: "protocol", relation: "Weak simulation", subject: ["concrete.uv"], reference: ["abstract.uv"],
    obligations: [{ id: "initial", statement: "Initial states correspond", bindings: [] }] }];
  assert.equal(formatObligationList(inventory), "Relations: 1 | Obligations: 1 (0 bound, 1 unbound)\nprotocol: Weak simulation\n  initial: unbound");
  assert.match(formatObligationList(inventory, { details: true }), /Subject: concrete\.uv\n  Reference: abstract\.uv\n  initial: unbound\n    Initial states correspond/);
});

test("compact status separates unbound obligations, drift and recorded outcomes", () => {
  const text = formatObligationStatus({ inventoryChanged: false, obligations: [
    { relationId: "protocol", obligationId: "initial", assessment: "unknown", bindings: [] },
    { relationId: "protocol", obligationId: "step", assessment: "unknown", bindings: [{
      id: "observer", reviewed: true, outcome: "passed", reviewDrift: ["reference"], evaluationDrift: ["verifier"],
    }] },
    { relationId: "protocol", obligationId: "stable", assessment: "corroborated", bindings: [{
      id: "observer", reviewed: true, outcome: "passed", reviewDrift: [], evaluationDrift: [],
    }] },
  ] });
  assert.equal(text, [
    "Inventory: current | Obligations: 3 (1 corroborated, 0 challenged, 2 unknown)",
    "protocol",
    "  Unbound: initial",
    "  step: unknown",
    "    observer: passed (recorded); review drift: reference; evaluation drift: verifier",
    "  Corroborated: stable",
  ].join("\n"));
});
