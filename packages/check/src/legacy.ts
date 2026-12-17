import { createHash, randomUUID } from "node:crypto";
import * as nodeTest from "node:test";
import { resolve } from "node:path";
import { getCallSites, isDeepStrictEqual } from "node:util";
import { findDeclaration, loadSpecification, SpecificationError, type Declaration, type Specification } from "@archeonis/unvibe-language";

import { observed, type CheckObservation } from "./observation.ts";
import type { CheckCallback, CheckObservations, VerificationMethod, VerificationOracle } from "./check.ts";

export * from "@archeonis/unvibe-language";
export type { CheckCallback, CheckObservation, CheckObservations, VerificationMethod, VerificationOracle } from "./check.ts";

export type CheckDefinition = Readonly<{
  obligationId?: string;
  specification: string;
  target: string | readonly string[];
  method: VerificationMethod;
  scope: unknown;
  oracle: VerificationOracle;
  regressionId?: string;
  projectRoot?: string;
}>;

export type CheckContext = Readonly<{ spec: Specification; target: Declaration }>;
type Observation = CheckObservations["actual"];

type ClaimRun = {
  obligationId: string; specification: string; entry: string; target: string; projectRoot: string; method: VerificationMethod; scope: unknown;
  observation?: "linked-test";
  challenge?: { alternate: { replaces: string; file: string }; expected: CheckObservation };
};

/** Explicit compatibility entry for the v4 workflow protocol. */
export async function check(
  definition: CheckDefinition,
  predicate: CheckCallback | CheckObservations,
): Promise<void> {
  const targetName = typeof definition.target === "string" ? definition.target : JSON.stringify(definition.target);
  const projectRoot = resolve(definition.projectRoot ?? process.cwd());
  const token = process.env.UNVIBE_VERIFY_TOKEN;
  const run = token && process.env.UNVIBE_VERIFY_CLAIM ? JSON.parse(process.env.UNVIBE_VERIFY_CLAIM) as ClaimRun : undefined;
  const test = token ? nodeTest.getTestContext?.() : undefined;
  const reportMismatch = () => {
    // Guidance only. The runner attributes this to the uniquely registered test;
    // this marker never contributes comparison evidence.
    test?.diagnostic(`unvibe-binding:v4:${token}:mismatch`);
  };
  const matchingDefinition = !!run?.obligationId && run.obligationId === definition.obligationId
    && run.specification === definition.specification && run.method === definition.method
    && isDeepStrictEqual(run.scope, definition.scope) && projectRoot === run.projectRoot;
  if (run?.obligationId && !matchingDefinition) reportMismatch();
  if (definition.method === "regression" && !definition.regressionId) {
    throw new Error(`Regression check for ${targetName} requires regressionId`);
  }
  // Capture synchronous caller locations before loading either graph. Include
  // the projection source so a single call expression cannot switch callbacks.
  const invocation = matchingDefinition && run.observation === "linked-test" && test ? {
    id: randomUUID(),
    source: createHash("sha256").update(JSON.stringify([
      getCallSites().slice(1).map(({ scriptName, lineNumber, columnNumber }) => [scriptName, lineNumber, columnNumber]),
      typeof predicate === "object" && predicate.specification ? Function.prototype.toString.call(predicate.specification) : null,
    ])).digest("hex"),
  } : undefined;
  let spec = await loadSpecification({ projectRoot, specification: definition.specification });
  const matchingEntry = matchingDefinition && run?.entry === spec.entry;
  if (matchingDefinition && !matchingEntry) reportMismatch();
  let target: Declaration;
  try { target = findDeclaration(spec, definition.target); }
  catch (error) {
    if (matchingEntry && error instanceof SpecificationError) reportMismatch();
    throw error;
  }
  const selected = matchingEntry && run?.target === target.id;
  if (matchingEntry && !selected) reportMismatch();
  // In the distinguishing run, only project the selected claim from the alternate.
  if (run?.challenge && !selected) return;
  const report = (phase: string, comparison?: object) => {
    if (selected && test) {
      test.diagnostic(`unvibe:v4:${token}:${JSON.stringify({ obligationId: definition.obligationId, specification: definition.specification,
        entry: spec.entry, target: target.id, projectRoot,
        method: definition.method, scope: definition.scope, phase, invocation, ...comparison })}`);
    }
  };
  if (invocation) report("invocation");
  if (run?.challenge) {
    spec = await loadSpecification({ projectRoot, specification: definition.specification, alternate: run.challenge.alternate });
    target = findDeclaration(spec, definition.target);
  }
  const context = { spec, target };
  const fail = (phase: string, cause: unknown, compared = false) => new Error([
    `Unvibe check failed: ${targetName}`,
    `specification=${definition.specification}`,
    `method=${definition.method}`,
    `oracle=${definition.oracle}`,
    `scope=${JSON.stringify(definition.scope)}`,
    ...(selected && compared ? [`unvibe-comparison:v4:${token}:${phase}${invocation ? `:${invocation.id}` : ""}`] : []),
  ].join("; "), { cause });
  if (typeof predicate === "function") {
    if (run?.challenge) return;
    try { await predicate(context); }
    catch (error) { throw fail("callback", error); }
    return;
  }
  const observe = async (observation: Observation) => {
    try { return observed(await observation(context)); }
    catch (error) { throw fail("observation", error); }
  };
  const expected = run?.challenge ? run.challenge.expected : await observe(predicate.expected);
  const compare = (phase: "oracle" | "claim", actual: CheckObservation) => {
    const equal = isDeepStrictEqual(actual, expected);
    report(phase, { outcome: equal ? "passed" : "assertion", expected, actual });
    if (!equal) throw fail(phase, new Error(`Expected ${JSON.stringify(expected)}, observed ${JSON.stringify(actual)}`), true);
  };
  if (predicate.specification) compare("oracle", await observe(predicate.specification));
  if (!run?.challenge) compare("claim", await observe(predicate.actual));
}
