import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  compileDeclaration, listPoint, loadSpecification, recordPoint, setPoint, unit, variantPoint, type Point,
} from "@archeonis/unvibe-language";

const projectRoot = fileURLToPath(new URL("../../../", import.meta.url));
const spec = await loadSpecification({ projectRoot, specification: "spec/system.uv" });

function formed(module: string, name: string) {
  const declaration = compileDeclaration(spec, JSON.stringify([module, name]));
  assert.equal(declaration.kind, "formed", "reason" in declaration ? declaration.reason : undefined);
  return declaration;
}

function truth(module: string, name: string, expected: boolean, ...args: Point[]) {
  assert.deepEqual(formed(module, name).truth(args), { kind: "truth", value: expected });
}

const system = "UnvibeSystem";
const whole = variantPoint("Whole", unit);
const bounded = variantPoint("Bounded", "depth=5");
const obligation = { claim: "step-safe", model: "model@1", family: "safety", assumptions: "base" };
const request = {
  obligation: recordPoint({ ...obligation, scope: whole }),
  route: "deductive", fragment: "steps", semantics: "semantic@1", translation: "translation@1",
  artifact: "", profile: "", admittedBases: setPoint(["proof", "sample"]),
};
const requested = recordPoint(request);
const evidence = {
  forRequest: requested, basis: "proof", provider: "test-backend", providerRevision: "1",
  outcome: variantPoint("Support", unit), checkedContent: true, replayable: true,
};

test("all public system model declarations form", () => {
  for (const entry of spec.exports.filter(({ moduleId }) => moduleId.startsWith('["Unvibe'))) {
    const [module] = JSON.parse(entry.moduleId) as [string];
    formed(module, entry.name);
  }
});

test("valid architecture and a forbidden kernel dependency", () => {
  const nodes = setPoint(["language", "plugin-api", "sut-api", "kernel", "cli", "lsp", "mcp", "agents", "plugin", "tool"]);
  const edges = [
    ["cli", "kernel"], ["lsp", "kernel"], ["mcp", "kernel"], ["kernel", "language"],
    ["kernel", "plugin-api"], ["plugin", "plugin-api"], ["plugin", "tool"],
  ].map(([first, second]) => recordPoint({ first, second }));
  truth(system, "AdmitsArchitecture", true, recordPoint({ nodes, edges: setPoint(edges) }));
  truth(system, "AdmitsArchitecture", false, recordPoint({
    nodes, edges: setPoint([...edges, recordPoint({ first: "kernel", second: "tool" })]),
  }));
});

test("the verification control graph is formed and progresses structurally", () => {
  const verified = formed("UnvibeRun", "Lifecycle").verifyAnnotation([]);
  assert.equal(verified.kind, "contract");
  assert.equal(verified.satisfied, true);
  truth("UnvibeRun", "Progress", true);
});

test("plugin loading requires selection, trust, and a matching declared capability", () => {
  const plugin = {
    identity: "test-backend", apiVersion: "1", installed: true, trusted: true,
    advertised: setPoint([recordPoint({
      route: "deductive", families: setPoint(["safety"]), fragments: setPoint(["steps"]),
      bases: setPoint(["proof"]), coversWhole: true,
    })]),
  };
  const load = (expected: boolean, candidate: Point, selected: string) =>
    truth(system, "AdmitsVerificationStep", expected, "authorized", "load", "loaded", requested,
      candidate, "1", selected, false, recordPoint(evidence));
  load(true, recordPoint(plugin), plugin.identity);
  load(false, recordPoint({ ...plugin, trusted: false }), plugin.identity);
  load(false, recordPoint(plugin), "another-backend");
  load(false, recordPoint({ ...plugin, advertised: setPoint([]) }), plugin.identity);
});

test("bounded or sampled evidence does not establish a whole claim", () => {
  const boundedRequest = recordPoint({ ...request, obligation: recordPoint({ ...obligation, scope: bounded }) });
  truth("UnvibeVerification", "Accepts", true, requested, recordPoint(evidence));
  truth("UnvibeVerification", "Accepts", false, requested, recordPoint({ ...evidence, forRequest: boundedRequest }));
  truth("UnvibeVerification", "Accepts", false, requested, recordPoint({ ...evidence, basis: "sample" }));
  truth("UnvibeVerification", "Decide", true, requested, setPoint([]), "open");
  truth("UnvibeVerification", "CanReplay", false, recordPoint(evidence), requested, "test-backend", "2");
});

test("stdlib coverage must include the translated and checked export", () => {
  const exports = setPoint(["Acyclic"]);
  const module = { identity: "Graph", exports, translated: exports, checked: exports };
  const obligations = setPoint([request.obligation]);
  truth(system, "CompleteModelCoverage", true, setPoint(["Graph"]), setPoint([recordPoint(module)]),
    obligations, setPoint([requested]));
  truth(system, "CompleteModelCoverage", false, setPoint(["Graph"]),
    setPoint([recordPoint({ ...module, translated: setPoint([]) })]), obligations, setPoint([requested]));
});

test("an SUT session starts from an admitted seed and cannot claim a failed reset", () => {
  const input = { value: "baseline", scope: whole, admittedByModel: true };
  truth(system, "AdmitsConformanceStep", true, "started", "seed", "ready", requested, recordPoint(input), false);
  truth(system, "AdmitsConformanceStep", false, "started", "seed", "ready", requested,
    recordPoint({ ...input, admittedByModel: false }), false);
  truth(system, "AdmitsConformanceStep", false, "dirty", "restore", "ready", requested, recordPoint(input), false);
});

test("simulation rejects a late delivery while an earlier event is pending", () => {
  const message = recordPoint({ sender: "environment", receiver: "subject", operation: "tick" });
  const first = recordPoint({ identity: "e1", at: 1n, message, payload: "early" });
  const second = recordPoint({ identity: "e2", at: 2n, message, payload: "late" });
  const participants = setPoint([
    recordPoint({ machine: "clock", role: "environment", state: "running" }),
    recordPoint({ machine: "sut", role: "subject", state: "running" }),
  ]);
  const before = recordPoint({ now: 0n, participants, pending: setPoint([first, second]) });
  const delivery = { before, protocolAdmits: true, machineAdmits: true };
  truth(system, "AdmitsSimulationStep", true, recordPoint({
    ...delivery, chosen: first, after: recordPoint({ now: 1n, participants, pending: setPoint([second]) }),
  }));
  truth(system, "AdmitsSimulationStep", false, recordPoint({
    ...delivery, chosen: second, after: recordPoint({ now: 2n, participants, pending: setPoint([first]) }),
  }));
});

test("public surfaces agree and mutation outcomes require a passing baseline", () => {
  const report = { claim: "step-safe", scope: "whole", verdict: "open", basis: "sample", availableCounterexample: false };
  truth(system, "KeepsSharedSurface", true, recordPoint(report), recordPoint(report), recordPoint(report));
  truth(system, "KeepsSharedSurface", false, recordPoint(report),
    recordPoint({ ...report, verdict: "verified" }), recordPoint(report));
  assert.deepEqual(formed("UnvibeWorkspace", "PublicReport").member([],
    recordPoint({ ...report, provider: "test-backend" })), { kind: "membership", member: false });
  truth("UnvibeConformance", "MutationValid", false, recordPoint({
    mutant: "example", baselinePassed: false, result: variantPoint("Killed", "counterexample"),
  }));
});

test("replay includes scheduling decisions", () => {
  const key = recordPoint({
    model: "test", semantics: "1", scenario: "time", policy: "fifo", seed: 1n, choices: listPoint([]),
  });
  const event = recordPoint({
    identity: "extra", at: 0n, message: recordPoint({ sender: "environment", receiver: "subject", operation: "tick" }), payload: "extra",
  });
  truth("UnvibeSimulation", "StableReplay", false, key, key, listPoint([]), listPoint([event]));
});

test("coverage requires observed arguments and calibration retains a disjoint holdout", () => {
  const cases = setPoint([recordPoint({ arguments: "low", result: "accepted" })]);
  truth("UnvibeConformance", "CallCoverage", true, cases, setPoint(["low"]));
  truth("UnvibeConformance", "CallCoverage", false, cases, setPoint(["low", "high"]));
  truth("UnvibeConformance", "CalibrationHoldout", true, setPoint(["train"]), setPoint(["holdout"]));
  truth("UnvibeConformance", "CalibrationHoldout", false, setPoint(["train"]), setPoint(["train"]));
});
