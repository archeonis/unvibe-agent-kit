import assert from "node:assert/strict";
import { test } from "node:test";
import { assessJudgeResponse, type JudgeRequest } from "../dist/response.js";

const request: JudgeRequest = {
  claim: "Explain rejection and recovery",
  criteria: [{ id: "rejection", requirement: "Explain rejection" }, { id: "recovery", requirement: "Explain recovery" }],
  materials: [{ id: "selected.md", text: "Rejection is documented. Recovery is absent.", digest: "fixture" }],
};
const first = { id: "rejection", verdict: "met", reason: "Documented", references: [{ material: "selected.md", quote: "Rejection is documented." }] };
const second = { id: "recovery", verdict: "unmet", reason: "Absent", references: [{ material: "selected.md", quote: "Recovery is absent." }] };

test("only complete findings with citations to selected material become observations", () => {
  assert.deepEqual(assessJudgeResponse({ status: "rejected", criteria: [first, second] }, request), [first, second]);
  assert.equal(assessJudgeResponse({ status: "insufficient" }, request), undefined);
  for (const [label, criteria] of [
    ["missing criterion", [first]],
    ["duplicate criterion", [first, first]],
    ["unselected material", [{ ...first, references: [{ material: "unselected.md", quote: "Rejection is documented." }] }, second]],
    ["fabricated quote", [{ ...first, references: [{ material: "selected.md", quote: "Fabricated." }] }, second]],
    ["missing citation", [{ ...first, references: [] }, second]],
  ] as const) {
    assert.throws(() => assessJudgeResponse({ status: "rejected", criteria }, request), TypeError, label);
  }
  assert.throws(() => assessJudgeResponse({ status: "accepted", criteria: [first, second] }, request), /contradicts/);
  const accessor = { ...first, get reason() { assert.fail("A response accessor was invoked"); return ""; } };
  assert.throws(() => assessJudgeResponse({ status: "rejected", criteria: [accessor, second] }, request), TypeError);
  const hidden = Object.defineProperty([first, second], Symbol.iterator, { value: function* () {} });
  assert.throws(() => assessJudgeResponse({ status: "rejected", criteria: hidden }, request), TypeError);
});
