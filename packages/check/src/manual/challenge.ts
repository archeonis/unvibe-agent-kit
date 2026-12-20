import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { findAstTarget, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";
import type { CheckContext, CheckDefinition } from "./check.ts";
import { observed, type CheckObservation } from "../core/observation.ts";

export type ChallengeDefinition = Pick<CheckDefinition, "specification" | "entry" | "moduleSources" | "projectRoot" | "target">;
export type ChallengeOptions = Readonly<{
  alternate: Readonly<{ replaces: string; file: string }>;
  project: (context: CheckContext) => CheckObservation | Promise<CheckObservation>;
  expected: () => CheckObservation | Promise<CheckObservation>;
}>;
export type ChallengeResult = Readonly<
  { kind: "setup-error"; stage: "baseline" | "alternate" | "comparability"; cause: unknown } |
  { kind: "observation-error"; stage: "expected" | "baseline" | "alternate"; cause: unknown } |
  { kind: "compared"; entry: string; targetId: string; changed: boolean; baselineMatches: boolean;
    alternateMatches: boolean; distinguishes: boolean }
>;

/** Compare one caller-scoped projection across two independently linked configurations. */
export async function challenge(definition: ChallengeDefinition, options: ChallengeOptions): Promise<ChallengeResult> {
  const load = async (alternate?: ChallengeOptions["alternate"]) => {
    const spec = await loadSpecification({
      projectRoot: resolve(definition.projectRoot ?? process.cwd()), specification: definition.specification,
      moduleSources: definition.moduleSources, alternate,
    });
    const { entry, target } = selectDeclaration(spec, definition.target, definition.entry);
    const targetAst = findAstTarget(spec, target.id);
    if (!targetAst) throw new TypeError(`Missing AST target ${target.id}`);
    return { spec, entry, target, targetAst };
  };
  let baseline: Awaited<ReturnType<typeof load>>;
  let alternative: Awaited<ReturnType<typeof load>>;
  try { baseline = await load(); }
  catch (cause) { return { kind: "setup-error", stage: "baseline", cause }; }
  try {
    if (!options.alternate) throw new TypeError("Challenge requires an explicit alternate");
    alternative = await load(options.alternate);
  } catch (cause) { return { kind: "setup-error", stage: "alternate", cause }; }
  const hasPointContract = (target: CheckContext["targetAst"]) => target.kind === "type" && target.result?.kind === "point";
  if (baseline.entry !== alternative.entry || baseline.target.id !== alternative.target.id ||
    baseline.target.kind !== alternative.target.kind ||
    hasPointContract(baseline.targetAst) !== hasPointContract(alternative.targetAst) || baseline.targetAst.span.file !== alternative.targetAst.span.file) {
    return { kind: "setup-error", stage: "comparability", cause: new Error("Alternate changed the selected declaration identity, contract form or source") };
  }
  let expected: CheckObservation;
  let original: CheckObservation;
  let changedObservation: CheckObservation;
  try { expected = observed(await options.expected()); }
  catch (cause) { return { kind: "observation-error", stage: "expected", cause }; }
  try { original = observed(await options.project({ spec: baseline.spec, target: baseline.target, targetAst: baseline.targetAst })); }
  catch (cause) { return { kind: "observation-error", stage: "baseline", cause }; }
  try { changedObservation = observed(await options.project({ spec: alternative.spec, target: alternative.target, targetAst: alternative.targetAst })); }
  catch (cause) { return { kind: "observation-error", stage: "alternate", cause }; }
  const changed = !isDeepStrictEqual(original, changedObservation);
  const baselineMatches = isDeepStrictEqual(original, expected);
  const alternateMatches = isDeepStrictEqual(changedObservation, expected);
  return { kind: "compared", entry: baseline.entry, targetId: baseline.target.id,
    changed, baselineMatches, alternateMatches, distinguishes: baselineMatches && !alternateMatches };
}
