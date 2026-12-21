import { createHash } from "node:crypto";
import { atStart, SpecificationError, type Span, type Specification } from "../core/model.ts";
import type { SemanticDiagnostic } from "../core/diagnostics.ts";
import { CollectionPoint, MapPoint, RecordPoint, VariantPoint, semanticIdentityVersion, type Point, QuotedPoint } from "../core/values.ts";
import { loadSpecification, loadSpecificationFromSources, SourceUnavailableError, type LoadOptions, type SourceResolver, type SourceSnapshot } from "../frontend/load.ts";
import { selectDeclaration } from "../frontend/resolve.ts";
import { validateFormation } from "./formation.ts";
import { compileDeclaration, withPrerequisiteSpecification, type EvaluationOptions, type EvaluationScope, type FormedDeclaration } from "./scalar.ts";
import { semanticEvaluatorRevision } from "./verify.ts";

export const languageRevision = "8-candidate-0.3";
export type ModelObligation = Readonly<{
  id: string;
  declarationId: string;
  kind: "admission" | "inclusion" | "point";
  /** Other obligations potentially needed by a selected valuation. Not a proof. */
  dependencies: readonly string[];
}>;
export type ResolvedModel = Readonly<{
  semanticRevision: typeof languageRevision;
  digest: string;
  specification: Specification;
  sources: readonly Readonly<{ id: string; text: string; digest: string }>[];
  obligations: readonly ModelObligation[];
}>;
export type ModelLoadRequest = LoadOptions | Readonly<{ roots: readonly SourceSnapshot[]; resolver: SourceResolver }>;
export type ModelLoadResult =
  | Readonly<{ status: "loaded"; model: ResolvedModel; obligations: readonly ModelObligation[] }>
  | Readonly<{ status: "invalid" | "incomplete" | "execution-fault"; diagnostics: readonly SemanticDiagnostic[] }>;
export type DescriptorRef = Readonly<{
  model: string;
  symbol: Readonly<{ module: string; name: string }>;
  arguments: readonly Point[];
  entry?: string;
}>;
export type DescriptorHandle = Readonly<{
  model: string;
  declarationId: string;
  args: readonly Point[];
  descriptorIsPoint: boolean;
  descriptorSorts: FormedDeclaration["descriptorSorts"];
  /** Inspect conditional facts. Possible points and record layouts are upper bounds; memberPath requests guaranteed set members. */
  descriptorFacts(view?: "point" | "quote", path?: readonly string[], memberPath?: readonly string[]): ReturnType<FormedDeclaration["descriptorFacts"]>;
  admits(): ReturnType<FormedDeclaration["admits"]>;
  point(): ReturnType<FormedDeclaration["point"]>;
  defines(coverage?: "scoped"): ReturnType<FormedDeclaration["defines"]>;
  quote(): ReturnType<FormedDeclaration["quote"]>;
  member(point: Point, coverage?: "scoped"): ReturnType<FormedDeclaration["member"]>;
}>;

type PortableQuote = Readonly<DescriptorRef & { via: "quote" | "point" }>;
const quoteReferences = new WeakMap<QuotedPoint, PortableQuote>();
export const portableQuoteReference = (quote: QuotedPoint): PortableQuote | undefined => quoteReferences.get(quote);

function containsQuote(values: readonly Point[], quote: QuotedPoint): boolean {
  const pending = [...values], visited = new WeakSet<object>();
  while (pending.length) {
    const value = pending.pop()!;
    if (value === quote) return true;
    if (value === null || typeof value !== "object" || visited.has(value)) continue;
    visited.add(value);
    if (value instanceof CollectionPoint) for (const child of value.items) pending.push(child);
    else if (value instanceof RecordPoint) for (const child of Object.values(value.fields)) pending.push(child);
    else if (value instanceof MapPoint) for (const [key, child] of value.entries) pending.push(key, child);
    else if (value instanceof VariantPoint) pending.push(value.payload);
    else if (value instanceof QuotedPoint) for (const argument of quoteReferences.get(value)?.arguments ?? []) pending.push(argument);
  }
  return false;
}

const loaded = new WeakSet<ResolvedModel>();
function freeze<T extends object>(root: T): Readonly<T> {
  const pending: object[] = [root];
  const seen = new WeakSet<object>();
  while (pending.length) {
    const node = pending.pop()!;
    if (seen.has(node)) continue;
    seen.add(node);
    Object.freeze(node);
    for (const value of Object.values(node)) if (value && typeof value === "object") pending.push(value);
  }
  return root;
}
function obligationsFor(spec: Specification): ModelObligation[] {
  const checks: ModelObligation[] = [];
  const annotations = new Map(spec.files.flatMap(({ ast }) => ast.modules.flatMap(({ declarations }) => declarations
    .flatMap((node) => node.result ? [[node.id, JSON.stringify([node.id, node.result.kind])] as const] : []))));
  const references = new Map<string, Specification["references"][number][]>();
  for (const reference of spec.references) {
    const list = references.get(reference.span.file) ?? [];
    list.push(reference);
    references.set(reference.span.file, list);
  }
  const targetsIn = (span: Span) => (references.get(span.file) ?? []).filter(({span: used}) =>
    used.start.offset >= span.start.offset && used.end.offset <= span.end.offset).map(({targetId}) => targetId);
  const calls = new Map<string, readonly string[]>();
  for (const { ast } of spec.files) for (const { declarations } of ast.modules) for (const {id, span} of declarations) {
    calls.set(id, targetsIn(span));
  }
  function reachableAnnotations(id: string, seeds: readonly string[]): string[] {
    const visited = new Set([id]);
    const pending = [...seeds];
    const dependencies: string[] = [];
    while (pending.length) {
      const target = pending.pop()!;
      if (visited.has(target)) continue;
      visited.add(target);
      const obligation = annotations.get(target);
      if (obligation !== undefined) dependencies.push(obligation);
      for (const next of calls.get(target) ?? []) pending.push(next);
    }
    return dependencies.sort();
  }
  for (const { ast } of spec.files) for (const { declarations } of ast.modules) for (const declaration of declarations) {
    const admission = declaration.parameters.map((_, index) => JSON.stringify([declaration.id, "admission", index]));
    admission.forEach((id, index) => checks.push({ id, declarationId: declaration.id, kind: "admission",
      dependencies: [...admission.slice(0, index), ...reachableAnnotations(declaration.id, targetsIn(declaration.parameters[index].domain.span))] }));
    if (declaration.result) {
      checks.push({ id: annotations.get(declaration.id)!, declarationId: declaration.id, kind: declaration.result.kind,
        dependencies: [...admission, ...reachableAnnotations(declaration.id, calls.get(declaration.id) ?? [])] });
    }
  }
  return checks.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Form an immutable source snapshot. Contract obligations remain unproved. */
export async function loadModel(request: ModelLoadRequest): Promise<ModelLoadResult> {
  let specification: Specification;
  try { specification = "resolver" in request ? await loadSpecificationFromSources(request.roots, request.resolver) : await loadSpecification(request); }
  catch (error) {
    if (error instanceof SpecificationError) return { status: error instanceof SourceUnavailableError ? "incomplete" : "invalid",
      diagnostics: [{ kind: error instanceof SourceUnavailableError ? "incomplete" : "invalid-model", reason: error.message, span: error.span }] };
    return { status: "execution-fault", diagnostics: [{ kind: "execution-fault", reason: "Source resolver failed", span: atStart("<resolver>") }] };
  }
  const { diagnostics } = validateFormation(specification);
  if (diagnostics.length) return { status: diagnostics.some(({ diagnostic }) => diagnostic.kind === "execution-fault") ? "execution-fault"
    : diagnostics.some(({ diagnostic }) => diagnostic.kind === "invalid-model") ? "invalid" : "incomplete",
    diagnostics: diagnostics.map(({ diagnostic }) => diagnostic) };
  const files = [...specification.files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const sources = files.map(({ path, sourceText, sourceDigest }) => ({ id: path, text: sourceText!, digest: sourceDigest! }));
  const hash = createHash("sha256").update(JSON.stringify([languageRevision, semanticIdentityVersion, semanticEvaluatorRevision,
    specification.entries, files.map(({ path, sourceDigest, imports }) => [path, sourceDigest, imports.map(({ file }) => file)])])).digest("hex");
  const obligations = obligationsFor(specification);
  const model = freeze<ResolvedModel>({ semanticRevision: languageRevision, digest: `unvibe-model-v1:${hash}`, specification, sources, obligations });
  loaded.add(model);
  return { status: "loaded", model, obligations: model.obligations };
}

/** Resolve a descriptor under the designated immutable model, without choosing one of its members. */
export function resolveModelDescriptor(model: ResolvedModel, reference: DescriptorRef, scope?: EvaluationScope, options?: EvaluationOptions): DescriptorHandle {
  if (!loaded.has(model) || reference.model !== model.digest) throw new TypeError("Descriptor reference does not match the loaded model digest");
  const { target } = selectDeclaration(model.specification, [reference.symbol.module, reference.symbol.name], reference.entry);
  // Preserve the caller's evidence collector while binding every judgment to
  // the immutable specification that owns this descriptor reference.
  const evaluate = <T>(run: () => T): T => withPrerequisiteSpecification(model.specification, run);
  const formed = evaluate(() => compileDeclaration(model.specification, target.id, undefined, scope && Object.freeze({ ...scope }), options));
  if (formed.kind !== "formed") throw new SpecificationError(formed.reason, formed.span);
  if (!Array.isArray(reference.arguments) || reference.arguments.length !== formed.parameters.length) throw new TypeError("Incorrect descriptor argument count");
  const args = Object.freeze([...reference.arguments]);
  const origin = Object.freeze({ model: model.digest, symbol: Object.freeze({ ...reference.symbol }), entry: reference.entry, arguments: args });
  return Object.freeze({ model: model.digest, declarationId: target.id, args,
    descriptorIsPoint: formed.descriptorIsPoint,
    descriptorSorts: formed.descriptorSorts && Object.freeze([...formed.descriptorSorts]),
    descriptorFacts: (view, path, memberPath) => evaluate(() => formed.descriptorFacts(args, view, path, memberPath)),
    defines: (coverage) => evaluate(() => formed.defines(args, coverage)),
    admits: () => evaluate(() => formed.admits(args)), point: () => {
      const result = evaluate(() => formed.point(args));
      if (!scope && result.kind === "point" && result.value instanceof QuotedPoint && !quoteReferences.has(result.value) && !containsQuote(args, result.value)) {
        quoteReferences.set(result.value, Object.freeze({ ...origin, via: "point" }));
      }
      return result;
    }, quote: () => {
      const result = evaluate(() => formed.quote(args));
      if (!scope && result.kind === "point") quoteReferences.set(result.value, Object.freeze({ ...origin, via: "quote" }));
      return result;
    },
    member: (point, coverage) => evaluate(() => formed.member(args, point, coverage)) });
}
