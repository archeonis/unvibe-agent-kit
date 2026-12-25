import assert from "node:assert/strict";
import { test } from "node:test";
import { selectRefinementVerifier, type RefinementMethod } from "../../dist/refinement/select-verifier.js";

test("refinement verifier selection follows the claim and available evidence",()=>{
  const decisions = [
    [{kind:"semantic"},"semantic","selected-specification"],
    [{kind:"examples"},"examples","empirical"],
    [{kind:"traces"},"mbt","empirical"],
    [{kind:"traces",targeted:true},"pbt","empirical"],
    [{kind:"traces",completeOutcomes:true},"exhaustive","exhaustive"],
    [{kind:"operation"},"pbt","empirical"],
    [{kind:"predicate",observationBasis:"static"},"static","static"],
    [{kind:"predicate",observationBasis:"empirical"},"observed","empirical"],
    [{kind:"predicate",observationBasis:"qualitative"},"qualitative","qualitative"],
    [{kind:"predicate"},"open","empirical"],
    [{kind:"open",reason:"The model requires an evaluation carrier"},"open","empirical"],
  ] as const satisfies readonly (readonly [RefinementMethod,string,string])[];
  for (const [method,key,basis] of decisions) {
    const selection = selectRefinementVerifier(method);
    assert.deepEqual([selection.key,selection.basis],[key,basis]);
    assert.deepEqual(selectRefinementVerifier(method),selection);
    assert.ok(selection.reason.length);
  }
});
