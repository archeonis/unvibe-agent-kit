import { resolve } from "node:path";
import { type Declaration } from "@archeonis/unvibe-language";
import { scanVerificationAnnotations, type VerificationAnnotation } from "./annotation-scanner.ts";
import { describeComparison } from "../specification/declaration-reference.ts";
import { bindNodeTest } from "../bindings/node/node-test-binding.ts";
import { createObligationWorkflow } from "../workflow/obligations.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import type { ObligationDefinition, ObligationRelation } from "../core/obligation.ts";
import { specificationLoader } from "../specification/specification-fingerprint.ts";
import { reasonedObligationsFor, type ReasonedObligationOptions } from "./reasoned-obligations.ts";

export type AnnotatedSettings = Pick<ReasonedObligationOptions, "revision" | "truthClaims"> & Readonly<{
  /** Holds proof-obligations.lock and the verification files. Defaults to the working directory. */
  projectRoot?: string;
  /** Where specifications and module sources resolve from. Defaults to projectRoot. */
  specificationRoot?: string;
  /** Specification entries, relative to specificationRoot. Default: spec/**\/*.uv */
  specification?: readonly string[];
  /** Module name to source file, relative to specificationRoot. */
  moduleSources?: Readonly<Record<string, string>>;
  /** Test files to scan, relative to projectRoot. Default: every *.test.* JavaScript or TypeScript file. */
  verification?: readonly string[];
}>;

type Evidence = { names: Set<string>; patterns: Set<string>; subject: Set<string>; observes: Set<string> };
const defaultSpecification = ["spec/**/*.uv"];
const defaultVerification = ["**/*.test.{ts,mts,cts,tsx,js,mjs,cjs,jsx}"];

/**
 * Derive reasoned obligations according to the selected language revision. A verified obligation relating
 * a declaration to code exists only where a test
 * names it with @unvibe-verifies, so code is never owed a check for model-only declarations.
 */
export async function deriveAnnotatedRelations(settings: AnnotatedSettings = {}): Promise<readonly ObligationRelation[]> {
  const root = resolve(settings.projectRoot ?? process.cwd());
  const specificationRoot = resolve(settings.specificationRoot ?? root);
  const load = specificationLoader(settings.revision);
  const patterns = settings.specification ?? (settings.revision === "v8" ? ["spec/**/*.uv8"] : defaultSpecification);
  let entries: string[];
  try { entries = expandTrackedPaths(specificationRoot, patterns); }
  catch (cause) { throw new Error(`No specification entries found for ${(patterns).join(", ")} under ${specificationRoot}`, { cause }); }
  const specification = { revision: settings.revision, projectRoot: specificationRoot, specification: entries, moduleSources: new Map(Object.entries(settings.moduleSources ?? {})) };
  const model = await load(specification);
  const entryFiles = new Set(model.entries);
  const declarations = new Map<string, { declaration: Declaration; entry: string }>();
  for (const file of model.files) {
    if (!entryFiles.has(file.path)) continue;
    for (const declaration of file.declarations) {
      if (declaration.kind !== "module") declarations.set(declaration.segments.join("."), { declaration, entry: file.path });
    }
  }
  const byModule = new Map<string, { obligations: ObligationDefinition[]; subject: Set<string> }>();
  const group = (module: string) => {
    const found = byModule.get(module) ?? { obligations: [], subject: new Set<string>() };
    byModule.set(module, found);
    return found;
  };
  for (const obligation of reasonedObligationsFor(model, { ...specification, truthClaims: settings.truthClaims })) group(String((obligation.declaration!.target as readonly string[])[0])).obligations.push(obligation);

  const evidence = new Map<string, Map<string, Evidence>>();
  const conformance = new Map<string, { module: string; definition: ObligationDefinition }>();
  const collect = (id: string, annotation: VerificationAnnotation) => {
    const files = evidence.get(id) ?? new Map<string, Evidence>();
    evidence.set(id, files);
    const found = files.get(annotation.file) ?? { names: new Set(), patterns: new Set(), subject: new Set(), observes: new Set() };
    files.set(annotation.file, found);
    if (annotation.name !== undefined) found.names.add(annotation.name);
    if (annotation.pattern !== undefined) found.patterns.add(annotation.pattern);
    for (const path of annotation.subject) found.subject.add(path);
    if (annotation.observes) found.observes.add(annotation.observes);
  };
  for (const annotation of await scanVerificationAnnotations({ projectRoot: root, files: settings.verification ?? defaultVerification })) {
    for (const target of annotation.verifies) {
      const found = declarations.get(target);
      if (!found) throw new Error(`${annotation.file}:${annotation.line}: @unvibe-verifies ${target} names no declaration in the specification entries`);
      const id = `conformance:${found.declaration.id}`;
      if (!conformance.has(id)) {
        conformance.set(id, { module: found.declaration.segments[0], definition: { id, statement: `Observed behavior corresponds to ${target}: ${describeComparison(found.declaration, model.revision)}`,
          declaration: { ...specification, specification: entries, entry: found.entry, target: found.declaration.segments as [string, string] } } });
      }
      collect(id, annotation);
    }
  }
  for (const [id, { module, definition }] of conformance) {
    const relation = group(module);
    const files = evidence.get(id)!;
    const observes = [...files.values()].flatMap(({ observes: texts }) => [...texts]);
    const bindings = [...files].sort(([a], [b]) => a < b ? -1 : 1).map(([file, found]) => {
      for (const path of found.subject) relation.subject.add(path);
      return bindNodeTest({ id: `tests:${file}`, file, ...(found.names.size ? { tests: [...found.names].sort() } : {}),
        ...(found.patterns.size ? { patterns: [...found.patterns].sort() } : {}), subject: [...found.subject].sort() });
    });
    relation.obligations.push({ ...definition, ...(observes.length ? { correspondence: { subject: [...new Set(observes)].join("; ") } } : {}), bindings });
  }
  return [...byModule].sort(([a], [b]) => a < b ? -1 : 1).map(([module, { obligations, subject }]) => ({
    id: module, relation: `Specification and verification evidence for module ${module}`, subject: [...subject].sort(), obligations }));
}

/** A workflow that needs no authored configuration: the specifications and annotations define everything. */
export async function createAutoWorkflow(settings: AnnotatedSettings = {}) {
  return createObligationWorkflow({ projectRoot: settings.projectRoot, relations: await deriveAnnotatedRelations(settings) });
}
