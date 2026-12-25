import { createHash } from "node:crypto";
import type { AstDeclaration, CallArgument, Expression, IterationBinding } from "../core/ast.ts";
import { SemanticStop, stop, type SemanticDiagnostic } from "../core/diagnostics.ts";
import { atStart, type Span, type Specification } from "../core/model.ts";
import { indexSpecification, referenceKey } from "../core/specification-index.ts";
import { CollectionPoint, DuplicateMapKeyError, MapPoint, OpaqueQuoteError, QuotedPoint, PointKeyBudgetError, RecordPoint, VariantPoint, listPoint, pointKey, pointsEqual, semanticIdentityVersion, setPoint, unit, type Point } from "../core/values.ts";
import { isCoreName } from "../frontend/link-members.ts";
import { charge, currentLocation, withBudget } from "./budget.ts";

export type { ScalarPoint } from "../core/values.ts";
export type ScalarSort = "Int" | "String" | "Bool" | "Null" | "Unit";
export type PointSort = ScalarSort | "List" | "Set" | "Record" | "Map" | "Sum" | "Quote";
type Bound = PointSort | "Never" | "Recursive" | "Dynamic";
// Thread coverage through descriptor membership, not through arbitrary point
// evaluations inside predicates or dependent field expressions.
type RequireCatalog = (universe: bigint) => void;
type Descriptor = { kind: "point"; value: Point } | { kind: "domain"; bound: Bound; restriction?: (value: Point, requireCatalog?: RequireCatalog) => boolean; identity?: (key: (descriptor: Descriptor) => string) => string; element?: Descriptor; key?: Descriptor; fields?: ReadonlyMap<string, Descriptor>; valueAt?: (key: Point) => Descriptor; unfold?: (value: Point, requireCatalog?: RequireCatalog) => boolean; recursive?: { id: symbol; resolve(): Descriptor }; universe?: bigint; parts?: readonly Descriptor[]; combine?: "union" | "difference"; level?: bigint; catalogBase?: Descriptor };
// Deferred bindings exist only during conditional descriptor inspection.
// Ordinary evaluation and admission still populate the environment eagerly.
const decodeStep = Symbol("decode-type-code");
const recordLayoutStep = Symbol("exact-record-layouts");
const pointAlternativesStep = Symbol("point-alternatives");
const maxPointAlternatives = 32;
type PayloadStep = Readonly<{ tag: string }>;
type InspectionPath = readonly (string | typeof decodeStep | typeof recordLayoutStep | typeof pointAlternativesStep | PayloadStep | { index: Point } | { members: readonly string[] })[];
// An exclusion is valid only for the specific projection that requested it.
class OtherVariantTag {
  constructor(readonly step: PayloadStep) {}
}
type InspectedBinding = { inspect(path: InspectionPath): Descriptor };
type Env = ReadonlyMap<string, Descriptor | InspectedBinding>;
// These bounds describe an evaluated descriptor, not the members of a domain.
// Projection facts are recorded only for constructed points and retained at joins.
type RankEvidence = {
  minimum: bigint;
  fields?: ReadonlyMap<string, RankEvidence>;
  element?: RankEvidence;
  // If present, this lists every possible tag, including tags with unknown payload rank.
  cases?: ReadonlyMap<string, RankEvidence | undefined>;
  positions?: ReadonlyMap<number, RankEvidence>;
  keys?: ReadonlyMap<string, RankEvidence>;
  length?: number;
  decoded?: RankEvidence;
};
type Shape = { bound: Bound; sorts?: readonly PointSort[]; staticString?: string; rank?: RankEvidence; element?: Shape; key?: Shape; fields?: ReadonlyMap<string, Shape>; quoted?: DescriptorShape; universe?: bigint; ceiling?: bigint };
type DescriptorShape = Shape & { point: boolean; comparable: boolean };
export type PointShape = Readonly<{ sort: Bound; element?: PointShape; key?: PointShape; fields?: readonly Readonly<{ name: string; shape: PointShape }>[] }>;
type Origin = { family: string; parameter: number; strict: boolean };
type Provenance = { origin?: Origin; fieldOrigins?: ReadonlyMap<string, Origin>; itemFields?: ReadonlyMap<string, Origin>; itemOrigin?: Origin };
type Plan = Shape & Provenance & {
  staticPoint?: Point;
  fieldUse?: () => void;
  resolveContext?: (expected?: Shape) => Plan;
  point: boolean;
  comparable: boolean;
  evaluate(env: Env): Descriptor;
  checkUniversalAssignment?(env: Env, values: readonly Point[]): {admitted:boolean;refuted:boolean};
  inspectPath?(env: Env, path: InspectionPath): Descriptor;
};
type Formal = { name: string; domain: Plan; node: Located };
type Family = { formals: Formal[]; body: Plan; result?: Plan; annotationKind?: "point" | "inclusion"; node: Located };
type Judgment<T> = T | SemanticDiagnostic;
/** The host attests that the exact carrier (including required quoted points) is complete. */
export type QuoteCatalog = Readonly<{ universe: bigint; codes: CollectionPoint<"Set"> }>;
export type EvaluationScope = Readonly<{ carrier: CollectionPoint<"Set">; quoteCatalogs?: readonly QuoteCatalog[]; provenance?: string; completeness?: "complete" | "incomplete" }>;
export type ScopeEvidence = Readonly<{ identity: string; provenance: string; candidates: number }>;
function scopeCompleteness(scope: EvaluationScope): "complete" | "incomplete" {
  const value = scope.completeness;
  if (value === undefined) return "complete";
  if (value !== "complete" && value !== "incomplete") throw new TypeError("Invalid scope completeness");
  return value;
}
export function identifyScope(scope: EvaluationScope): ScopeEvidence {
  const completeness = scopeCompleteness(scope);
  if (!(scope.carrier instanceof CollectionPoint) || scope.carrier.sort !== "Set") throw new TypeError("Expected an explicit set carrier");
  const provenance = scope.provenance ?? "caller-supplied carrier";
  if (typeof provenance !== "string" || !provenance.trim()) throw new TypeError("Expected nonempty scope provenance");
  const catalogs = checkedCatalogs(scope).map(({ universe, codes }) => frameKey("catalog", [universe.toString(), pointKey(codes)]));
  const identity = createHash("sha256").update(frameKey("unvibe-scope-v3", [semanticIdentityVersion, provenance, completeness, pointKey(scope.carrier), ...catalogs]), "utf16le").digest("hex");
  return { identity: `unvibe-scope-v3:${identity}`, provenance, candidates: scope.carrier.items.length };
}
export type AnnotationPrerequisite = Readonly<{ declarationId: string; specificationRevision: string; arguments: readonly string[]; kind: "point" }>;
export type EvaluationOptions = Readonly<{ onAcceptedPrerequisite?: (premise: AnnotationPrerequisite) => void }>;
function linkedSourceIdentity(file: Specification["files"][number]) {
  return [file.path, file.sourceDigest ?? file.ast, file.imports.map(({file}) => file)] as const;
}
function specificationRevision(spec: Specification): string {
  const files = [...spec.files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return `unvibe-prerequisite-spec-v1:${createHash("sha256").update(JSON.stringify(files.map(linkedSourceIdentity))).digest("hex")}`;
}
let prerequisiteObserver: EvaluationOptions["onAcceptedPrerequisite"];
let currentPrerequisiteModel: { spec: Specification; revision: () => string } | undefined;
/** Bind a model entry point without replacing the evidence collector. */
export function withPrerequisiteSpecification<T>(spec: Specification, evaluate: () => T): T {
  if (currentPrerequisiteModel?.spec === spec) return evaluate();
  const previous = currentPrerequisiteModel;
  let revision: string | undefined;
  currentPrerequisiteModel = { spec, revision: () => revision ??= specificationRevision(spec) };
  try { return evaluate(); } finally { currentPrerequisiteModel = previous; }
}
/** Track concrete premises and, for selected judgments, reject stale declarations in captured evaluators. */
export function withAnnotationPrerequisites<T>(observer: NonNullable<EvaluationOptions["onAcceptedPrerequisite"]>, evaluate: () => T, spec?: Specification): T {
  const previous = prerequisiteObserver;
  prerequisiteObserver = observer;
  try { return spec ? withPrerequisiteSpecification(spec, evaluate) : evaluate(); }
  finally { prerequisiteObserver = previous; }
}
export type FormedDeclaration = Readonly<{
  kind: "formed";
  parameters: readonly (Readonly<{ name: string }> & PointShape)[];
  /** The result domain's shape, if this declaration has a point contract. */
  resultSort?: Bound;
  resultShape?: PointShape;
  annotationKind?: "point" | "inclusion";
  truthDomain: boolean;
  verifyAnnotation(args: readonly Point[]): Judgment<{ kind: "contract"; satisfied: boolean; observation?: Point; witness?: Point }>;
  /** Resolve a result-domain application through transparent aliases using the linked evaluator. */
  resultApplication(args: readonly Point[], targets: readonly string[]): Judgment<{
    kind: "result-application"; application?: Readonly<{declarationId: string; args: readonly Point[]}>;
  }>;
  descriptorIsPoint: boolean;
  descriptorSorts?: readonly PointSort[];
  parameterSorts(index: number): readonly PointSort[] | undefined;
  descriptorFacts(args?: readonly Point[], view?: "point" | "quote", path?: readonly string[], memberPath?: readonly string[]):
    Judgment<{ kind: "descriptor-facts"; rankFloor: bigint; candidate?: Point; possiblePoints?: readonly Point[]; recordFields?: readonly string[]; recordLayouts?: readonly (readonly string[] | null)[]; knownMembers?: CollectionPoint<"Set"> }>;
  admitsKnown(args: readonly (Point | undefined)[], quoteLevelFloors?: ReadonlyMap<number, bigint>): Judgment<{ kind: "partial-admission"; admitted: boolean; deferred: boolean }>;
  admits(args: readonly Point[]): Judgment<{ kind: "admission"; admitted: boolean }>;
  point(args: readonly Point[]): Judgment<{ kind: "point"; value: Point }>;
  defines(args: readonly Point[], coverage?: "scoped"): Judgment<{ kind: "defined" }>;
  quote(args: readonly Point[]): Judgment<{ kind: "point"; value: QuotedPoint }>;
  accepts(args: readonly Point[], value: Point): Judgment<{ kind: "membership"; member: boolean }>;
  member(args: readonly Point[], value: Point, coverage?: "scoped"): Judgment<{ kind: "membership"; member: boolean }>;
  truth(args: readonly Point[]): Judgment<{ kind: "truth"; value: boolean }>;
  /** Check one inclusion counterexample without changing the selected evaluator scope. */
  checkInclusionAssignment(args: readonly Point[], value: Point): Judgment<{kind:"inclusion-assignment";refuted:boolean}>;
  /** Recheck a proposed counterexample to a closed, outer universal quantifier. */
  checkUniversalAssignment(values: readonly Point[]): Judgment<{kind:"universal-assignment";admitted:boolean;refuted:boolean}>;
  scopedMember(args: readonly Point[], value: Point): Judgment<{ kind: "scoped-membership"; member: boolean; scope: ScopeEvidence }>;
  enumerate(args: readonly Point[]): Judgment<{ kind: "enumeration"; members: CollectionPoint<"Set">; scope: ScopeEvidence }>;
  inhabits(args: readonly Point[]): Judgment<{ kind: "inhabitation"; inhabited: boolean; scope: ScopeEvidence }>;
}>;

const primitive = new Set(["Int", "String", "Bool", "Null", "Unit", "Never"]);
type Located = { span: Span };
const point = (value: Point): Descriptor => ({ kind: "point", value });
const domain = (bound: Bound): Descriptor => ({ kind: "domain", bound });
const truth = (value: boolean): Descriptor => value ? point(unit) : domain("Never");
function sortOf(value: unknown): PointSort | undefined {
  if (value instanceof CollectionPoint) return value.sort;
  if (value instanceof RecordPoint) return "Record";
  if (value instanceof QuotedPoint && quotedDescriptors.has(value)) return "Quote";
  if (value instanceof MapPoint) return "Map";
  if (value instanceof VariantPoint) return "Sum";
  if (value === unit) return "Unit";
  if (value === null) return "Null";
  switch (typeof value) {
    case "bigint": return "Int";
    case "boolean": return "Bool";
    case "string": return "String";
  }
}
const undefinedAt = (node: Located, reason: string): never => stop("undefined", reason, node.span);
type Truth = boolean | undefined;
function observeTruth(work: () => boolean): Truth {
  try { return work(); } catch (error) {
    if (error instanceof SemanticStop && error.diagnostic.kind === "undefined") return undefined;
    throw error;
  }
}
const and = (a: Truth, b: Truth): Truth => a === false || b === false ? false : a === true && b === true ? true : undefined;
const or = (a: Truth, b: Truth): Truth => a === true || b === true ? true : a === false && b === false ? false : undefined;
const not = (a: Truth): Truth => a === undefined ? undefined : !a;
function truthResult(node: Located, result: Truth): Descriptor {
  return result === undefined ? undefinedAt(node, "Truth observation is undefined") : truth(result);
}
function allMembers<T>(items: Iterable<T>, check: (item: T) => boolean): boolean {
  let result: Truth = true;
  for (const item of items) result = and(result, observeTruth(() => check(item)));
  return result === undefined ? stop("undefined", "Membership is undefined", currentLocation(membershipSpan)) : result;
}
const membershipSpan = atStart("<membership>");
function member(value: Point, descriptor: Descriptor, requireCatalog?: RequireCatalog): boolean {
  return charge(undefined, () => checkMember(value, descriptor, requireCatalog));
}
function checkMember(value: Point, descriptor: Descriptor, requireCatalog?: RequireCatalog): boolean {
  if (typeof value === "bigint") boundedInteger({ span: currentLocation(membershipSpan) }, value);
  if (descriptor.kind === "point") return pointsEqual(value, descriptor.value);
  if (descriptor.unfold) return descriptor.unfold(value, requireCatalog);
  if (descriptor.parts) {
    if (descriptor.combine === "union") {
      let verdict: Truth = false;
      for (const part of descriptor.parts) verdict = or(verdict, observeTruth(() => member(value, part, requireCatalog)));
      return verdict === undefined ? undefinedAt({ span: currentLocation(membershipSpan) }, "Union membership is undefined") : verdict;
    }
    if (descriptor.combine === "difference") {
      const [base, excluded] = descriptor.parts;
      const verdict = and(observeTruth(() => member(value, base, requireCatalog)), not(observeTruth(() => member(value, excluded, requireCatalog))));
      return verdict === undefined ? undefinedAt({ span: currentLocation(membershipSpan) }, "Difference membership is undefined") : verdict;
    }
    return allMembers(descriptor.parts, (part) => member(value, part, requireCatalog));
  }
  if (descriptor.universe !== undefined) {
    requireCatalog?.(descriptor.universe);
    return value instanceof QuotedPoint && quotedDescriptors.has(value) && value.level <= descriptor.universe;
  }
  if (sortOf(value) !== descriptor.bound || !(descriptor.restriction?.(value, requireCatalog) ?? true)) return false;
  if (value instanceof CollectionPoint && descriptor.element) return allMembers(value.items, (item) => member(item, descriptor.element!, requireCatalog));
  if (value instanceof MapPoint && descriptor.key && (descriptor.element || descriptor.valueAt)) return allMembers(value.entries, ([key, item]) => {
    if (!member(key, descriptor.key!, requireCatalog)) return false;
    return member(item, descriptor.valueAt ? descriptor.valueAt(key) : descriptor.element!, requireCatalog);
  });
  if (value instanceof VariantPoint && descriptor.fields) {
    const payload = descriptor.fields.get(value.tag);
    return !!payload && member(value.payload, payload, requireCatalog);
  }
  if (value instanceof RecordPoint && descriptor.fields) return allMembers(descriptor.fields, ([label, field]) =>
    Object.hasOwn(value.fields, label) && member(value.fields[label], field, requireCatalog));
  return true;
}
const quotedDescriptors = new WeakMap<QuotedPoint, { descriptor: Descriptor; shape: DescriptorShape; scopeIdentity?: string }>();
const max = (a: bigint, b: bigint) => a > b ? a : b;
const pointLevels = new WeakMap<object, bigint>();
function pointLevel(value: Point, depth = 0): bigint {
  return charge(undefined, () => computePointLevel(value, depth));
}
function computePointLevel(value: Point, depth: number): bigint {
  if (depth >= 192) throw new PointKeyBudgetError();
  if (value === null || typeof value !== "object") return 0n;
  const known = pointLevels.get(value);
  if (known !== undefined) return known;
  let level = 0n;
  const include = (item: Point) => { level = max(level, pointLevel(item, depth + 1)); };
  if (value instanceof QuotedPoint) level = value.level + 1n;
  else if (value instanceof RecordPoint) Object.values(value.fields).forEach(include);
  else if (value instanceof CollectionPoint) value.items.forEach(include);
  else if (value instanceof MapPoint) for (const [key, item] of value.entries) { include(key); include(item); }
  else if (value instanceof VariantPoint) include(value.payload);
  pointLevels.set(value, level);
  return level;
}
function descriptorLevel(value: Descriptor, graph = new Set<symbol>()): bigint {
  return charge(undefined, () => computeDescriptorLevel(value, graph));
}
function computeDescriptorLevel(value: Descriptor, graph: Set<symbol>): bigint {
  if (value.kind === "point") return pointLevel(value.value);
  if (value.recursive) {
    const { id, resolve } = value.recursive;
    if (graph.has(id)) return 0n;
    graph.add(id);
    try { return descriptorLevel(resolve(), graph); }
    finally { graph.delete(id); }
  }
  if (value.level !== undefined) return value.level;
  if (value.universe !== undefined) return value.universe + 1n;
  let level = 0n;
  for (const part of [value.element, value.key, ...(value.fields?.values() ?? []), ...(value.parts ?? [])]) {
    if (part) level = max(level, descriptorLevel(part, graph));
  }
  return level;
}
function checkedCatalogs(scope: EvaluationScope): readonly QuoteCatalog[] {
  const catalogs = [...(scope.quoteCatalogs ?? [])];
  const levels = new Set<bigint>();
  const candidates = catalogs.length ? new Set(scope.carrier.items.filter((value) => value instanceof QuotedPoint).map(pointKey)) : undefined;
  for (const { universe, codes } of catalogs) {
    if (typeof universe !== "bigint" || universe < 0n || levels.has(universe) || !(codes instanceof CollectionPoint) || codes.sort !== "Set") {
      throw new TypeError("Invalid or duplicated quote catalog");
    }
    levels.add(universe);
    for (const code of codes.items) {
      if (!(code instanceof QuotedPoint) || !quotedDescriptors.has(code) || code.level > universe || !candidates?.has(pointKey(code))) {
        throw new TypeError("Quote catalog contains a code outside its universe or the scope carrier");
      }
    }
  }
  return catalogs.sort((a, b) => a.universe < b.universe ? -1 : a.universe > b.universe ? 1 : 0);
}
// Structural values carry their own semantics. Lazy domain evaluators can
// still observe the compilation carrier after the quotation has escaped.
function capturesDomainEvaluator(value: Descriptor): boolean {
  return charge(undefined, () => value.kind === "domain" && (
    !!(value.restriction || value.valueAt || value.unfold || value.recursive) ||
    [value.element, value.key, ...(value.fields?.values() ?? []), ...(value.parts ?? [])]
      .some((part) => part !== undefined && capturesDomainEvaluator(part))));
}
function quoteDescriptor(descriptor: Descriptor, shape: DescriptorShape, scope?: EvaluationScope): QuotedPoint {
  const scopeIdentity = scope && capturesDomainEvaluator(descriptor) ? identifyScope(scope).identity : undefined;
  const identity = shape.comparable ? () => frameKey(semanticIdentityVersion,
    scopeIdentity === undefined ? [descriptorKey(descriptor)] : [descriptorKey(descriptor), scopeIdentity]) : undefined;
  const value = new QuotedPoint(descriptorLevel(descriptor), identity);
  quotedDescriptors.set(value, { descriptor, shape, scopeIdentity });
  return value;
}
function decodeQuotation(quote: NonNullable<ReturnType<typeof quotedDescriptors.get>>, scope: EvaluationScope | undefined, node: Located): Descriptor {
  if (quote.scopeIdentity !== undefined && (!scope || identifyScope(scope).identity !== quote.scopeIdentity)) {
    return stop("incomplete", "Quoted descriptor was captured under a different scope", node.span);
  }
  return quote.descriptor;
}
function frameKey(tag: string, parts: readonly string[]): string {
  let length = tag.length;
  const encoded = parts.map((part) => {
    const prefix = `${part.length}:`;
    length += prefix.length + part.length;
    if (length > 1_000_000) throw new PointKeyBudgetError();
    return prefix + part;
  });
  return tag + encoded.join("");
}
function descriptorKey(value: Descriptor): string {
  return charge(undefined, () => {
    // Keep the compact tree encoding for acyclic descriptors. Graph construction
    // is only needed when the structural encoder encounters a bound reference.
    const recursive = Symbol();
    const tree = (item: Descriptor): string => charge(undefined, () => {
      if (item.kind === "domain" && item.recursive) throw recursive;
      return computeDescriptorKey(item, tree);
    });
    try { return tree(value); }
    catch (error) { if (error !== recursive) throw error; }
    return recursiveGraphKey(value);
  });
}
function recursiveGraphKey(value: Descriptor): string {
  const nodes: Descriptor[] = [];
  const seen = new Map<Descriptor, number>();
  const references = new Map<symbol, number>();
  const resolving = new Set<symbol>();
  function index(item: Descriptor): number {
    if (item.kind === "domain" && item.recursive) {
      const { id, resolve } = item.recursive;
      const prior = references.get(id);
      if (prior !== undefined) return prior;
      if (resolving.has(id)) throw new OpaqueQuoteError();
      resolving.add(id);
      try {
        const node = charge(undefined, () => index(resolve()));
        references.set(id, node);
        return node;
      } finally { resolving.delete(id); }
    }
    const prior = seen.get(item);
    if (prior !== undefined) return prior;
    if (nodes.length >= 2048) throw new PointKeyBudgetError();
    const node = nodes.length;
    seen.set(item, node);
    nodes.push(item);
    return node;
  }
  const root = index(value);
  const redirects = new Map<number, number>();
  function representative(node: number): number {
    let next = node;
    for (let count = 0; redirects.has(next); count++) {
      if (count >= nodes.length) throw new OpaqueQuoteError();
      next = redirects.get(next)!;
    }
    if (next !== node) redirects.set(node, next);
    return next;
  }
  for (;;) {
    // Discover the reachable graph. Labels use the same encoding as nonrecursive
    // descriptors; only child positions are represented as edges.
    const reachable = new Set([representative(root)]);
    for (const id of reachable) charge(undefined, () => computeDescriptorKey(nodes[id], (child) => {
      const target = representative(index(child));
      reachable.add(target);
      return `@${target}`;
    }));
    const ids = [...reachable];
    let classes = new Map(ids.map((id) => [id, 0]));
    let count = 1;
    for (;;) {
      const labels = ids.map((id) => charge(undefined, () => computeDescriptorKey(nodes[id], (child) => `@${classes.get(representative(index(child)))}`)));
      const ordered = [...new Set(labels)].sort();
      const order = new Map(ordered.map((label, position) => [label, position]));
      const refined = new Map(ids.map((id, i) => [id, order.get(labels[i])!]));
      // Starting from one class, constructor signatures only refine the partition.
      if (ordered.length === count) {
        const classMembers = new Map([...classes].map(([id, label]) => [label, id]));
        let contracted = false;
        for (const [i, label] of labels.entries()) {
          // Union/intersection of equivalent operands canonicalizes to a child,
          // so this graph node is a transparent alias after refinement.
          if (!/^@\d+$/.test(label)) continue;
          const target = classMembers.get(Number(label.slice(1)))!;
          redirects.set(ids[i], target);
          contracted = true;
        }
        if (!contracted) return frameKey("graph", [String(refined.get(representative(root))), ...ordered]);
        break;
      }
      classes = refined;
      count = ordered.length;
    }
  }
}
function computeDescriptorKey(value: Descriptor, childKey: (child: Descriptor) => string): string {
  if (value.kind === "point") return `p${pointKey(value.value)}`;
  if (value.identity) return value.identity(childKey);
  if (value.restriction || value.valueAt || value.unfold) throw new OpaqueQuoteError();
  if (value.parts) {
    const pending = [...value.parts];
    const normalized: string[] = [];
    if (value.combine === "difference") return `-${pending.map(childKey).map((part) => `${part.length}:${part}`).join("")}`;
    while (pending.length) {
      const part = pending.pop()!;
      if (part.kind === "domain" && part.parts && part.combine === value.combine) pending.push(...part.parts);
      else normalized.push(childKey(part));
      if (pending.length + normalized.length > 100_000) throw new PointKeyBudgetError();
    }
    const unique = [...new Set(normalized)].sort();
    if (unique.length === 1) return unique[0];
    let encoded = value.combine === "union" ? "+" : "&";
    for (const part of unique) {
      encoded += `${part.length}:${part}`;
      if (encoded.length > 1_000_000) throw new PointKeyBudgetError();
    }
    return encoded;
  }
  const parts: string[] = ["d"];
  let size = 1;
  const add = (part: string) => {
    const encoded = `${part.length}:${part}`;
    size += encoded.length;
    if (size > 1_000_000) throw new PointKeyBudgetError();
    parts.push(encoded);
  };
  add(value.bound);
  add(value.universe?.toString() ?? "");
  add(value.element ? childKey(value.element) : "");
  add(value.key ? childKey(value.key) : "");
  add(value.fields?.size.toString() ?? "");
  for (const label of [...(value.fields?.keys() ?? [])].sort()) {
    add(label);
    add(childKey(value.fields!.get(label)!));
  }
  return parts.join("");
}
function sameDomain(a: Descriptor, b: Descriptor): boolean {
  return descriptorKey(a) === descriptorKey(b);
}
function labeledRanks<Key>(parts: Iterable<readonly [Key, Shape]>): ReadonlyMap<Key, RankEvidence> | undefined {
  const known = new Map<Key, RankEvidence>();
  for (const [label, part] of parts) if (part.rank) known.set(label, part.rank);
  return known.size ? known : undefined;
}

// A structural descriptor includes the rank of every constituent. A branch,
// by contrast, guarantees only the bounds shared by all possible results.
function compositeRank(result: Plan, parts: Iterable<Shape>, projections?: Omit<RankEvidence, "minimum">): Plan {
  let minimum = 0n;
  for (const part of parts) minimum = max(minimum, part.rank?.minimum ?? 0n);
  return { ...result, rank: { minimum, ...projections } };
}
function commonRank(ranks: Iterable<RankEvidence | undefined>): RankEvidence | undefined {
  const joined = new WeakMap<RankEvidence, WeakMap<RankEvidence, RankEvidence>>();
  function pair(a: RankEvidence, b: RankEvidence): RankEvidence {
    if (a === b) return a;
    const cache = joined.get(a) ?? new WeakMap<RankEvidence, RankEvidence>();
    joined.set(a, cache);
    const existing = cache.get(b);
    if (existing) return existing;
    function labels<Key>(left?: ReadonlyMap<Key, RankEvidence>, right?: ReadonlyMap<Key, RankEvidence>) {
      if (!left || !right) return undefined;
      const shared = new Map<Key, RankEvidence>();
      for (const [label, first] of left) {
        const second = right.get(label);
        if (second) shared.set(label, pair(first, second));
      }
      return shared.size ? shared : undefined;
    }
    function taggedCases(left?: RankEvidence["cases"], right?: RankEvidence["cases"]) {
      if (!left || !right) return undefined;
      const possible = new Map(left);
      for (const [tag, second] of right) {
        if (!left.has(tag)) possible.set(tag, second);
        else {
          const first = left.get(tag);
          possible.set(tag, first && second ? pair(first, second) : undefined);
        }
      }
      return possible;
    }
    const result = charge(undefined, () => ({ minimum: a.minimum < b.minimum ? a.minimum : b.minimum,
      fields: labels(a.fields, b.fields), cases: taggedCases(a.cases, b.cases),
      positions: labels(a.positions, b.positions), keys: labels(a.keys, b.keys),
      length: a.length === b.length ? a.length : undefined,
      element: a.element && b.element && pair(a.element, b.element),
      decoded: a.decoded && b.decoded && pair(a.decoded, b.decoded) }));
    cache.set(b, result);
    return result;
  }
  let result: RankEvidence | undefined;
  for (const rank of ranks) {
    if (!rank) return undefined;
    result = result ? pair(result, rank) : rank;
  }
  return result;
}
function maximumLevel(shapes: Iterable<Shape>, asMember = false): bigint | undefined {
  let result = 0n;
  for (const shape of shapes) {
    const level = knownLevel(shape, asMember);
    if (level === undefined) return undefined;
    result = max(result, level);
  }
  return result;
}
function knownLevel(shape: Shape, asMember = false): bigint | undefined {
  if (!asMember && shape.ceiling !== undefined) return shape.ceiling;
  if (shape.universe !== undefined) return shape.universe + 1n;
  if (shape.bound === "Quote") {
    const payload = shape.quoted && knownLevel(shape.quoted);
    return payload !== undefined ? payload + 1n : undefined;
  }
  if (shape.bound === "Dynamic" || shape.bound === "Recursive") return undefined;
  const points = asMember || ("point" in shape && shape.point === true);
  if (shape.bound === "Record" || shape.bound === "Sum") {
    // An admitted record may hide fields that raise the rank of the actual point.
    if (shape.bound === "Record" && points) return undefined;
    return shape.fields && maximumLevel(shape.fields.values(), points);
  }
  if (shape.bound === "List" || shape.bound === "Set") return shape.element && knownLevel(shape.element, points);
  if (shape.bound === "Map") return shape.key && shape.element && maximumLevel([shape.key, shape.element], points);
  return 0n;
}
function inferEmptySlots(shape: Shape, observed: Shape | undefined): Shape {
  if (!observed || observed.bound === "Never") return shape;
  if (shape.bound === "Never") return observed;
  if (shape.bound !== observed.bound) return shape;
  let fields = shape.fields;
  if (fields && observed.fields) {
    const inferred = new Map([...fields].map(([label, field]) => [label, inferEmptySlots(field, observed.fields!.get(label))]));
    if ([...inferred].some(([label, field]) => field !== fields!.get(label))) fields = inferred;
  }
  const element = shape.element && inferEmptySlots(shape.element, observed.element);
  const key = shape.key && inferEmptySlots(shape.key, observed.key);
  return fields === shape.fields && element === shape.element && key === shape.key ? shape : { ...shape, element, key, fields };
}
function preservesShape(expected: Shape, actual: Shape): boolean {
  if (actual.bound === "Never") return true;
  if (expected.bound === "Dynamic") return allowsSort(expected, actual);
  if (expected.bound !== actual.bound) return false;
  if (expected.bound === "Sum" && expected.fields) {
    return !!actual.fields && [...actual.fields].every(([name, shape]) => expected.fields!.has(name) && preservesShape(expected.fields!.get(name)!, shape));
  }
  return (!expected.element || (!!actual.element && preservesShape(expected.element, actual.element))) &&
    (!expected.key || (!!actual.key && preservesShape(expected.key, actual.key))) &&
    (!expected.fields || (!!actual.fields && [...expected.fields].every(([name, shape]) => actual.fields!.has(name) && preservesShape(shape, actual.fields!.get(name)!)))) &&
    (!expected.quoted || (!!actual.quoted && (!expected.quoted.point || actual.quoted.point) && preservesShape(expected.quoted, actual.quoted))) &&
    (expected.universe === undefined || (actual.universe !== undefined && actual.universe <= expected.universe));
}
function intersectShape(a: Shape, b: Shape): Shape {
  if (a.bound === "Never" || b.bound === "Never") return { bound: "Never" };
  if (a.bound === "Dynamic" || a.bound === "Recursive") return b;
  if (b.bound === "Dynamic" || b.bound === "Recursive") return a;
  if (a.bound !== b.bound) return { bound: "Never" };
  let fields: Shape["fields"];
  if (a.bound === "Record") {
    const merged = new Map(a.fields);
    for (const [label, shape] of b.fields ?? []) merged.set(label, merged.has(label) ? intersectShape(merged.get(label)!, shape) : shape);
    fields = merged;
  } else if (a.bound === "Sum" && a.fields && b.fields) {
    fields = new Map([...a.fields].flatMap(([label, shape]) => b.fields!.has(label) ? [[label, intersectShape(shape, b.fields!.get(label)!)] as const] : []));
  }
  const element = a.element && b.element ? intersectShape(a.element, b.element) : a.element ?? b.element;
  const key = a.key && b.key ? intersectShape(a.key, b.key) : a.key ?? b.key;
  const universe = a.universe !== undefined && b.universe !== undefined ? (a.universe < b.universe ? a.universe : b.universe) : a.universe ?? b.universe;
  return { bound: a.bound, fields, element, key, universe, quoted: a.quoted ?? b.quoted, staticString: a.staticString ?? b.staticString };
}
function possibleSorts(shape: Shape): readonly PointSort[] | undefined {
  if (shape.bound === "Never") return [];
  if (shape.bound === "Dynamic" || shape.bound === "Recursive") return shape.sorts;
  return [shape.bound];
}
function joinSorts(a: Shape, b: Shape): readonly PointSort[] | undefined {
  const left = possibleSorts(a), right = possibleSorts(b);
  return left && right ? [...new Set([...left, ...right])].sort() : undefined;
}
function allowsSort(expected: Shape, supplied: Shape): boolean {
  const allowed = possibleSorts(expected), given = possibleSorts(supplied);
  return !allowed || (given !== undefined && given.every((sort) => allowed.includes(sort)));
}
function commonShape(a: Shape, b: Shape): Shape | undefined {
  if (a.bound === "Never") return b;
  if (b.bound === "Never") return a;
  if (a.bound !== b.bound) return undefined;
  if (a.bound === "Sum" && a.fields && b.fields) {
    const fields = new Map(a.fields);
    for (const [label, shape] of b.fields) {
      const existing = fields.get(label);
      const shared = existing ? alternatives(existing, shape) : shape;
      fields.set(label, shared);
    }
    return { bound: "Sum", fields };
  }
  const fields = a.fields && b.fields ? new Map([...a.fields].flatMap(([label, shape]) => {
    const other = b.fields!.get(label);
    const shared = other && alternatives(shape, other);
    return shared ? [[label, shared] as const] : [];
  })) : undefined;
  const element = a.element && b.element ? alternatives(a.element, b.element) : undefined;
  const key = a.key && b.key ? alternatives(a.key, b.key) : undefined;
  const shape = a.quoted && b.quoted ? alternatives(a.quoted, b.quoted) : undefined;
  const quoted = shape && { ...shape, point: a.quoted!.point && b.quoted!.point, comparable: a.quoted!.comparable && b.quoted!.comparable };
  const universe = a.universe !== undefined && b.universe !== undefined ? max(a.universe, b.universe) : undefined;
  const levelA = knownLevel(a), levelB = knownLevel(b);
  const ceiling = levelA !== undefined && levelB !== undefined ? max(levelA, levelB) : undefined;
  return { bound: a.bound, fields, element, key, quoted, universe, ceiling, sorts: a.bound === "Dynamic" ? joinSorts(a, b) : undefined, staticString: a.staticString === b.staticString ? a.staticString : undefined };
}
function alternatives(a: Shape, b: Shape): Shape {
  const shared = commonShape(a, b);
  if (shared) return shared;
  const first = knownLevel(a), second = knownLevel(b);
  return { bound: "Dynamic", sorts: joinSorts(a, b), ...(first !== undefined && second !== undefined ? { ceiling: max(first, second) } : {}) };
}
const joinElements = (a: Shape, b: Shape) => a.element && b.element ? alternatives(a.element, b.element) : undefined;
function collectionPoint(node: Located, sort: "Set" | "List", items: readonly Point[]): CollectionPoint {
  if (items.length > 100_000) return stop("exhausted", "Collection point size budget exhausted", node.span);
  return sort === "Set" ? setPoint(items) : listPoint(items);
}
function collection(node: Located, descriptor: Descriptor): CollectionPoint {
  const value = actual(node, descriptor);
  return value instanceof CollectionPoint ? value : invalid(node, "Expected a collection point");
}
const invalid = (node: Located, message: string): never => stop("invalid-model", message, node.span);
const unsupported = (node: Located, message: string): never => stop("unsupported", message, node.span);
function actual(node: Located, descriptor: Descriptor): Point {
  return descriptor.kind === "point" ? descriptor.value : invalid(node, "Expected a point");
}
function integer(node: Located, descriptor: Descriptor): bigint {
  const value = actual(node, descriptor);
  return typeof value === "bigint" ? boundedInteger(node, value) : invalid(node, "Expected an Int point");
}
function boundedInteger(node: Located, value: bigint): bigint {
  if ((value < 0n ? -value : value) >> 4096n) return stop("exhausted", "Integer bit budget exhausted", node.span);
  return value;
}

/** Form one declaration and its transitive dependencies before exposing executable judgments.
 * Optional type arguments pin parameter positions to exact quotes produced by this evaluator.
 */
export function compileDeclaration(spec: Specification, declarationId: string, typeArguments: ReadonlyMap<number, QuotedPoint> = new Map(), scope?: EvaluationScope, options?: EvaluationOptions): FormedDeclaration | SemanticDiagnostic {
  const span = atStart(spec.entry);
  // Escaping descriptors must not keep a caller-mutable scope or catalog list.
  scope = scope && Object.freeze({ ...scope, quoteCatalogs: scope.quoteCatalogs?.map((catalog) => Object.freeze({ ...catalog })) });
  const evaluationScope = scope;
  let premiseRevision: string | undefined;
  const { declarations, references } = indexSpecification(spec);
  const constructorCandidates = new Set((spec.contextualCalls ?? []).filter(({ unresolved }) => unresolved).map(referenceKey));
  const hasContextualCall = ({ span }: Located) => spec.contextualCalls?.some((candidate) =>
    candidate.span.file === span.file && candidate.span.start.offset >= span.start.offset && candidate.span.end.offset <= span.end.offset) ?? false;
  const compiled = new Map<string, Family>();
  const shapeKeys = new WeakMap<Shape, number>();
  const shapes = new Map<string, number>();
  const rankKeys = new WeakMap<RankEvidence, number>();
  const internedRanks = new Map<string, number>();
  function rankKey(rank: RankEvidence | undefined): number {
    if (!rank) return 0;
    const cached = rankKeys.get(rank);
    if (cached !== undefined) return cached;
    const labels = <Key extends string | number>(entries?: ReadonlyMap<Key, RankEvidence | undefined>) => entries && [...entries.keys()].sort().map((label) => [label, rankKey(entries.get(label))]);
    const key = JSON.stringify([rank.minimum.toString(), labels(rank.fields), rankKey(rank.element), labels(rank.cases),
      labels(rank.positions), labels(rank.keys), rank.length, rankKey(rank.decoded)]);
    const id = internedRanks.get(key) ?? internedRanks.size + 1;
    internedRanks.set(key, id);
    rankKeys.set(rank, id);
    return id;
  }
  function shapeKey(shape: Shape | undefined): number {
    if (!shape) return 0;
    const cached = shapeKeys.get(shape);
    if (cached !== undefined) return cached;
    const entries = shape.fields ? [...shape.fields].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0) : undefined;
    const key = JSON.stringify([shape.bound, shapeKey(shape.element), shapeKey(shape.key),
      entries?.map(([label, field]) => [label, shapeKey(field)]), shapeKey(shape.quoted),
      shape.universe?.toString(), shape.ceiling?.toString(), rankKey(shape.rank), shape.staticString, shape.sorts, "point" in shape ? shape.point : null,
      "comparable" in shape ? shape.comparable : null]);
    let id = shapes.get(key);
    if (id === undefined) { id = shapes.size + 1; shapes.set(key, id); }
    shapeKeys.set(shape, id);
    return id;
  }
  const active = new Set<string>();
  type RecursiveFrame = { id: string; key: string; types: readonly (DescriptorShape | undefined)[]; formals: readonly Formal[]; result?: Plan; annotationKind?: "point" | "inclusion"; guarded?: ReadonlySet<string>; ready: () => Family | undefined };
  const eraseSpecialization = Symbol();
  const unspecialized = new Set<string>();
  const bottom: DescriptorShape = { bound: "Never", point: true, comparable: true };
  let inferred = new Map<string, DescriptorShape>();
  let observed = new Map<string, DescriptorShape>();
  const familyKey = (id: string, types: readonly (DescriptorShape | undefined)[], ranks: readonly (RankEvidence | undefined)[] = []) =>
    JSON.stringify([id, !unspecialized.has(id) && types.some(Boolean) ? types.map(shapeKey) : [], ranks.some(Boolean) ? ranks.map(rankKey) : []]);
  const frames = new Map<string, RecursiveFrame>();
  const markers = new Map<string, symbol>();
  function marker(id: string): symbol {
    let value = markers.get(id);
    if (!value) { value = Symbol(); markers.set(id, value); }
    return value;
  }
  function recursiveDomain(node: Located, bound: Bound, id: symbol, resolve: () => Descriptor): Descriptor {
    return { kind: "domain", bound, recursive: { id, resolve }, unfold: (value, requireCatalog) => budget(node, () => member(value, resolve(), requireCatalog)) };
  }
  let self: RecursiveFrame | undefined;
  const adjacency = new Map<string, Set<string>>();
  const uses = new Map<string, typeof spec.references[number][]>();
  const byFile = new Map<string, AstDeclaration[]>();
  for (const declaration of declarations.values()) {
    const group = byFile.get(declaration.span.file) ?? [];
    group.push(declaration);
    byFile.set(declaration.span.file, group);
  }
  for (const group of byFile.values()) group.sort((a, b) => a.span.start.offset - b.span.start.offset);
  for (const { targetId, span } of references.values()) {
    if (!declarations.has(targetId)) continue;
    const group = byFile.get(span.file);
    if (!group) continue;
    let lo = 0, hi = group.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (group[mid].span.start.offset <= span.start.offset) lo = mid + 1;
      else hi = mid;
    }
    const owner = group[lo - 1];
    if (!owner || span.end.offset > owner.span.end.offset) continue;
    const edges = adjacency.get(owner.id) ?? new Set<string>();
    edges.add(targetId);
    adjacency.set(owner.id, edges);
    const occurrences = uses.get(owner.id) ?? [];
    occurrences.push({ targetId, span, segments: [] });
    uses.set(owner.id, occurrences);
  }
  const reachable = new Map<string, Set<string>>();
  function reaches(source: string, target: string): boolean {
    if (source === target) return true;
    let visited = reachable.get(source);
    if (!visited) {
      visited = new Set([source]);
      const pending = [source];
      while (pending.length) for (const next of adjacency.get(pending.pop()!) ?? []) {
        if (!visited.has(next)) { visited.add(next); pending.push(next); }
      }
      reachable.set(source, visited);
    }
    return visited.has(target);
  }
  // Every callee position has at most one proven origin in the caller.
  type Descent = Readonly<{ source: number; strict: boolean }>;
  type RecursiveEdge = { from: string; to: string; node: Located; measures: ReadonlyMap<number, Descent> };
  const recursionGroups = new Map<string, string>();
  const recursionEdges = new Map<string, RecursiveEdge[]>();
  function recordRecursion(from: string, to: string, node: Located, args: readonly Plan[]): void {
    let group = recursionGroups.get(from);
    if (!group) {
      const members = [...declarations.keys()].filter((id) => reaches(id, from) && reaches(from, id)).sort();
      group = members[0];
      for (const id of members) recursionGroups.set(id, group);
    }
    const measures = new Map<number, Descent>();
    for (const [position, { origin }] of args.entries()) {
      if (origin?.family === from) measures.set(position, { source: origin.parameter, strict: origin.strict });
    }
    const edges = recursionEdges.get(group) ?? [];
    edges.push({ from, to, node, measures });
    recursionEdges.set(group, edges);
  }
  function checkRecursion(): void {
    function compose(left: ReadonlyMap<number, Descent>, right: ReadonlyMap<number, Descent>): Map<number, Descent> {
      const result = new Map<number, Descent>();
      for (const [target, relation] of right) {
        const earlier = left.get(relation.source);
        if (earlier) result.set(target, { source: earlier.source, strict: earlier.strict || relation.strict });
      }
      return result;
    }
    const measureKey = (graph: ReadonlyMap<number, Descent>) => [...graph].sort(([a], [b]) => a - b)
      .map(([target, { source, strict }]) => `${target}:${source}:${Number(strict)}`).join(",");
    for (const edges of recursionEdges.values()) {
      const outgoing = new Map<string, RecursiveEdge[]>();
      for (const edge of edges) {
        const next = outgoing.get(edge.from) ?? [];
        next.push(edge);
        outgoing.set(edge.from, next);
      }
      const paths: RecursiveEdge[] = [];
      const seen = new Set<string>();
      function insert(edge: RecursiveEdge): void {
        const relations = measureKey(edge.measures);
        const key = JSON.stringify([edge.from, edge.to, relations]);
        if (seen.has(key)) return;
        if (edge.from === edge.to && measureKey(compose(edge.measures, edge.measures)) === relations &&
          ![...edge.measures].some(([target, { source, strict }]) => target === source && strict)) {
          return invalid(edge.node, "Recursive cycle has an idempotent size-change graph without a descending parameter");
        }
        if (seen.size >= 4096) return stop("exhausted", "Recursive size-change closure budget exhausted", edge.node.span);
        seen.add(key);
        paths.push(edge);
      }
      // Closing over one-step suffixes enumerates all nonempty paths. The
      // size-change criterion checks every idempotent self-loop in that closure.
      for (const edge of edges) insert(edge);
      for (let cursor = 0; cursor < paths.length; cursor++) {
        const path = paths[cursor];
        for (const step of outgoing.get(path.to) ?? []) charge(step.node.span, () => insert({
          from: path.from, to: step.to, node: step.node, measures: compose(path.measures, step.measures),
        }));
      }
    }
  }
  function guardedReferences(declaration: AstDeclaration): ReadonlySet<string> | undefined {
    if (declaration.parameters.length || declaration.result) return undefined;
    const dependencies = (uses.get(declaration.id) ?? []).filter(({ targetId }) => reaches(targetId, declaration.id));
    if (!dependencies.length) return undefined;
    const allowed = new Set<string>();
    const direct = new Map(dependencies.map((reference) => [referenceKey(reference), reference]));
    function check(node: CallArgument, guarded: boolean, local: ReadonlySet<string>): void {
      const head = node.kind === "projection" ? node.base : node;
      if (head.kind === "identifier") {
        const ref = direct.get(referenceKey(head));
        if (ref && node.span.end.offset === ref.span.end.offset) {
          if (!guarded) return invalid(node, "Recursive descriptor reference must descend through a structural constructor");
          allowed.add(referenceKey(head));
          return;
        }
      }
      if (node.kind === "group") return check(node.expression, guarded, local);
      if (node.kind === "sum" || node.kind === "product") {
        const fieldScope = node.kind === "product" ? new Set([...local, ...node.fields.map(({ label }) => label)]) : local;
        for (const field of node.fields) check(field.value, true, fieldScope);
      } else if (node.kind === "call" && node.callee.kind === "identifier" && !local.has(node.callee.name)) {
        const name = node.callee.name;
        if (["List", "Set", "Map", "Intersect", "Union"].includes(name)) {
          for (const argument of node.arguments) check(argument, guarded || (name !== "Intersect" && name !== "Union"), local);
        }
      }
    }
    check(declaration.body, false, new Set());
    if (dependencies.some((reference) => !allowed.has(referenceKey(reference)))) {
      return unsupported(declaration, "Named recursive descriptors need positive structural reference positions");
    }
    return allowed;
  }
  function expressionIdentity(root: CallArgument, env: Env, parameters: readonly string[], key: (value: Descriptor) => string): string {
    const closed = new Map<string, string>();
    const empty: Env = new Map();
    function linked(id: string, stack: readonly string[]): string {
      const current = stack.lastIndexOf(id);
      if (current >= 0) return `linked-backref:${stack.length - 1 - current}`;
      const declaration = declarations.get(id);
      if (!declaration) throw new OpaqueQuoteError();
      const earlier = stack.length === 0 ? closed.get(id) : undefined;
      if (earlier !== undefined) return earlier;
      const nested = [...stack, id];
      const names: string[] = [];
      const domains = declaration.parameters.map((parameter) => {
        const result = visit(parameter.domain, names, empty, nested);
        names.push(parameter.name.name);
        return result;
      });
      const annotation = declaration.result ? frameKey(declaration.result.kind, [visit(declaration.result.domain, names, empty, nested)]) : "";
      const body = visit(declaration.body, names, empty, nested);
      const cycle = [...(adjacency.get(id) ?? [])].some((target) => reaches(target, id));
      const result = !cycle && domains.length === 0 && !annotation ? body
        : frameKey(cycle ? "linked-recursive" : "linked-family", [frameKey("parameters", domains), annotation, body]);
      if (stack.length === 0) closed.set(id, result);
      return result;
    }
    function visit(node: CallArgument, bindings: readonly string[], captures: Env, stack: readonly string[]): string {
      return charge(node.span, () => encodeNode(node, bindings, captures, stack));
    }
    function encodeNode(node: CallArgument, bindings: readonly string[], captures: Env, stack: readonly string[]): string {
      const encode = (value: CallArgument, local: readonly string[]) => visit(value, local, captures, stack);
      const child = (value: CallArgument) => encode(value, bindings);
      if (node.kind === "identifier" || node.kind === "projection") {
        const head = node.kind === "identifier" ? node : node.base;
        if (head.kind === "identifier" && !bindings.includes(head.name) && !captures.has(head.name)) {
          const ref = references.get(referenceKey(head));
          if (ref && node.span.end.offset === ref.span.end.offset) return linked(ref.targetId, stack);
        }
      }
      switch (node.kind) {
        case "identifier": {
          const index = bindings.lastIndexOf(node.name);
          if (index >= 0) return `#${bindings.length - 1 - index}`;
          const captured = captures.get(node.name);
          if (captured) return frameKey("capture", [key("inspect" in captured ? captured.inspect([]) : captured)]);
          if (node.name === "Unit" || node.name === "Null") return frameKey("capture", [key(point(node.name === "Unit" ? unit : null))]);
          return frameKey("core", [node.name]);
        }
        case "group": return child(node.expression);
        case "integer": return frameKey("capture", [key(point(boundedInteger(node, BigInt(node.digits))))]);
        case "string": case "boolean": return frameKey("capture", [key(point(node.value))]);
        case "unit": case "null": return frameKey("capture", [key(point(node.kind === "unit" ? unit : null))]);
        case "binary": return frameKey("binary", [node.operator, child(node.left), child(node.right)]);
        case "unary": return frameKey("unary", [node.operator, child(node.operand)]);
        case "call": return frameKey("call", [child(node.callee), ...node.arguments.map(child)]);
        case "binder": return frameKey("binder", [String(node.parameters.length), encode(node.body, [...bindings, ...node.parameters.map(({ name }) => name)])]);
        case "projection": return frameKey("field", [child(node.base), node.label]);
        case "index": return frameKey("index", [child(node.base), child(node.index)]);
        case "let": return frameKey("let", [child(node.value), encode(node.body, [...bindings, node.name.name])]);
        case "if": return frameKey("if", [child(node.condition), child(node.consequent), child(node.alternative)]);
        case "record": case "product": case "sum": {
          const fields = [...node.fields].sort(({ label: a }, { label: b }) => a < b ? -1 : a > b ? 1 : 0);
          const local = node.kind === "product" ? [...bindings, ...fields.map(({ label }) => label)] : bindings;
          return frameKey(node.kind, fields.flatMap(({ label, value }) => [label, encode(value, local)]));
        }
        case "list": return frameKey("list", node.items.map(child));
        case "set": return frameKey("set", [...new Set(node.items.map(child))].sort());
        case "map": return frameKey("map", node.entries.map(({ key, value }) => frameKey("entry", [child(key), child(value)])).sort());
        case "match": {
          const cases = [...node.cases].sort(({ pattern: { tag: a } }, { pattern: { tag: b } }) => a < b ? -1 : a > b ? 1 : 0);
          return frameKey("match", [child(node.subject), ...cases.flatMap(({ pattern, body }) => [pattern.tag,
            pattern.payload ? "bind" : "ignore", encode(body, pattern.payload ? [...bindings, pattern.payload.name] : bindings)])]);
        }
        case "forall": case "exists": case "collect": {
          let local = bindings;
          const generators = node.bindings.map((binding) => {
            const source = encode(binding.source, local);
            if (binding.kind === "pattern-binding") {
              const { tag, payload } = binding.pattern;
              if (payload) local = [...local, payload.name];
              return frameKey(binding.kind, [tag, payload ? "bind" : "ignore", source]);
            }
            local = [...local, binding.name.name];
            return frameKey(binding.kind, [source]);
          });
          if (node.kind !== "collect") return frameKey(node.kind, [...generators, encode(node.body, local)]);
          return frameKey("collect", [frameKey("generators", generators), node.where ? encode(node.where, local) : "", node.yield.kind,
            ...(node.yield.kind === "map" ? [encode(node.yield.key, local)] : []), encode(node.yield.value, local)]);
        }
        case "recursive": return frameKey("recursive", [encode(node.body, [...bindings, node.name.name])]);
      }
    }
    return visit(root, parameters, env, []);
  }
  const strict = (origin: Origin | undefined): Origin | undefined => origin && { ...origin, strict: true };
  function descendant(plan: Plan, parent: Plan, label?: string): Plan {
    const origin = strict(parent.origin) ?? (label !== undefined ? parent.fieldOrigins?.get(label) : undefined);
    return origin ? { ...plan, origin } : plan;
  }
  function iterationOrigin(source: Plan, entryRecord = false): Provenance {
    const origin = strict(source.origin);
    if (entryRecord) return origin ? { fieldOrigins: new Map([["key", origin], ["value", origin]]) } : {};
    return { origin: origin ?? source.itemOrigin, fieldOrigins: source.itemFields };
  }
  const provenance = ({ origin, itemOrigin, itemFields, fieldOrigins }: Plan): Provenance => ({ origin, itemOrigin, itemFields, fieldOrigins });
  function budget<T>(node: Located, run: () => T): T {
    return charge(node.span, () => {
      try { return run(); } catch (error) {
        if (error instanceof OpaqueQuoteError) return stop("unsupported", error.message, node.span);
        if (error instanceof DuplicateMapKeyError) return stop("invalid-model", error.message, node.span);
        if (error instanceof PointKeyBudgetError) return stop("exhausted", error.message, node.span);
        throw error;
      }
    });
  }
  type FamilyCalls = Map<string, Extract<Descriptor,{kind:"point"}> | null>;
  let evaluatedCalls: Map<Family,FamilyCalls> | undefined;
  function attempt<T>(work: () => T, phase: "evaluation" | "contract" | "formation" = "evaluation"): Judgment<T> {
    const location = declarations.get(declarationId)?.span ?? span;
    return withBudget(location, () => {
      const previousCalls = evaluatedCalls;
      evaluatedCalls = phase === "formation" || prerequisiteObserver || options?.onAcceptedPrerequisite ? undefined : new Map();
      try {
        const evaluate = () => budget({ span: location }, work);
        if (phase === "formation") {
          // Static shape computations do not prove contracts. The resulting
          // plans evaluate labels again under the selected judgment.
          const previous = prerequisiteObserver;
          prerequisiteObserver = undefined;
          try { return evaluate(); } finally { prerequisiteObserver = previous; }
        }
        const observer = prerequisiteObserver ?? options?.onAcceptedPrerequisite;
        return observer || phase === "contract" ? withAnnotationPrerequisites(observer ?? (() => {}), evaluate, spec) : evaluate();
      } catch (error) {
        if (error instanceof SemanticStop) return error.diagnostic;
        return { kind: "execution-fault", reason: "Unexpected failure while evaluating the judgment or reading a host value", span: location };
      } finally { evaluatedCalls = previousCalls; }
    });
  }
  function plan(node: Located, bound: Bound, isPoint: boolean, comparable: boolean, run: Plan["evaluate"], element?: Shape["element"], fields?: Shape["fields"], key?: Shape, quoted?: DescriptorShape, universe?: bigint, ceiling?: bigint, sorts?: Shape["sorts"]): Plan {
    return { bound, point: isPoint, comparable, element, fields, key, quoted, universe, ceiling, sorts, evaluate: (env) => budget(node, () => run(env)) };
  }
  const literal = (node: Located, value: Point): Plan => ({ ...plan(node, sortOf(value)!, true, true, () => point(value)), ...(typeof value === "string" ? { staticString: value } : {}), staticPoint: value });
  function requirePoint(node: Located, part: Plan, sort?: PointSort): void {
    if (!part.point || (sort && part.bound !== sort && part.bound !== "Never")) invalid(node, `Expected ${sort ? `an ${sort}` : "a"} point`);
  }
  function requireTruth(node: Located, part: Plan): void {
    if (part.bound !== "Unit" && part.bound !== "Never") invalid(node, "Expected a Unit-bounded truth domain, not Boolean data or a general domain");
  }
  function extend(scope: ReadonlyMap<string, Plan>, name: string, value: Plan): ReadonlyMap<string, Plan> {
    return new Map([...scope, [name, value]]);
  }
  const notStatic = Symbol();
  const missingPartialArgument = Symbol();
  let checkingPartialAdmission = false;
  let formingConstant = false;
  function recordLayout(labels: Iterable<string>): Descriptor {
    return point(setPoint([listPoint([...labels].sort())]));
  }
  function projectDescriptor(value: Descriptor, path: InspectionPath): Descriptor {
    for (const label of path) {
      if (label === decodeStep) {
        const decoded = value.kind === "point" && value.value instanceof QuotedPoint && quotedDescriptors.get(value.value);
        if (!decoded) throw notStatic;
        value = decodeQuotation(decoded, scope, {span});
      } else if (label === recordLayoutStep) {
        if (value.kind !== "point") throw notStatic;
        value = value.value instanceof RecordPoint ? recordLayout(Object.keys(value.value.fields)) : point(setPoint([null]));
      } else if (label === pointAlternativesStep) {
        if (value.kind !== "point") throw notStatic;
        value = point(setPoint([value.value]));
      } else if (typeof label === "object" && "tag" in label) {
        if (value.kind !== "point" || !(value.value instanceof VariantPoint)) throw notStatic;
        if (value.value.tag !== label.tag) throw new OtherVariantTag(label);
        value = point(value.value.payload);
      } else if (typeof label === "object" && "members" in label) {
        if (value.kind !== "point" || !(value.value instanceof CollectionPoint) || value.value.sort !== "Set") throw notStatic;
        value = projectMembers(value.value.items.map((item) => () => projectDescriptor(point(item), label.members)));
      } else if (typeof label === "object") {
        if (value.kind !== "point") throw notStatic;
        const {index} = label;
        const item = value.value instanceof MapPoint ? value.value.get(index)
          : value.value instanceof CollectionPoint && value.value.sort === "List" && typeof index === "bigint" && index >= 0n && index < BigInt(value.value.items.length)
            ? value.value.items[Number(index)] : undefined;
        if (item === undefined) throw notStatic;
        value = point(item);
      } else {
        if (value.kind !== "point" || !(value.value instanceof RecordPoint) || !Object.hasOwn(value.value.fields, label)) throw notStatic;
        value = point(value.value.fields[label]);
      }
    }
    return value;
  }
  // A member projection is a lower bound, never a complete set or evidence.
  function projectMembers(items: Iterable<() => Descriptor>): Descriptor {
    const known: Point[] = [];
    for (const inspect of items) {
      try {
        const item = inspect();
        if (item.kind === "point") known.push(item.value);
      } catch (error) { if (error !== notStatic) throw error; }
    }
    return point(setPoint(known));
  }
  function isMemberInspection(path: InspectionPath): boolean {
    const last = path[path.length - 1];
    return typeof last === "object" && "members" in last;
  }
  function sharedInspection(alternatives: Iterable<() => Descriptor>, path: InspectionPath): Descriptor {
    let common: Extract<Descriptor, {kind: "point"}> | undefined;
    let excluded: OtherVariantTag | undefined;
    for (const inspect of alternatives) {
      let result: Descriptor;
      try { result = inspect(); }
      catch (error) {
        if (!(error instanceof OtherVariantTag) || !path.includes(error.step)) throw error;
        excluded = error;
        continue;
      }
      if (result.kind !== "point") throw notStatic;
      const query = path[path.length - 1];
      const upperBound = query === recordLayoutStep || query === pointAlternativesStep;
      if (common && (upperBound || isMemberInspection(path))) {
        const left = common.value, right = result.value;
        if (!(left instanceof CollectionPoint) || left.sort !== "Set" || !(right instanceof CollectionPoint) || right.sort !== "Set") throw notStatic;
        // Alternative points/layouts are upper bounds, whereas guaranteed
        // members are a lower bound. Their joins have opposite directions.
        const keys = upperBound ? undefined : new Set(right.items.map(pointKey));
        const joined = setPoint(keys ? left.items.filter((item) => keys.has(pointKey(item))) : [...left.items, ...right.items]);
        if (query === pointAlternativesStep && joined.items.length > maxPointAlternatives) throw notStatic;
        common = { kind:"point", value:joined };
      } else {
        if (common && !pointsEqual(common.value, result.value)) throw notStatic;
        common = result;
      }
    }
    if (!common) throw excluded ?? notStatic;
    return common;
  }
  function composePointAlternatives(parts: Iterable<Plan>, env: Env, construct: (values: Point[]) => Point): Descriptor {
    // Cartesian products intentionally over-approximate dependencies between
    // fields. Give up rather than dropping a possibly compatible result.
    let rows: Point[][] = [[]];
    let dimensions = 0;
    for (const part of parts) {
      if (++dimensions > 64) throw notStatic;
      const options = inspectAt(part, env, [pointAlternativesStep]);
      if (options.kind !== "point" || !(options.value instanceof CollectionPoint) || options.value.sort !== "Set") throw notStatic;
      if (rows.length * options.value.items.length > maxPointAlternatives) throw notStatic;
      const values = options.value.items;
      rows = rows.flatMap((row) => values.map((value) => [...row, value]));
    }
    return point(setPoint(rows.map(construct)));
  }
  function computedPoint(node: Located, bound: Bound, operands: readonly Plan[], compute: (inputs: Descriptor[]) => Point, element?: Shape): Plan {
    const result = plan(node, bound, true, true, (env) => point(compute(operands.map((operand) => operand.evaluate(env)))), element);
    return { ...result, inspectPath: (env, path) => path[0] === pointAlternativesStep
      ? composePointAlternatives(operands, env, (values) => compute(values.map(point)))
      : projectDescriptor(result.evaluate(env), path) };
  }
  function inspectAt(value: Plan, env: Env, path: InspectionPath): Descriptor {
    return charge(undefined, () => {
      if (path.length === 1 && path[0] === recordLayoutStep && value.point && possibleSorts(value)?.every((sort) => sort !== "Record")) {
        return point(setPoint([null])); // A known non-record alternative, not an unknown layout.
      }
      return value.inspectPath ? value.inspectPath(env, path) : projectDescriptor(value.evaluate(env), path);
    });
  }
  function inspectedBinding(value: Plan, env: Env): InspectedBinding {
    return { inspect: (path) => inspectAt(value, env, path) };
  }
  function fixedPoint<T>(candidate: Plan, read: (value: Point) => T | undefined): T | undefined {
    const previous = formingConstant;
    formingConstant = true;
    try {
      if (candidate.staticPoint !== undefined) return read(candidate.staticPoint);
      if (candidate.staticString !== undefined) return read(candidate.staticString);
      const value = candidate.evaluate(new Map());
      return value.kind === "point" ? read(value.value) : undefined;
    } catch (error) {
      // This optional rank metadata does not make an otherwise valid judgment
      // fail just because a key requires a value, carrier, or opaque identity.
      if (error !== notStatic && !(error instanceof SemanticStop || error instanceof OpaqueQuoteError || error instanceof PointKeyBudgetError)) throw error;
      return undefined;
    } finally { formingConstant = previous; }
  }
  function staticLabel(node: Located, label: Plan): string {
    if (label.staticString !== undefined) return label.staticString;
    const previous = formingConstant;
    formingConstant = true;
    try {
      const value = label.evaluate(new Map());
      if (value.kind === "point" && typeof value.value === "string") return value.value;
    } catch (error) {
      if (error !== notStatic && !(error instanceof SemanticStop && error.diagnostic.kind !== "exhausted" && error.diagnostic.kind !== "execution-fault")) throw error;
    } finally { formingConstant = previous; }
    return invalid(node, "Expected a statically known string label independent of scope and arguments");
  }
  function slot(node: Located, name: string, bound: Bound, isPoint = true, comparable = true, element?: Shape["element"], fields?: Shape["fields"], key?: Shape, quoted?: DescriptorShape, universe?: bigint, ceiling?: bigint, sorts?: Shape["sorts"]): Plan {
    function lookup(env: Env, path: InspectionPath): Descriptor {
      const value = env.get(name);
      if (value) return "inspect" in value ? value.inspect(path) : projectDescriptor(value, path);
      if (formingConstant) throw notStatic;
      if (checkingPartialAdmission) throw missingPartialArgument;
      return invalid(node, `Missing binding ${JSON.stringify(name)}`);
    }
    return { ...plan(node, bound, isPoint, comparable, (env) => lookup(env, []), element, fields, key, quoted, universe, ceiling, sorts),
      inspectPath: lookup };
  }
  class MissingContext extends Error {
    constructor(readonly node: Located, readonly tag: string) { super(tag); }
  }
  let collectingContext = false;
  function letExpression(node: Extract<Expression, { kind: "let" }>, scope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    const { name } = node.name;
    const bind = (value: Plan) => ({ ...slot(node, name, value.bound, value.point, value.comparable, value.element, value.fields,
      value.key, value.quoted, value.universe, value.ceiling, value.sorts), ...provenance(value), staticString: value.staticString, staticPoint: value.staticPoint, rank: value.rank });
    let initial: Plan | undefined;
    let missing: MissingContext | undefined;
    const previous = collectingContext;
    collectingContext = true;
    try { initial = form(node.value, scope); }
    catch (error) { if (!(error instanceof MissingContext)) throw error; missing = error; }
    finally { collectingContext = previous; }
    function unresolved(): never {
      if (collectingContext) throw missing!;
      return invalid(missing!.node, `Cannot infer constructor ${JSON.stringify(missing!.tag)}; supply an expected sum or use Variant`);
    }
    const local = initial ? bind(initial) : { ...slot(node, name, "Dynamic"), resolveContext(context?: Shape) {
      if (!initial) {
        if (!context) return unresolved();
        initial = form(node.value, scope, context);
      } else if (context && !preservesShape(context, initial)) {
        return invalid(node.name, `Incompatible contexts for binding ${JSON.stringify(name)}; use Variant with an explicit label`);
      }
      return bind(initial);
    } };
    const body = form(node.body, extend(scope, name, local), expected);
    const initializer = initial ?? unresolved();
    return { ...plan(node, body.bound, body.point, body.comparable, (env) => body.evaluate(new Map([...env, [name, initializer.evaluate(env)]])),
      body.element, body.fields, body.key, body.quoted, body.universe, body.ceiling, body.sorts), ...provenance(body), staticString: body.staticString, staticPoint: body.staticPoint, rank: body.rank,
      inspectPath: (env, path) => inspectAt(body, new Map([...env, [name, inspectedBinding(initializer, env)]]), path) };
  }
  function siblingBranches(yes: Expression, no: Expression, scope: ReadonlyMap<string, Plan>, expected?: Shape): [Plan, Plan] {
    if (expected) return [form(yes, scope, expected), form(no, scope, expected)];
    const previous = collectingContext;
    collectingContext = true;
    let left: Plan | undefined, right: Plan | undefined, missing: MissingContext | undefined;
    const formBranch = (branch: Expression): Plan | undefined => {
      try { return form(branch, scope); }
      catch (error) { if (!(error instanceof MissingContext)) throw error; missing = error; }
    };
    try { left = formBranch(yes); right = formBranch(no); }
    finally { collectingContext = previous; }
    if (!left && !right) {
      if (previous) throw missing!;
      return invalid(missing!.node, `Cannot infer constructor ${JSON.stringify(missing!.tag)}; supply an expected sum or use Variant`);
    }
    return [left ?? form(yes, scope, right), right ?? form(no, scope, left)];
  }
  function form(node: Expression, scope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    return budget(node, () => {
      switch (node.kind) {
        case "identifier": return application(node, node, undefined, scope, expected);
        case "projection": {
          if (node.base.kind === "identifier" && !scope.has(node.base.name) && references.get(referenceKey(node.base))?.segments.length === 2) {
            return application(node, node, undefined, scope);
          }
          const base = form(node.base, scope);
          requirePoint(node.base, base, "Record");
          const field = base.fields?.get(node.label);
          if (!field) return invalid(node, `Record shape does not guarantee field ${JSON.stringify(node.label)}`);
          return descendant({ ...plan(node, field.bound, true, true, (env) => {
            const value = actual(node.base, base.evaluate(env));
            if (!(value instanceof RecordPoint) || !Object.hasOwn(value.fields, node.label)) return invalid(node, "Expected the projected record field");
            return point(value.fields[node.label]);
          }, field.element, field.fields, field.key, field.quoted, field.universe, field.ceiling, field.sorts), staticString: field.staticString, rank: base.rank?.fields?.get(node.label),
            inspectPath: (env, path) => inspectAt(base, env, [node.label, ...path]) }, base, node.label);
        }
        case "index": {
          const base = form(node.base, scope), index = form(node.index, scope);
          requirePoint(node.base, base);
          requirePoint(node.index, index);
          if (base.bound !== "List" && base.bound !== "Map") return invalid(node.base, "Indexing needs a list or map point");
          if (base.bound === "List") requirePoint(node.index, index, "Int");
          else if (base.key && base.key.bound !== "Never" && !allowsSort(base.key, index)) return invalid(node.index, "Unexpected map key shape");
          const shape = base.element;
          if (!shape) return unsupported(node, "Indexing needs a known element shape");
          const positions = base.rank?.positions, keys = base.rank?.keys;
          const indexedRank = base.bound === "List" && positions
            ? fixedPoint(index, (value) => typeof value === "bigint" && value >= 0n && value <= BigInt(Number.MAX_SAFE_INTEGER)
              ? positions.get(Number(value)) : undefined)
            : base.bound === "Map" && keys ? fixedPoint(index, (value) => keys.get(pointKey(value))) : undefined;
          return descendant({ ...plan(node, shape.bound, true, true, (env) => {
            const value = actual(node.base, base.evaluate(env));
            const key = actual(node.index, index.evaluate(env));
            const item = value instanceof MapPoint ? value.get(key)
              : value instanceof CollectionPoint && typeof key === "bigint" && key >= 0n && key < BigInt(value.items.length) ? value.items[Number(key)] : undefined;
            return item === undefined ? undefinedAt(node, "Missing map key or list index") : point(item);
          }, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts), staticString: shape.staticString, rank: indexedRank ?? base.rank?.element,
            inspectPath: (env, path) => inspectAt(base, env, [{index:actual(node.index, inspectAt(index, env, []))}, ...path]) }, base);
        }
        case "call": return application(node, node.callee, node.arguments, scope, expected);
        case "group": return form(node.expression, scope, expected);
        case "integer":
          if (node.digits.length > 1234) return stop("exhausted", "Integer literal exceeds the bit budget", node.span);
          return literal(node, boundedInteger(node, BigInt(node.digits)));
        case "string": case "boolean": return literal(node, node.value);
        case "unit": return literal(node, unit);
        case "null": return literal(node, null);
        case "let": return letExpression(node, scope, expected);
        case "if": {
          const test = form(node.condition, scope);
          const [yes, no] = siblingBranches(node.consequent, node.alternative, scope, expected);
          requireTruth(node.condition, test);
          const shape = alternatives(yes, no);
          return { ...plan(node, shape.bound, yes.point && no.point, yes.comparable && no.comparable,
            (env) => (member(unit, test.evaluate(env)) ? yes : no).evaluate(env), shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts),
            staticString: shape.staticString, rank: commonRank([yes.rank, no.rank]),
            inspectPath: (env, path) => {
              let branch: Plan;
              try { branch = member(unit, test.evaluate(env)) ? yes : no; }
              catch (error) {
                if (error !== notStatic) throw error;
                return sharedInspection([() => inspectAt(yes, env, path), () => inspectAt(no, env, path)], path);
              }
              return inspectAt(branch, env, path);
            } };
        }
        case "unary": {
          const operand = form(node.operand, scope);
          if (node.operator === "not") {
            requireTruth(node.operand, operand);
            return plan(node, "Unit", false, true, (env) => truth(!member(unit, operand.evaluate(env))));
          }
          requirePoint(node.operand, operand, "Int");
          return plan(node, "Int", true, true, (env) => point(-integer(node, operand.evaluate(env))));
        }
        case "recursive": return recursive(node, scope);
        case "product": return product(node, scope);
        case "record": case "sum": {
          const fields = new Map(node.fields.map((field) => {
            const value = form(field.value, scope, node.kind === "record" && expected?.bound === "Record" ? expected.fields?.get(field.label) : undefined);
            if (node.kind === "record") requirePoint(field.value, value);
            return [field.label, value] as const;
          }));
          const aggregate = compositeRank(plan(node, node.kind === "sum" ? "Sum" : "Record", node.kind === "record", [...fields.values()].every((field) => field.comparable), (env) => {
            if (node.kind === "record") return point(new RecordPoint([...fields].map(([label, field]) => [label, actual(node, field.evaluate(env))])));
            return { kind: "domain", bound: "Sum", fields: new Map([...fields].map(([label, field]) => [label, field.evaluate(env)])) };
          }, undefined, fields, undefined, undefined, undefined, maximumLevel(fields.values())), fields.values(), node.kind === "record" ? {fields: labeledRanks(fields)} : undefined);
          if (node.kind === "sum") return aggregate;
          return { ...aggregate, inspectPath: (env, path) => {
            if (path[0] === recordLayoutStep) return recordLayout(fields.keys());
            if (path[0] === pointAlternativesStep) {
              const labels = [...fields.keys()];
              return composePointAlternatives(fields.values(), env, (values) => new RecordPoint(labels.map((label, index) => [label, values[index]])));
            }
            if (typeof path[0] !== "string") return projectDescriptor(aggregate.evaluate(env), path);
            const field = fields.get(path[0]);
            if (!field) throw notStatic;
            return inspectAt(field, env, path.slice(1));
          } };
        }
        case "map": {
          const entries = node.entries.map(({ key, value }) => {
            const k = form(key, scope, expected?.key), v = form(value, scope, expected?.element);
            requirePoint(key, k); requirePoint(value, v);
            return { k, v };
          });
          const keys = entries.reduce<Shape>((shape, { k }) => alternatives(shape, k), { bound: "Never" });
          const items = entries.reduce<Shape>((shape, { v }) => alternatives(shape, v), { bound: "Never" });
          const keyRanks = labeledRanks(entries.flatMap(({k,v}) => {
            const id = v.rank && fixedPoint(k, pointKey);
            return id === undefined ? [] : [[id, v] as const];
          }));
          const map = compositeRank(plan(node, "Map", true, true, (env) => point(new MapPoint(entries.map(({ k, v }) =>
            [actual(node, k.evaluate(env)), actual(node, v.evaluate(env))]))), items, undefined, keys), entries.flatMap(({k,v}) => [k,v]), {element: commonRank(entries.map(({v}) => v.rank)), keys: keyRanks});
          return { ...map, inspectPath: (env, path) => {
            if (typeof path[0] !== "object" || !("index" in path[0])) return projectDescriptor(map.evaluate(env), path);
            for (const {k,v} of entries) {
              let key: Point;
              try { key = actual(node, inspectAt(k, env, [])); }
              catch (error) { if (error !== notStatic) throw error; continue; }
              if (pointsEqual(key, path[0].index)) return inspectAt(v, env, path.slice(1));
            }
            throw notStatic;
          } };
        }
        case "match": return match(node, scope, expected);
        case "list": case "set": {
          const items = node.items.map((item) => form(item, scope, expected?.element));
          for (const [index, item] of items.entries()) requirePoint(node.items[index], item);
          const element = items.reduce<Shape>(alternatives, { bound: "Never" });
          const sort = node.kind === "set" ? "Set" : "List";
          const collection = compositeRank(plan(node, sort, true, true, (env) => point(collectionPoint(node, sort,
            items.map((item) => actual(node, item.evaluate(env))))), element), items, {element: commonRank(items.map(({rank}) => rank)),
              ...(sort === "List" ? {length: items.length, positions: labeledRanks(items.entries())} : {})});
          if (sort === "Set") return { ...collection, inspectPath: (env, path) => {
            const step = path[0];
            if (step === pointAlternativesStep) return composePointAlternatives(items, env, (values) => setPoint(values));
            if (typeof step !== "object" || !("members" in step)) return projectDescriptor(collection.evaluate(env), path);
            return projectMembers(items.map((item) => () => inspectAt(item, env, step.members)));
          } };
          return { ...collection, inspectPath: (env, path) => {
            if (path[0] === pointAlternativesStep) return composePointAlternatives(items, env, (values) => listPoint(values));
            if (typeof path[0] !== "object" || !("index" in path[0])) return projectDescriptor(collection.evaluate(env), path);
            const index = path[0].index;
            if (typeof index !== "bigint" || index < 0n || index >= BigInt(items.length)) throw notStatic;
            return inspectAt(items[Number(index)], env, path.slice(1));
          } };
        }
        case "forall": case "exists": case "collect": return iterate(node, scope, expected);
        case "binary": return binary(node, scope, expected);
      }
    });
  }
  function recursive(node: Extract<Expression, { kind: "recursive" }>, scope: ReadonlyMap<string, Plan>): Plan {
    const { name } = node.name;
    function mentions(value: unknown): boolean {
      if (!value || typeof value !== "object") return false;
      if ("kind" in value && value.kind === "identifier" && "name" in value) return value.name === name;
      return Object.entries(value).some(([key, child]) => key !== "span" && key !== "labelSpan" && mentions(child));
    }
    let usesBinder = false;
    function check(expression: CallArgument, guarded: boolean, shadowed: boolean): void {
      if (shadowed) return;
      if (expression.kind === "identifier" && expression.name === name) {
        if (!guarded) invalid(expression, "Recursive reference must descend through a structural constructor");
        usesBinder = true;
        return;
      }
      if (expression.kind === "group") return check(expression.expression, guarded, false);
      if (expression.kind === "product" || expression.kind === "sum") {
        const hides = expression.kind === "product" && expression.fields.some((field) => field.label === name);
        for (const field of expression.fields) check(field.value, true, hides);
        return;
      }
      if (expression.kind === "recursive" && expression.name.name === name) return;
      if (expression.kind === "call" && expression.callee.kind === "identifier" && !scope.has(expression.callee.name)) {
        const intrinsic = expression.callee.name;
        if (["List", "Set", "Map", "Intersect", "Union"].includes(intrinsic)) {
          for (const arg of expression.arguments) check(arg, (intrinsic !== "Intersect" && intrinsic !== "Union") || guarded, false);
          return;
        }
      }
      if (mentions(expression)) return unsupported(expression, "Recursive occurrence outside supported positive structural positions");
    }
    check(node.body, false, false);
    const self = slot(node, name, "Recursive", false, true);
    const body = form(node.body, extend(scope, name, self));
    if (body.point) return invalid(node, "A recursive descriptor must describe a domain");
    if (!usesBinder) return body;
    return compositeRank(plan(node, body.bound, false, body.comparable, (env) => {
      let root: Descriptor | undefined;
      const unfold = recursiveDomain(node, body.bound, Symbol(), () => root ?? invalid(node, "Premature recursive descriptor observation"));
      root = body.evaluate(new Map([...env, [name, unfold]]));
      return unfold;
    }, body.element, body.fields, body.key), [body]);
  }
  function product(node: Extract<Expression, { kind: "product" }>, outer: ReadonlyMap<string, Plan>): Plan {
    class WaitingForField extends Error {}
    const fields = new Map<string, Plan>();
    const dependencies = new Map<string, Set<string>>();
    const pending = new Map(node.fields.map((field) => [field.label, field] as const));
    while (pending.size) {
      let resolved = false;
      for (const label of [...pending.keys()].sort()) {
        const field = pending.get(label)!;
        const required = new Set<string>();
        const scope = new Map(outer);
        for (const sibling of node.fields) {
          const shape: Shape = fields.get(sibling.label) ?? { bound: "Never" };
          scope.set(sibling.label, { ...slot(sibling, sibling.label, shape.bound, true, true, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, knownLevel(shape, true), shape.sorts),
            staticString: shape.staticString, fieldUse: () => { if (!fields.has(sibling.label)) throw new WaitingForField(); required.add(sibling.label); } });
        }
        try {
          const value = form(field.value, scope);
          if (required.size && knownLevel(value) === undefined) return unsupported(field, "Dependent product field needs a known universe bound");
          fields.set(label, value); dependencies.set(label, required); pending.delete(label); resolved = true;
        } catch (error) { if (!(error instanceof WaitingForField)) throw error; }
      }
      if (!resolved) return invalid(node, "Cyclic product field dependency");
    }
    const dependent = [...dependencies.values()].some((items) => items.size);
    return compositeRank(plan(node, "Record", false, [...fields.values()].every((field) => field.comparable), (env) => {
      const independent = new Map([...fields].filter(([label]) => !dependencies.get(label)!.size).map(([label, field]) => [label, field.evaluate(env)]));
      if (!dependent) return { kind: "domain", bound: "Record", fields: independent };
      const level = [...fields].reduce((level, [label, field]) => max(level, independent.has(label) ? descriptorLevel(independent.get(label)!) : knownLevel(field)!), 0n);
      return { kind: "domain", bound: "Record", level,
        identity: (key) => {
          const sorted = [...fields.keys()].sort();
          return frameKey("dependent-product", sorted.flatMap((label) => [label, independent.has(label) ? key(independent.get(label)!)
            : expressionIdentity(node.fields.find((field) => field.label === label)!.value, env, sorted, key)]));
        }, restriction: (candidate, requireCatalog) => {
        if (!(candidate instanceof RecordPoint)) return false;
        const local = new Map(env), observations = new Map<string, Truth>();
        let verdict: Truth = true;
        for (const [label, field] of fields) {
          const required = dependencies.get(label)!;
          const value = candidate.fields[label];
          const result = !Object.hasOwn(candidate.fields, label) ? false
            : [...required].every((dependency) => observations.get(dependency) === true)
              ? observeTruth(() => member(value, independent.get(label) ?? field.evaluate(local), requireCatalog)) : undefined;
          observations.set(label, result);
          verdict = and(verdict, result);
          if (result === true) local.set(label, point(value));
        }
        if (verdict === undefined) return undefinedAt(node, "Dependent product membership is undefined");
        return verdict;
      } };
    }, undefined, fields), fields.values());
  }
  function variantPlan(node: Located, tag: string, payload: Plan, checkLabel?: (env: Env) => void): Plan {
    const variant = compositeRank(plan(node, "Sum", true, true, (env) => {
      checkLabel?.(env);
      return point(new VariantPoint(tag, actual(node, payload.evaluate(env))));
    }, undefined, new Map([[tag, payload]])), [payload], {cases: new Map([[tag, payload.rank]])});
    return { ...variant, inspectPath: (env, path) => {
      const step = path[0];
      if (typeof step !== "object" || !("tag" in step)) return projectDescriptor(variant.evaluate(env), path);
      if (step.tag !== tag) throw new OtherVariantTag(step);
      return inspectAt(payload, env, path.slice(1));
    } };
  }
  function match(node: Extract<Expression, { kind: "match" }>, scope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    const subject = form(node.subject, scope);
    requirePoint(node.subject, subject, "Sum");
    if (!subject.fields) return unsupported(node.subject, "Match needs known variant payload shapes");
    const branches = new Map(node.cases.map((branch) => {
      const { tag, payload } = branch.pattern;
      const shape = subject.fields!.get(tag);
      if (!shape) return invalid(branch.pattern, `Unknown match tag ${JSON.stringify(tag)}`);
      const local = payload ? extend(scope, payload.name, descendant({ ...slot(payload, payload.name, shape.bound, true, true, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts), staticString: shape.staticString, rank: subject.rank?.cases?.get(tag) }, subject)) : scope;
      return [tag, { payload, body: form(branch.body, local, expected) }] as const;
    }));
    const bodies = [...branches.values()].map(({ body }) => body);
    const shape = bodies.reduce<Shape>(alternatives, { bound: "Never" });
    const cases = subject.rank?.cases;
    const reachable = [...branches].filter(([tag]) => !cases || cases.has(tag));
    function select(value: Point, env: Env) {
      if (!(value instanceof VariantPoint)) return invalid(node.subject, "Expected a variant point");
      const branch = branches.get(value.tag);
      if (!branch) return undefinedAt(node, "No matching variant case");
      return { body: branch.body, local: branch.payload ? new Map([...env, [branch.payload.name, point(value.payload)]]) : env };
    }
    return { ...plan(node, shape.bound, bodies.every((body) => body.point), bodies.every((body) => body.comparable), (env) => {
      const {body, local} = select(actual(node.subject, subject.evaluate(env)), env);
      return body.evaluate(local);
    }, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts),
      staticString: shape.staticString, rank: commonRank(reachable.map(([, {body}]) => body.rank)),
      inspectPath: (env, path) => {
        let value: Point;
        try { value = actual(node.subject, inspectAt(subject, env, [])); }
        catch (error) {
          if (error !== notStatic) throw error;
          // Join the arm results, not the unconditioned payloads. Each binder
          // sees only the subject alternatives tagged for its own arm.
          return sharedInspection(reachable.map(([tag, {body, payload}]) => () => {
            const local = new Map(env);
            const step: PayloadStep = {tag};
            if (payload) local.set(payload.name, { inspect: (path) => inspectAt(subject, env, [step, ...path]) });
            try { return inspectAt(body, local, path); }
            catch (error) {
              if (error instanceof OtherVariantTag && error.step === step) throw notStatic;
              throw error;
            }
          }), path);
        }
        const {body, local} = select(value, env);
        return inspectAt(body, local, path);
      } };
  }
  let validatedScope: EvaluationScope | undefined;
  function completeScope(node: Located): EvaluationScope {
    if (formingConstant) throw notStatic;
    if (validatedScope) return validatedScope;
    if (!scope?.carrier) return stop("incomplete", "Complete scoped enumeration requires an explicit finite carrier", node.span);
    if (!(scope.carrier instanceof CollectionPoint) || scope.carrier.sort !== "Set") return invalid(node, "Expected an explicit set carrier");
    if (scope.completeness === "incomplete") return stop("incomplete", "The declared carrier is incomplete", node.span);
    if (scope.provenance !== undefined && (typeof scope.provenance !== "string" || !scope.provenance.trim())) return invalid(node, "Expected nonempty scope provenance");
    try { scopeCompleteness(scope); checkedCatalogs(scope); } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      return invalid(node, error.message);
    }
    return validatedScope = scope;
  }
  function scopedCarrier(node: Located, ...descriptors: readonly Descriptor[]) {
    const scope = completeScope(node);
    const levels = new Set(scope.quoteCatalogs?.map(({universe}) => universe));
    const requireCatalog: RequireCatalog = (level) => {
      if (!levels.has(level)) stop("incomplete", `Missing quote catalog for universe level ${level}`, node.span);
    };
    const seen = new Set<Descriptor>(), recursive = new Set<symbol>();
    function check(descriptor: Descriptor): void {
      if (descriptor.kind === "point" || seen.has(descriptor)) return;
      seen.add(descriptor);
      charge(node.span, () => {
        if (descriptor.universe !== undefined) requireCatalog(descriptor.universe);
        if (descriptor.recursive && !recursive.has(descriptor.recursive.id)) {
          const {id, resolve} = descriptor.recursive;
          recursive.add(id);
          try { check(resolve()); } finally { recursive.delete(id); }
        }
        for (const part of [descriptor.catalogBase, descriptor.element, descriptor.key, ...(descriptor.fields?.values() ?? []), ...(descriptor.parts ?? [])]) {
          if (part !== undefined) check(part);
        }
      });
    }
    for (const descriptor of descriptors) check(descriptor);
    return { scope, requireCatalog };
  }
  function enumerate(node: Located, descriptor: Descriptor): readonly Point[] {
    const values: Point[] = [];
    let incomplete = false;
    const {scope, requireCatalog} = scopedCarrier(node, descriptor);
    for (const candidate of scope.carrier.items) {
      const observation = observeTruth(() => member(candidate, descriptor, requireCatalog));
      if (observation === undefined) incomplete = true;
      else if (observation) values.push(candidate);
    }
    if (incomplete) return stop("incomplete", "Cannot enumerate a complete carrier with undefined relevant membership", node.span);
    return values;
  }
  function iterate(node: Extract<Expression, { kind: "forall" | "exists" | "collect" }>, localScope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    const binders = node.bindings.map((binding: IterationBinding) => {
      const source = form(binding.source, localScope);
      const single = binding.kind === "pattern-binding" && source.bound === "Sum";
      if (binding.kind !== "domain-binding") {
        if (single) requirePoint(binding.source, source, "Sum");
        else if (source.bound === "Map") requirePoint(binding.source, source, "Map");
        else requireCollection(binding.source, source);
      }
      let element = binding.kind === "domain-binding" || single ? source : source.bound === "Map" ? source.key : source.element;
      if (!element) return unsupported(binding, "The collection needs a common element shape");
      let name: string | undefined, tag: string | undefined;
      if (binding.kind === "pattern-binding") {
        if (element.bound !== "Sum" || !element.fields) return unsupported(binding, "A generator pattern needs a known sum shape");
        tag = binding.pattern.tag;
        element = element.fields.get(tag);
        if (!element) return invalid(binding, `Unknown generator tag ${JSON.stringify(tag)}`);
        name = binding.pattern.payload?.name;
      } else name = binding.name.name;
      if (name) {
        const origin = binding.kind === "domain-binding" ? {} : iterationOrigin(source);
        localScope = extend(localScope, name, { ...slot(binding, name, element.bound, true, true, element.element, element.fields, element.key, element.quoted, element.universe, element.ceiling, element.sorts),
          ...(tag === undefined ? origin : { origin: strict(origin.origin) }), staticString: element.staticString });
      }
      return { source, name, tag, single, typed: binding.kind === "domain-binding" };
    });
    const traverse = (initial: Env, leaf: (local: Env) => void, undefinedBranch?: () => void) => {
      const visit = (index: number, local: Env): void => budget(node, () => {
        if (index === binders.length) return leaf(local);
        const { source, name, tag, single, typed } = binders[index];
        let values: readonly Point[];
        try {
          const descriptor = source.evaluate(local);
          if (typed) values = enumerate(node, descriptor);
          else {
            const value = actual(node, descriptor);
            values = single && value instanceof VariantPoint ? [value] : value instanceof MapPoint ? value.entries.map(([key]) => key)
              : value instanceof CollectionPoint ? value.items : invalid(node, "Expected a collection point");
          }
        } catch (error) {
          if (undefinedBranch && error instanceof SemanticStop && error.diagnostic.kind === "undefined") return undefinedBranch();
          throw error;
        }
        for (const value of values) {
          if (tag !== undefined && (!(value instanceof VariantPoint) || value.tag !== tag)) continue;
          const captured = tag !== undefined && value instanceof VariantPoint ? value.payload : value;
          visit(index + 1, name ? new Map([...local, [name, point(captured)]]) : local);
        }
      });
      visit(0, initial);
    };
    if (node.kind === "collect") {
      const filter = node.where && form(node.where, localScope);
      if (filter) requireTruth(node.where!, filter);
      const item = form(node.yield.value, localScope, expected?.element);
      requirePoint(node.yield.value, item);
      if (node.yield.kind === "map") {
        const key = form(node.yield.key, localScope, expected?.key);
        requirePoint(node.yield.key, key);
        return plan(node, "Map", true, true, (env) => {
          const entries: [Point, Point][] = [];
          traverse(env, (local) => {
            if (!filter || member(unit, filter.evaluate(local))) {
              if (entries.length >= 100_000) return stop("exhausted", "Map point size budget exhausted", node.span);
              entries.push([actual(node, key.evaluate(local)), actual(node, item.evaluate(local))]);
            }
          });
          return point(new MapPoint(entries));
        }, item, undefined, key);
      }
      const sort = node.yield.kind === "set" ? "Set" : "List";
      return plan(node, sort, true, true, (env) => {
        const items: Point[] = [];
        traverse(env, (local) => {
          if (!filter || member(unit, filter.evaluate(local))) {
            if (items.length >= 100_000) return stop("exhausted", "Collection point size budget exhausted", node.span);
            items.push(actual(node, item.evaluate(local)));
          }
        });
        return point(collectionPoint(node, sort, items));
      }, item);
    }
    const body = form(node.body, localScope);
    requireTruth(node.body, body);
    const quantified = plan(node, "Unit", false, true, (env) => {
      const all = node.kind === "forall";
      let verdict: Truth = all;
      traverse(env, (local) => {
        const holds = observeTruth(() => member(unit, body.evaluate(local)));
        verdict = all ? and(verdict, holds) : or(verdict, holds);
      }, () => { verdict = all ? and(verdict, undefined) : or(verdict, undefined); });
      return truthResult(node, verdict);
    });
    if (node.kind !== "forall" || !binders.every(({typed}) => typed)) return quantified;
    return {...quantified,checkUniversalAssignment(initial,values) {
      if (values.length !== binders.length) return invalid(node,"Expected one value for every universally bound variable");
      const local = new Map(initial);
      for (const [index,{source,name}] of binders.entries()) {
        const descriptor = source.evaluate(local);
        const value = values[index];
        const explicit = evaluationScope && scopedCarrier(node,descriptor);
        if (explicit && !explicit.scope.carrier.items.some(candidate=>pointsEqual(candidate,value)) ||
            !member(value,descriptor,explicit?.requireCatalog)) return {admitted:false,refuted:false};
        local.set(name!,point(value));
      }
      return {admitted:true,refuted:!member(unit,body.evaluate(local))};
    }};
  }
  function requireCollection(node: Located, part: Plan): void {
    if (!part.point || (part.bound !== "List" && part.bound !== "Set")) invalid(node, "Expected a finite collection point");
  }
  function binary(node: Extract<Expression, { kind: "binary" }>, scope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    const { operator: op } = node;
    const context = (op === "++" && expected?.bound === "List") || (["union", "intersection", "difference"].includes(op) && expected?.bound === "Set") ? expected : undefined;
    const left = form(node.left, scope, context), right = form(node.right, scope, context);
    switch (op) {
      case "+": case "-": case "*": case "<": case "<=": case ">": case ">=": {
        requirePoint(node.left, left, "Int");
        requirePoint(node.right, right, "Int");
        if (op === "+" || op === "-" || op === "*") return computedPoint(node, "Int", [left, right], ([l, r]) => {
          const a = integer(node, l), b = integer(node, r);
          return boundedInteger(node, op === "+" ? a + b : op === "-" ? a - b : a * b);
        });
        return plan(node, "Unit", false, true, (env) => {
          const a = integer(node, left.evaluate(env)), b = integer(node, right.evaluate(env));
          return truth(op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b);
        });
      }
      case "in": case "not in":
        requirePoint(node.left, left);
        if (right.bound === "Map") requirePoint(node.right, right, "Map");
        else requireCollection(node.right, right);
        return plan(node, "Unit", false, true, (env) => {
          const needle = actual(node, left.evaluate(env));
          const source = actual(node.right, right.evaluate(env));
          const found = source instanceof MapPoint ? source.has(needle) : source instanceof CollectionPoint && source.items.some((item) => pointsEqual(item, needle));
          return truth(found === (op === "in"));
        });
      case "union": case "intersection": case "difference": {
        requirePoint(node.left, left, "Set");
        requirePoint(node.right, right, "Set");
        const element = op === "union" ? joinElements(left, right) : left.element;
        function combine(a: readonly Point[], b: readonly Point[]): readonly Point[] {
          if (op === "union") return [...a, ...b];
          const keys = new Set(b.map(pointKey));
          return a.filter((item) => keys.has(pointKey(item)) === (op === "intersection"));
        }
        const combined = computedPoint(node, "Set", [left, right], ([a, b]) =>
          collectionPoint(node, "Set", combine(collection(node, a).items, collection(node, b).items)), element);
        return { ...combined, inspectPath: (env, path) => {
          const step = path[0];
          if (typeof step !== "object" || !("members" in step)) return inspectAt(combined, env, path);
          function lowerBound(operand: Plan, memberPath: InspectionPath): readonly Point[] {
            try {
              const result = inspectAt(operand, env, memberPath);
              if (result.kind === "point" && result.value instanceof CollectionPoint && result.value.sort === "Set") return result.value.items;
            } catch (error) { if (error !== notStatic) throw error; }
            return [];
          }
          if (op === "union") return point(setPoint(combine(lowerBound(left, path), lowerBound(right, path))));
          // Filtering uses complete member identities, never projected coordinates.
          const wholeMembers = [{members: []}];
          const a = lowerBound(left, wholeMembers);
          if (!a.length) return point(setPoint([]));
          // A lower bound on the right is valid for intersection, not for subtraction.
          const b = op === "intersection" ? lowerBound(right, wholeMembers) : collection(node, inspectAt(right, env, [])).items;
          return projectMembers(combine(a, b).map((item) => () => projectDescriptor(point(item), step.members)));
        } };
      }
      case "++":
        if (left.bound === "List" && right.bound === "List") {
          requirePoint(node.left, left, "List");
          requirePoint(node.right, right, "List");
          const element = joinElements(left, right);
          const leftLength = left.rank?.length, rightLength = right.rank?.length;
          const positions = new Map(left.rank?.positions);
          if (leftLength !== undefined) for (const [position, rank] of right.rank?.positions ?? []) positions.set(leftLength + position, rank);
          const concatenated = compositeRank(plan(node, "List", true, true, (env) => point(collectionPoint(node, "List", [
            ...collection(node, left.evaluate(env)).items, ...collection(node, right.evaluate(env)).items,
          ])), element), [left, right], {element: commonRank([left.rank?.element, right.rank?.element]), positions,
            length: leftLength === undefined || rightLength === undefined ? undefined : leftLength + rightLength});
          return { ...concatenated, inspectPath: (env, path) => {
            if (typeof path[0] !== "object" || !("index" in path[0])) return projectDescriptor(concatenated.evaluate(env), path);
            const index = path[0].index;
            if (typeof index !== "bigint" || index < 0n) throw notStatic;
            const split = BigInt(leftLength ?? collection(node, left.evaluate(env)).items.length);
            return index < split ? inspectAt(left, env, path)
              : inspectAt(right, env, [{index:index - split}, ...path.slice(1)]);
          } };
        }
        requirePoint(node.left, left, "String");
        requirePoint(node.right, right, "String");
        const staticString = left.staticString !== undefined && right.staticString !== undefined && left.staticString.length + right.staticString.length <= 1_000_000
          ? left.staticString + right.staticString : undefined;
        return { ...plan(node, "String", true, true, (env) => {
          const result = String(actual(node, left.evaluate(env))) + String(actual(node, right.evaluate(env)));
          if (result.length > 1_000_000) return stop("exhausted", "String size budget exhausted", node.span);
          return point(result);
        }), staticString };
      case "and": case "or": case "implies": case "iff":
        requireTruth(node.left, left);
        requireTruth(node.right, right);
        return plan(node, "Unit", false, true, (env) => {
          const a = observeTruth(() => member(unit, left.evaluate(env))), b = observeTruth(() => member(unit, right.evaluate(env)));
          return truthResult(node, op === "and" ? and(a, b) : op === "or" ? or(a, b) : op === "implies" ? or(not(a), b) : and(or(not(a), b), or(not(b), a)));
        });
      case "belongs to": case "not belongs to":
        requirePoint(node.left, left);
        return plan(node, "Unit", false, true, (env) => truth(member(actual(node, left.evaluate(env)), right.evaluate(env)) === (op === "belongs to")));
      case "=": case "!=":
        if (!left.comparable || !right.comparable) return unsupported(node, "Equality of captured descriptors is not implemented");
        return plan(node, "Unit", false, true, (env) => {
          const a = left.evaluate(env), b = right.evaluate(env);
          const equal = sameDomain(a, b);
          return truth(equal === (op === "="));
        });
      }
  }
  function application(node: Expression, calleeExpression: Expression, arguments_: readonly CallArgument[] | undefined, scope: ReadonlyMap<string, Plan>, expected?: Shape): Plan {
    const head = calleeExpression.kind === "projection" ? calleeExpression.base : calleeExpression;
    if (head.kind !== "identifier") return unsupported(node, "Scalar semantics need a named family or descriptor");
    const { name } = head;
    const local = scope.get(name);
    if (arguments_ && calleeExpression.kind === "identifier") {
      const shape = expected?.bound === "Sum" ? expected.fields?.get(name) : undefined;
      if (shape) {
        if (local || isCoreName(name) || references.has(referenceKey(head))) return invalid(head, `Ambiguous constructor or declaration ${JSON.stringify(name)}; use Variant`);
        if (arguments_.length !== 1 || arguments_[0].kind === "binder") return invalid(node, "A sum constructor requires one payload point");
        const payload = form(arguments_[0], scope, shape);
        requirePoint(arguments_[0], payload);
        if (shape.bound !== "Recursive" && !allowsSort(shape, payload)) return invalid(arguments_[0], "Unexpected sum payload shape");
        return variantPlan(node, name, payload);
      }
      if (constructorCandidates.has(referenceKey(head))) {
        if (!expected && collectingContext) throw new MissingContext(head, name);
        return invalid(head, `No expected sum with constructor ${JSON.stringify(name)}; use Variant with an explicit label`);
      }
    }
    local?.fieldUse?.();
    if (local) return calleeExpression.kind === "identifier" && !arguments_ ? local.resolveContext?.(expected) ?? local : unsupported(node, "Scalar bindings cannot be projected or invoked");
    const resolved = references.get(referenceKey(head));
    const qualified = calleeExpression.kind === "projection";
    if (qualified !== (resolved?.segments.length === 2) || (qualified && resolved!.span.end.offset !== calleeExpression.span.end.offset)) {
      return unsupported(node, "Executable semantics do not cover projection");
    }
    const link = resolved;
    const args = arguments_ ?? [];
    const argument = (arg: CallArgument, context?: Shape) => arg.kind === "binder" ? invalid(arg, "Expected a descriptor expression, not a binder") : form(arg, scope, context);
    if (link) {
      const target = declarations.get(link.targetId) ?? invalid(node, "Unresolved declaration identity");
      if (args.length !== target.parameters.length) return invalid(node, `Expected ${target.parameters.length} arguments to ${name}`);
      let actuals: Plan[];
      if (!args.some(hasContextualCall) && ![...scope.values()].some((value) => value.resolveContext)) actuals = args.map((arg) => argument(arg));
      else {
        const existing = frames.get(target.id);
        if (existing) actuals = args.map((arg, index) => argument(arg, existing.formals[index].domain));
        else {
          if (active.has(target.id)) return invalid(node, "Contextual argument requires a formed parameter signature");
          // Parameter domains only see earlier parameters. Compute each expected shape
          // using the quote information supplied by arguments already formed.
          let headerScope: ReadonlyMap<string, Plan> = new Map();
          actuals = [];
          const outer = self;
          active.add(target.id);
          try {
            for (const [index, parameter] of target.parameters.entries()) {
              self = undefined;
              const domain = form(parameter.domain, headerScope);
              self = outer;
              const supplied = argument(args[index], domain);
              actuals.push(supplied);
              headerScope = parameterScope(headerScope, parameter, domain, supplied.quoted);
            }
          } finally { self = outer; active.delete(target.id); }
        }
      }
      const caller = self;
      const recurring = caller && reaches(target.id, caller.id);
      if (recurring && caller.guarded?.has(referenceKey(head))) {
        if (target.parameters.length || target.result) return invalid(node, "A recursive descriptor cannot invoke a point family");
        const frame = frames.get(target.id);
        const formed = frame ? undefined : family(target);
        const id = marker(target.id);
        const resolve = () => {
          const reference = formed ?? frame?.ready() ?? invalid(node, "Recursive descriptor was not formed");
          const root = reference.body.evaluate(new Map());
          return root.kind === "domain" && root.recursive?.id === id ? root.recursive.resolve() : root;
        };
        return plan(node, "Recursive", false, true, () => recursiveDomain(node, "Recursive", id, resolve));
      }
      if (active.has(target.id) || recurring) {
        if (!recurring) return invalid(node, "Recursive call cannot occur in a dependency signature");
        recordRecursion(caller.id, target.id, node, actuals);
        const existing = frames.get(target.id);
        const types = actuals.map((arg) => arg.quoted);
        const formed = active.has(target.id) ? undefined : family(target, types);
        const recursive = existing ?? (formed && { id: target.id, key: familyKey(target.id, types), types: unspecialized.has(target.id) ? [] : types, formals: formed.formals, result: formed.result, annotationKind: formed.annotationKind, ready: () => formed });
        if (!recursive) return invalid(node, "Recursive call cannot occur in an unformed dependency signature");
        for (const [index, specialized] of recursive.types.entries()) {
          if (specialized && shapeKey(specialized) !== shapeKey(types[index])) {
            unspecialized.add(target.id);
            throw eraseSpecialization;
          }
        }
        for (const [index, actual] of actuals.entries()) {
          requirePoint(args[index], actual);
          if (actual.bound !== "Recursive" && !allowsSort(recursive.formals[index].domain, actual)) return invalid(args[index], "Invalid recursive argument shape");
        }
        const premise = recursive.annotationKind === "point" ? recursive.result : undefined;
        const shape: DescriptorShape = premise ? { ...premise, point: true } : inferred.get(recursive.key) ?? bottom;
        return plan(node, shape.bound, shape.point, shape.comparable, (env) => {
          const callee = recursive.ready() ?? invalid(node, "Recursive family was not formed");
          const values = actuals.map((argument) => actual(node, argument.evaluate(env)));
          const admitted = admit(callee, values) ?? invalid(node, "Inadmissible recursive family argument");
          const answer = callee.body.evaluate(admitted);
          const observer = prerequisiteObserver;
          if (premise && observer) {
            const revision = premiseRevision ??= specificationRevision(spec);
            const selected = currentPrerequisiteModel;
            // An evaluator captured by a quotation cannot authorize premises
            // for a different linked snapshot, even after paths and IDs move.
            if (selected && selected.spec !== spec && selected.revision() !== revision) {
              return stop("incomplete", `Stale point annotation prerequisite for ${target.id}`, node.span);
            }
            // Verification validates this concrete, structurally smaller call.
            // Plain descriptor computation does not evaluate the annotation.
            if (answer.kind !== "point" || !observeTruth(() => member(answer.value, premise.evaluate(admitted)))) {
              return stop("incomplete", `Unaccepted point annotation prerequisite for ${target.id}`, node.span);
            }
            observer({ declarationId: target.id, specificationRevision: revision, kind: "point", arguments: values.map(pointKey) });
          }
          return answer;
        }, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts);
      }
      // Forward rank evidence through ordinary calls, but never specialize a
      // recursive family on changing argument ranks. Its existing fixed point
      // uses the generic parameter domains and termination analysis.
      const recursiveTarget = [...(adjacency.get(target.id) ?? [])].some((id) => reaches(id, target.id));
      const ranks = recursiveTarget ? [] : actuals.map(({rank}) => rank);
      const callee = family(target, actuals.map((value) => value.quoted), ranks);
      actuals.forEach((value, index) => {
        requirePoint(args[index], value);
        const bound = callee.formals[index].domain.bound;
        if (bound !== "Never" && !allowsSort(callee.formals[index].domain, value)) invalid(args[index], `Expected an argument of sort ${bound}`);
      });
      return { ...plan(node, callee.body.bound, callee.body.point, callee.body.comparable, (env) => {
        const values = actuals.map((value) => actual(node, value.evaluate(env)));
        return evaluateFamilyCall(callee, values, node);
      }, callee.body.element, callee.body.fields, callee.body.key, callee.body.quoted, callee.body.universe, callee.body.ceiling, callee.body.sorts), staticString: callee.body.staticString, staticPoint: callee.body.staticPoint, rank: callee.body.rank,
        inspectPath: recursiveTarget ? undefined : (env, path) => inspectAt(callee.body,
          new Map(callee.formals.map(({name}, index) => [name, inspectedBinding(actuals[index], env)])), path) };
    }
    if (primitive.has(name)) {
      if (arguments_) return invalid(node, `${name} is not a family`);
      if (name === "Unit" || name === "Null") return literal(node, name === "Unit" ? unit : null);
      return plan(node, name as Bound, false, true, () => domain(name as Bound));
    }
    if (/^U[₀-₉]+$/.test(name)) {
      if (!/^U(?:₀|[₁-₉][₀-₉]*)$/.test(name)) return invalid(node, "Universe index must use canonical subscript digits");
      if (name.length > 1235) return stop("exhausted", "Universe level exceeds the integer budget", node.span);
      if (arguments_) return invalid(node, "A universe is not a family");
      const universe = boundedInteger(node, BigInt(Array.from(name.slice(1), (digit) => digit.charCodeAt(0) - 0x2080).join("")));
      return { ...plan(node, "Quote", false, true, () => ({ kind: "domain", bound: "Quote", universe }), undefined, undefined, undefined, undefined, universe), rank: {minimum: universe + 1n} };
    }
    if (name === "Quote" || name === "El") {
      if (args.length !== 1) return invalid(node, `${name} requires one argument`);
      const input = argument(args[0]);
      if (name === "Quote") {
        const code = plan(node, "Quote", true, input.comparable,
          (env) => point(quoteDescriptor(input.evaluate(env), input, evaluationScope)), undefined, undefined, undefined, input);
        return { ...code, rank: { minimum: (input.rank?.minimum ?? 0n) + 1n, decoded: input.rank },
          inspectPath: (env, path) => path[0] === decodeStep ? inspectAt(input, env, path.slice(1)) : projectDescriptor(code.evaluate(env), path) };
      }
      requirePoint(args[0], input, "Quote");
      const rankLimit = input.universe ?? (input.ceiling !== undefined && input.ceiling > 0n ? input.ceiling - 1n : undefined);
      const shape = input.quoted ?? (rankLimit !== undefined ? { bound: "Dynamic" as const, point: false, comparable: true, ceiling: rankLimit } : undefined);
      if (!shape) return unsupported(node, "El requires a statically known quoted descriptor shape or universe bound");
      const quotedMinimum = input.rank?.minimum ?? 0n;
      const decoded = input.rank?.decoded ?? shape.rank;
      const rank = quotedMinimum > 0n
        ? { ...decoded, minimum: max(quotedMinimum - 1n, decoded?.minimum ?? 0n) }
        : decoded;
      return { ...plan(node, shape.bound, shape.point, shape.comparable, (env) => {
        const value = actual(node, input.evaluate(env));
        const quote = value instanceof QuotedPoint && quotedDescriptors.get(value);
        return quote ? decodeQuotation(quote, evaluationScope, node) : invalid(node, "Expected a quoted descriptor");
      }, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts), staticString: shape.staticString, rank, inspectPath: (env, path) => inspectAt(input, env, [decodeStep, ...path]) };
    }
    if (name === "Intersect" || name === "Union" || name === "Difference") {
      if (!args.length || (name === "Difference" && args.length !== 2)) return invalid(node, `${name} has invalid descriptor arity`);
      const operands = args.map((arg) => argument(arg));
      if (operands.length === 1) return operands[0];
      const shape = name === "Difference" ? operands[0] : name === "Intersect" ? operands.reduce<Shape>(intersectShape, operands[0])
        : operands.reduce<Shape>(alternatives, operands[0]);
      return compositeRank(plan(node, shape.bound, false, operands.every((operand) => operand.comparable), (env) => ({ kind: "domain", bound: shape.bound,
        parts: operands.map((operand) => operand.evaluate(env)), ...(name === "Union" ? { combine: "union" } : name === "Difference" ? { combine: "difference" } : {}) }), shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts), operands);
    }
    if (name === "codeUnits" || name === "fromCodeUnits") {
      if (args.length !== 1) return invalid(node, `${name} requires one argument`);
      const input = argument(args[0]);
      if (name === "codeUnits") {
        requirePoint(args[0], input, "String");
        return plan(node, "List", true, true, (env) => {
          const text = String(actual(node, input.evaluate(env)));
          if (text.length > 100_000) return stop("exhausted", "Code-unit collection size budget exhausted", node.span);
          return point(listPoint(Array.from({ length: text.length }, (_, i) => BigInt(text.charCodeAt(i)))));
        }, { bound: "Int" });
      }
      requirePoint(args[0], input, "List");
      if (!input.element || (input.element.bound !== "Int" && input.element.bound !== "Never")) return invalid(args[0], "Expected a list of Int code units");
      return plan(node, "String", true, true, (env) => point(collection(node, input.evaluate(env)).items.map((item) => {
        if (typeof item !== "bigint" || item < 0n || item > 65535n) return invalid(node, "Integer is outside the UTF-16 code-unit range");
        return String.fromCharCode(Number(item));
      }).join("")));
    }
    if (name === "Members") {
      if (args.length !== 1) return invalid(node, "Members requires one descriptor");
      const input = argument(args[0]);
      return plan(node, "Set", true, true, (env) => point(collectionPoint(node, "Set", enumerate(node, input.evaluate(env)))), input);
    }
    if (name === "defined" || name === "DefinedTruth") {
      if (args.length !== 1) return invalid(node, `${name} requires one expression`);
      const input = argument(args[0]);
      if (name === "DefinedTruth") requireTruth(args[0], input);
      return plan(node, "Unit", false, true, (env) => truth(observeTruth(() => {
        const descriptor = input.evaluate(env);
        if (name === "DefinedTruth") member(unit, descriptor);
        return true;
      }) === true));
    }
    if (name === "fold" || name === "repeat") {
      const binder = args[2];
      if (args.length !== 3 || binder.kind !== "binder" || binder.parameters.length !== 2) return invalid(node, `${name} requires a source, seed and two-parameter binder`);
      const source = argument(args[0]), seed = argument(args[1], expected);
      requirePoint(args[1], seed);
      let item: Shape | undefined;
      if (name === "repeat") { requirePoint(args[0], source, "Int"); item = { bound: "Int" }; }
      else if (source.bound === "Map") {
        requirePoint(args[0], source, "Map");
        if (source.key && source.element) item = { bound: "Record", fields: new Map([["key", source.key], ["value", source.element]]) };
      } else { requireCollection(args[0], source); item = source.element; }
      if (!item) return unsupported(node, "Fold requires a known item shape");
      const [entry, accumulator] = binder.parameters;
      if (entry.name === accumulator.name) return invalid(accumulator, "Iteration binder names must be distinct");
      const local = extend(scope, entry.name, { ...slot(entry, entry.name, item.bound, true, true, item.element, item.fields, item.key, item.quoted, item.universe, item.ceiling, item.sorts),
        ...(name === "fold" ? iterationOrigin(source, source.bound === "Map") : {}) });
      const formBody = (shape: Shape) => form(binder.body, extend(local, accumulator.name,
        slot(accumulator, accumulator.name, shape.bound, true, true, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts)), shape);
      let shape = inferEmptySlots(seed, expected);
      let body = formBody(shape);
      for (let round = 0; !preservesShape(shape, body) && round < 8; round++) {
        shape = alternatives(shape, body);
        body = formBody(shape);
      }
      requirePoint(binder.body, body);
      if (!preservesShape(shape, body)) return unsupported(binder, "Iteration body must preserve the admitted accumulator shape");
      return plan(node, shape.bound, true, true, (env) => {
        const values = actual(node, source.evaluate(env));
        let current = actual(node, seed.evaluate(env));
        const step = (value: Point) => { current = actual(node, body.evaluate(new Map([...env, [entry.name, point(value)], [accumulator.name, point(current)]]))); };
        if (typeof values === "bigint") {
          if (values < 0n) return undefinedAt(node, "Repeat count is negative");
          for (let i = 0n; i < values; i++) step(i);
        } else if (values instanceof MapPoint) for (const [k, v] of values.entries) step(new RecordPoint([["key", k], ["value", v]]));
        else if (values instanceof CollectionPoint) for (const value of values.items) step(value);
        else return invalid(node, "Expected an iteration source");
        return point(current);
      }, shape.element, shape.fields, shape.key, shape.quoted, shape.universe, shape.ceiling, shape.sorts);
    }
    if (name === "List" || name === "Set") {
      if (args.length !== 1) return invalid(node, `${name} requires one element descriptor`);
      const element = argument(args[0]);
      return compositeRank(plan(node, name, false, element.comparable, (env) => ({ kind: "domain", bound: name, element: element.evaluate(env) }), element), [element]);
    }
    if (name === "Map") {
      if (args.length !== 2) return invalid(node, "Map requires key and value descriptors");
      const key = argument(args[0]), value = args[1];
      if (value.kind === "binder") {
        if (value.parameters.length !== 1) return invalid(value, "Dependent Map requires one key binder");
        const { name: parameter } = value.parameters[0];
        const element = form(value.body, extend(scope, parameter, { ...slot(value, parameter, key.bound, true, true, key.element, key.fields, key.key, key.quoted, key.universe, knownLevel(key, true), key.sorts), staticString: key.staticString }));
        if (knownLevel(element) === undefined) return unsupported(value, "Dependent map value needs a known universe bound");
        return compositeRank(plan(node, "Map", false, key.comparable && element.comparable, (env) => {
          const keyDomain = key.evaluate(env);
          return { kind: "domain", bound: "Map", key: keyDomain, identity: (identity) => frameKey("dependent-map", [identity(keyDomain), expressionIdentity(value.body, env, [parameter], identity)]), valueAt: (keyPoint) => element.evaluate(new Map([...env, [parameter, point(keyPoint)]])),
            level: max(descriptorLevel(keyDomain), knownLevel(element)!) };
        }, element, undefined, key), [key, element]);
      }
      const element = argument(value);
      return compositeRank(plan(node, "Map", false, key.comparable && element.comparable, (env) => ({ kind: "domain", bound: "Map",
        key: key.evaluate(env), element: element.evaluate(env) }), element, undefined, key), [key, element]);
    }
    if (name === "Variant" || name === "TagIs") {
      const construct = name === "Variant";
      if (args.length !== 2) return invalid(node, `${name} requires two arguments`);
      const labelNode = args[construct ? 0 : 1];
      const label = argument(labelNode);
      requirePoint(labelNode, label, "String");
      const tag = staticLabel(labelNode, label);
      const payload = argument(args[construct ? 1 : 0], construct ? expected?.fields?.get(tag) : undefined);
      if (construct) {
        requirePoint(args[1], payload);
        return variantPlan(node, tag, payload, (env) => {
          if (actual(labelNode, label.evaluate(env)) !== tag) invalid(labelNode, "Value did not match its formed label");
        });
      }
      requirePoint(args[0], payload, "Sum");
      if (!payload.fields?.has(tag)) return invalid(labelNode, `Unknown variant tag ${JSON.stringify(tag)}`);
      return plan(node, "Unit", false, true, (env) => {
        const value = actual(node, payload.evaluate(env));
        if (actual(labelNode, label.evaluate(env)) !== tag) return invalid(labelNode, "Value did not match its formed label");
        return truth(value instanceof VariantPoint && value.tag === tag);
      });
    }

    if (name === "keys" || name === "entries") {
      if (args.length !== 1) return invalid(node, `${name} requires one point`);
      const source = argument(args[0]);
      if (name === "keys" && source.bound === "Record") {
        requirePoint(args[0], source, "Record");
        return plan(node, "Set", true, true, (env) => {
          const value = actual(node, source.evaluate(env));
          if (!(value instanceof RecordPoint)) return invalid(node, "Expected a record point");
          return point(collectionPoint(node, "Set", Object.keys(value.fields)));
        }, { bound: "String" });
      }
      requirePoint(args[0], source, "Map");
      const shape: Shape | undefined = name === "keys" ? source.key : source.key && source.element
        ? { bound: "Record", fields: new Map([["key", source.key], ["value", source.element]]) } : undefined;
      const result = plan(node, "Set", true, true, (env) => {
        const value = actual(node, source.evaluate(env));
        if (!(value instanceof MapPoint)) return invalid(node, "Expected a map point");
        const items = value.entries.map(([key, element]) => name === "keys" ? key : new RecordPoint([["key", key], ["value", element]]));
        return point(collectionPoint(node, "Set", items));
      }, shape);
      const origin = strict(source.origin);
      return origin ? (name === "keys" ? { ...result, itemOrigin: origin } : { ...result, itemFields: new Map([["key", origin], ["value", origin]]) }) : result;
    }
    if (name === "cardinality") {
      if (args.length !== 1) return invalid(node, "cardinality requires one collection point");
      const source = argument(args[0]);
      if (source.bound === "String") {
        requirePoint(args[0], source, "String");
        return plan(node, "Int", true, true, (env) => point(BigInt(String(actual(node, source.evaluate(env))).length)));
      }
      if (source.bound === "Map") {
        requirePoint(args[0], source, "Map");
        return plan(node, "Int", true, true, (env) => {
          const value = actual(node, source.evaluate(env));
          if (!(value instanceof MapPoint)) return invalid(node, "Expected a map point");
          return point(BigInt(value.entries.length));
        });
      }
      requireCollection(args[0], source);
      return plan(node, "Int", true, true, (env) => point(BigInt(collection(node, source.evaluate(env)).items.length)));
    }
    if (name === "Restricted") {
      const binder = args[1];
      if (args.length !== 2 || binder.kind !== "binder" || binder.parameters.length !== 1) return invalid(node, "Restricted requires a descriptor and one lexical binder");
      const base = argument(args[0]);
      const variable = binder.parameters[0].name;
      const predicateNode = binder.body;
      const predicate = form(predicateNode, extend(scope, variable, slot(binder, variable, base.bound, true, true, base.element, base.fields, base.key, base.quoted, base.universe, knownLevel(base, true), base.sorts)));
      requireTruth(predicateNode, predicate);
      return compositeRank(plan(node, base.bound, false, base.comparable && predicate.comparable, (env) => {
        const descriptor = base.evaluate(env);
        return { kind: "domain", bound: base.bound, catalogBase: descriptor, level: descriptorLevel(descriptor), identity: (key) => frameKey("restricted", [key(descriptor), expressionIdentity(predicateNode, env, [variable], key)]), restriction: (value, requireCatalog) => member(value, descriptor, requireCatalog) && member(unit, predicate.evaluate(new Map([...env, [variable, point(value)]]))) };
      }, base.element, base.fields, base.key, base.quoted, base.universe, base.ceiling, base.sorts), [base]);
    }
    return invalid(node, `Unknown intrinsic ${name}`);
  }
  function parameterScope(scope: ReadonlyMap<string, Plan>, parameter: AstDeclaration["parameters"][number], domain: Plan,
    supplied?: DescriptorShape, origin?: Origin, rank?: RankEvidence): ReadonlyMap<string, Plan> {
    const { name } = parameter.name;
    if (scope.has(name)) return invalid(parameter, `Duplicate parameter ${name}`);
    const binding = { ...slot(parameter, name, domain.bound, true, true, domain.element, domain.fields, domain.key,
      domain.bound === "Quote" ? supplied ?? domain.quoted : undefined, domain.universe, knownLevel(domain, true), domain.sorts), staticString: domain.staticString, rank };
    return extend(scope, name, origin ? { ...binding, origin } : binding);
  }
  function family(target: AstDeclaration, types: readonly (DescriptorShape | undefined)[] = [], ranks: readonly (RankEvidence | undefined)[] = []): Family {
    // A specialization depends on shape guarantees, not on the captured runtime
    // descriptors. Repeated family uses share formation while retaining separate environments.
    if (unspecialized.has(target.id)) types = [];
    const key = familyKey(target.id, types, ranks);
    const known = compiled.get(key);
    if (known) return known;
    const node = target;
    return budget(node, () => {
      active.add(target.id);
      const outerSelf = self;
      self = undefined;
      try {
        let scope: ReadonlyMap<string, Plan> = new Map();
        const formals: Formal[] = [];
        for (const [index, parameter] of node.parameters.entries()) {
          const domain = form(parameter.domain, scope);
          scope = parameterScope(scope, parameter, domain, types[index], { family: target.id, parameter: index, strict: false }, ranks[index]);
          formals.push({ name: parameter.name.name, domain, node: parameter });
        }
        const result = node.result && form(node.result.domain, scope);
        let value: Family | undefined;
        const guarded = guardedReferences(target);
        self = { id: target.id, key, types, formals, result, annotationKind: node.result?.kind, guarded, ready: () => value };
        frames.set(target.id, self);
        const body = form(node.body, scope, result);
        if (guarded && body.point) return invalid(node, "A recursive descriptor must describe a domain");
        if (node.result?.kind === "point") requirePoint(node.body, body);
        if (node.result?.kind !== "point" && !guarded && [...(adjacency.get(target.id) ?? [])].some((id) => reaches(id, target.id))) observed.set(key, body);
        const root = guarded ? { ...body, evaluate: (env: Env) => {
          const descriptor = body.evaluate(env);
          return recursiveDomain(node, body.bound, marker(target.id), () => descriptor);
        } } : body;
        value = { formals, body: root, result, annotationKind: node.result?.kind, node };
        compiled.set(key, value);
        return value;
      } finally { self = outerSelf; frames.delete(target.id); active.delete(target.id); }
    });
  }
  function admit(target: Family, args: readonly Point[], memo?: {calls: FamilyCalls; prefixes: readonly string[]; admitted: number}): Env | undefined {
    if (!Array.isArray(args) || args.length !== target.formals.length) return stop("evaluation-error", `Expected ${target.formals.length} positional arguments`, target.node.span);
    const env = new Map<string, Descriptor>();
    for (const [index, { name, domain, node }] of target.formals.entries()) {
      const property = Object.getOwnPropertyDescriptor(args, index);
      if (!property || !("value" in property) || sortOf(property.value) === undefined) return stop("evaluation-error", "Expected a point argument", node.span);
      const value = property.value as Point;
      if (!memo || index >= memo.admitted) {
        if (typeof value === "bigint") boundedInteger(node, value);
        if (!member(value, domain.evaluate(env))) return undefined;
        if (memo && memo.calls.size < 512) {
          const prefix = memo.prefixes[index + 1];
          if (prefix !== undefined) memo.calls.set(prefix,null);
        }
      }
      env.set(name, point(value));
    }
    return env;
  }

  // Ordinary calls can reuse a successful dependent prefix or a computed point
  // within the same judgment. A call still validates all newly supplied domains.
  function evaluateFamilyCall(target: Family, args: readonly Point[], node: Located): Descriptor {
    const evaluate = (memo?: Parameters<typeof admit>[2]) =>
      target.body.evaluate(admit(target,args,memo) ?? invalid(node,"Inadmissible family argument"));
    if (!evaluatedCalls || checkingPartialAdmission) return evaluate();
    let keys: string[];
    try { keys = args.map(pointKey); }
    catch (error) {
      if (!(error instanceof OpaqueQuoteError || error instanceof PointKeyBudgetError)) throw error;
      return evaluate();
    }
    const prefixes = [""];
    for (const key of keys) {
      const next = prefixes.at(-1)! + key.length + ":" + key;
      if (next.length > 16_384) break;
      prefixes.push(next);
    }
    let calls = evaluatedCalls.get(target);
    if (!calls) evaluatedCalls.set(target,calls = new Map());
    const key = prefixes[args.length];
    const previous = key === undefined ? undefined : calls.get(key);
    if (previous) return previous;
    let admitted = prefixes.length - 1;
    while (admitted > 0 && !calls.has(prefixes[admitted])) admitted--;
    const result = evaluate({calls,prefixes,admitted});
    // Structural argument identity omits portable quote references. A cached
    // quote-bearing result could substitute another reference in the evidence.
    if (key !== undefined && calls.size < 512 && result.kind === "point" && reusablePoint(result.value)) calls.set(key,result);
    return result;
  }

  function reusablePoint(value: Point): boolean {
    let visited = 0;
    function inspect(point: Point, depth: number): boolean {
      if (++visited > 8_192 || depth > 96 || point instanceof QuotedPoint) return false;
      const child = (item: Point) => inspect(item,depth + 1);
      if (point instanceof RecordPoint) return Object.values(point.fields).every(child);
      if (point instanceof VariantPoint) return child(point.payload);
      if (point instanceof MapPoint) return point.entries.every(([key,item])=>child(key) && child(item));
      if (point instanceof CollectionPoint) return point.items.every(child);
      return true;
    }
    return inspect(value,0);
  }

  function admitKnown(target: Family, args: readonly (Point | undefined)[], quoteLevelFloors: ReadonlyMap<number, bigint>) {
    if (!Array.isArray(args) || args.length !== target.formals.length) return stop("evaluation-error", "Incorrect partial argument count", target.node.span);
    const env = new Map<string, Descriptor>();
    const previous = checkingPartialAdmission;
    checkingPartialAdmission = true;
    let deferred = false;
    const canDefer = (error: unknown) => error === missingPartialArgument || error instanceof SemanticStop &&
      ["incomplete", "undefined", "unsupported", "exhausted"].includes(error.diagnostic.kind);
    try {
      for (const [index, { name, domain, node }] of target.formals.entries()) {
        const property = Object.getOwnPropertyDescriptor(args, index);
        if (!property || !("value" in property)) return stop("evaluation-error", "Expected a positional argument or an explicit unknown", node.span);
        const value = property.value as Point | undefined;
        if (value === undefined) {
          deferred = true;
          const rank = quoteLevelFloors.get(index);
          if (rank !== undefined) {
            if (!allowsSort(domain, { bound: "Quote" }) || (domain.universe !== undefined && rank > domain.universe)) {
              return { kind: "partial-admission" as const, admitted: false, deferred };
            }
            // Earlier known arguments can decode a narrower universe than
            // the unspecialized parameter shape advertises.
            try {
              const resolved = domain.evaluate(env);
              if (resolved.kind === "domain" && resolved.universe !== undefined && rank > resolved.universe) {
                return { kind: "partial-admission" as const, admitted: false, deferred };
              }
            } catch (error) { if (!canDefer(error)) throw error; }
          }
          continue;
        }
        const sort = sortOf(value);
        if (sort === undefined) return stop("evaluation-error", "Expected a point argument", node.span);
        if (typeof value === "bigint") boundedInteger(node, value);
        if (!allowsSort(domain, { bound: sort })) return { kind: "partial-admission" as const, admitted: false, deferred };
        try {
          if (!member(value, domain.evaluate(env))) return { kind: "partial-admission" as const, admitted: false, deferred };
        } catch (error) {
          if (!canDefer(error)) throw error;
          deferred = true;
        }
        env.set(name, point(value));
      }
      return { kind: "partial-admission" as const, admitted: true, deferred };
    } finally { checkingPartialAdmission = previous; }
  }

  function publicShape(shape: Shape): PointShape {
    return { sort: shape.bound, ...(shape.element ? { element: publicShape(shape.element) } : {}), ...(shape.key ? { key: publicShape(shape.key) } : {}),
      ...(shape.fields ? { fields: [...shape.fields].map(([name, field]) => ({ name, shape: publicShape(field) })) } : {}) };
  }
  const target = declarations.get(declarationId);
  if (!target) return { kind: "invalid-model", reason: `Unknown declaration ${declarationId}`, span };
  return attempt<FormedDeclaration>(() => {
    const supplied = new Map(typeArguments);
    const shapes: (DescriptorShape | undefined)[] = [];
    for (const [index, value] of supplied) {
      const quote = quotedDescriptors.get(value);
      if (!Number.isSafeInteger(index) || index < 0 || index >= target.parameters.length || !quote) return invalid(target, "Invalid quoted type argument specialization");
      shapes[index] = quote.shape;
    }
    let formed: Family;
    for (let round = 0;; round++) {
      try { formed = family(target, shapes); }
      catch (error) {
        if (error !== eraseSpecialization) throw error;
        inferred = new Map();
        observed = new Map();
        compiled.clear();
        recursionEdges.clear();
        continue;
      }
      checkRecursion();
      if (observed.size === inferred.size && [...observed].every(([key, shape]) => shapeKey(shape) === shapeKey(inferred.get(key)))) break;
      if (round >= 31) return unsupported(target, "Recursive result shapes did not reach a finite fixed point");
      inferred = observed;
      observed = new Map();
      compiled.clear();
      recursionEdges.clear();
    }
    for (const [index] of supplied) if (formed.formals[index].domain.bound !== "Quote") return invalid(target, "Specialization requires a quoted type parameter");
    const admitSpecialized = (args: readonly Point[]) => (!Array.isArray(args) || args.length !== formed.formals.length || [...supplied].every(([index, value]) => Object.getOwnPropertyDescriptor(args, index)?.value === value))
      ? admit(formed, args) : undefined;
    const { node, body, result, formals, annotationKind } = formed;
    const declaration = target;
    const admitted = (args: readonly Point[]): Env => admitSpecialized(args) ?? stop("evaluation-error", "Arguments do not belong to their parameter domains", node.span);
    function observeAnnotation(args: readonly Point[]): { kind: "contract"; satisfied: boolean; observation?: Point; witness?: Point } {
      if (!result || !annotationKind) return invalid(node, "No result annotation was declared");
      const env = admitted(args);
      const computed = body.evaluate(env), expected = result.evaluate(env);
      if (computed.kind === "point") {
        const satisfied = member(computed.value, expected);
        return { kind: "contract", satisfied, observation: computed.value, ...(satisfied ? {} : { witness: computed.value }) };
      }
      if (annotationKind === "point") return invalid(node, "Point contract did not produce a canonical point");
      let witness: Point | undefined;
      let incomplete = false;
      const {scope, requireCatalog} = scopedCarrier(node, computed, expected);
      for (const candidate of scope.carrier.items) {
        const included = observeTruth(() => member(candidate, computed, requireCatalog));
        if (included === false) continue;
        const allowed = observeTruth(() => member(candidate, expected, requireCatalog));
        if (included && allowed === false && witness === undefined) witness = candidate;
        else if (included === undefined || allowed === undefined) incomplete = true;
      }
      if (witness !== undefined) return { kind: "contract", satisfied: false, witness };
      if (incomplete) return stop("incomplete", "Inclusion has undefined relevant membership", node.span);
      return { kind: "contract", satisfied: true };
    }
    function resultApplication(args: readonly Point[], targetIds: readonly string[]) {
      const targets = new Set(targetIds);
      const visited = new Set<string>();
      let context: ReadonlyMap<string, Plan> = new Map();
      let env = new Map(admitted(args));
      for (const [index, parameter] of declaration.parameters.entries()) {
        const value = args[index];
        context = parameterScope(context,parameter,formals[index].domain,value instanceof QuotedPoint ? quotedDescriptors.get(value)?.shape : undefined);
      }
      let expression = declaration.result?.domain;
      while (expression) {
        if (expression.kind === "group") { expression = expression.expression; continue; }
        const callee = expression.kind === "call" ? expression.callee : expression;
        const head = callee.kind === "projection" ? callee.base : callee;
        if (head.kind !== "identifier" || context.has(head.name)) break;
        const link = references.get(referenceKey(head));
        if (!link || link.span.end.offset !== callee.span.end.offset || visited.has(link.targetId)) break;
        const target = declarations.get(link.targetId);
        const supplied = expression.kind === "call" ? expression.arguments : [];
        if (!target || target.parameters.length !== supplied.length) break;
        const values: Point[] = [];
        for (const arg of supplied) {
          if (arg.kind === "binder") return undefined;
          const value = form(arg,context).evaluate(env);
          if (value.kind !== "point") return undefined;
          values.push(value.value);
        }
        if (targets.has(target.id)) return {declarationId:target.id,args:Object.freeze(values)};
        if (target.result) break;
        visited.add(target.id);
        context = new Map();
        env = new Map();
        for (const [index,parameter] of target.parameters.entries()) {
          const value = values[index];
          const domain = form(parameter.domain,context);
          if (!member(value,domain.evaluate(env))) return undefined;
          context = parameterScope(context,parameter,domain,value instanceof QuotedPoint ? quotedDescriptors.get(value)?.shape : undefined);
          env.set(parameter.name.name,point(value));
        }
        expression = target.body;
      }
    }
    return {
      kind: "formed" as const,
      truthDomain: body.bound === "Unit" || body.bound === "Never",
      parameters: formals.map(({ name, domain }) => ({ name, ...publicShape(domain) })),
      ...(result && annotationKind ? { annotationKind, ...(annotationKind === "point" ? { resultSort: result.bound, resultShape: publicShape(result) } : {}) } : {}),
      verifyAnnotation: (args) => attempt(() => observeAnnotation(args), "contract"),
      checkInclusionAssignment: (args, value) => attempt(() => {
        if (!result || annotationKind !== "inclusion") return invalid(node,"No inclusion contract was declared");
        if (!sortOf(value)) return stop("evaluation-error","Expected an inclusion observation",node.span);
        const env = admitted(args);
        const source = body.evaluate(env), target = result.evaluate(env);
        if (scope && source.kind !== "point" && !scope.carrier.items.some(point=>pointsEqual(point,value))) {
          return {kind:"inclusion-assignment",refuted:false};
        }
        const requireCatalog = scope && source.kind !== "point" ? scopedCarrier(node,source,target).requireCatalog : undefined;
        return {kind:"inclusion-assignment",refuted:member(value,source,requireCatalog) && !member(value,target,requireCatalog)};
      }),
      checkUniversalAssignment: (values) => attempt(() => {
        if (formals.length || !body.checkUniversalAssignment) return unsupported(node,"Expected a closed outer universal quantifier");
        return {kind:"universal-assignment",...body.checkUniversalAssignment(admitted([]),values)};
      }),
      resultApplication: (args, targets) => attempt(() => ({kind:"result-application",application:resultApplication(args,targets)})),
      descriptorIsPoint: body.point,
      descriptorSorts: possibleSorts(body),
      parameterSorts: (index) => formals[index] && possibleSorts(formals[index].domain),
      descriptorFacts: (args, view, path = [], memberPath) => attempt(() => {
        // Rank is conditional on the supplied valuation being admitted. Reading
        // these points here neither discharges admission nor accepts a premise.
        // If a computation needs a carrier, retain only the structural floor.
        const env = new Map<string, Descriptor>();
        if (args && args.length === formals.length) for (const [index, {name}] of formals.entries()) {
          const property = Object.getOwnPropertyDescriptor(args, index);
          if (property && "value" in property && sortOf(property.value) !== undefined) env.set(name, point(property.value));
        }
        const selected = path.reduce<Shape | undefined>((shape, label) => shape?.fields?.get(label), body);
        const recordFields = view === "point" && selected?.bound === "Record" && selected.fields
          ? [...selected.fields.keys()].sort() : undefined;
        const previous = formingConstant;
        formingConstant = true;
        try {
          if (view === "point" && memberPath) {
            const result = inspectAt(body, env, [...path, {members: memberPath}]);
            if (result.kind !== "point" || !(result.value instanceof CollectionPoint) || result.value.sort !== "Set") throw notStatic;
            return { kind: "descriptor-facts", rankFloor: 0n, knownMembers: result.value as CollectionPoint<"Set"> };
          }
          const computed = view === "point" ? inspectAt(body, env, path) : body.evaluate(env);
          const rankFloor = descriptorLevel(computed);
          const candidate = view === "quote" ? quoteDescriptor(computed, body, scope)
            : view === "point" && computed.kind === "point" ? computed.value : undefined;
          return { kind: "descriptor-facts", rankFloor, candidate, recordFields };
        } catch (error) {
          if (error !== notStatic && !(error instanceof SemanticStop && ["undefined", "incomplete", "unsupported", "exhausted"].includes(error.diagnostic.kind))) throw error;
          const rank = path.reduce<RankEvidence | undefined>((value, label) => value?.fields?.get(label), body.rank);
          let recordLayouts: (string[] | null)[] | undefined;
          if (view === "point" && !memberPath) {
            try {
              const result = inspectAt(body, env, [...path, recordLayoutStep]);
              if (result.kind === "point" && result.value instanceof CollectionPoint && result.value.sort === "Set") {
                recordLayouts = [];
                for (const layout of result.value.items) {
                  if (layout === null) { recordLayouts.push(null); continue; }
                  if (!(layout instanceof CollectionPoint) || layout.sort !== "List" || !layout.items.every((label) => typeof label === "string")) {
                    recordLayouts = undefined;
                    break;
                  }
                  recordLayouts.push([...layout.items]);
                }
              }
            } catch (failure) {
              if (failure !== notStatic && !(failure instanceof SemanticStop && ["undefined", "incomplete", "unsupported", "exhausted"].includes(failure.diagnostic.kind))) throw failure;
            }
          }
          let possiblePoints: readonly Point[] | undefined;
          if (view === "point" && !memberPath) {
            try {
              const result = inspectAt(body, env, [...path, pointAlternativesStep]);
              if (result.kind === "point" && result.value instanceof CollectionPoint && result.value.sort === "Set") possiblePoints = result.value.items;
            } catch (failure) {
              if (failure !== notStatic && !(failure instanceof OpaqueQuoteError || failure instanceof PointKeyBudgetError) &&
                  !(failure instanceof SemanticStop && ["undefined", "incomplete", "unsupported", "exhausted"].includes(failure.diagnostic.kind))) throw failure;
            }
          }
          return { kind: "descriptor-facts", rankFloor: rank?.minimum ?? 0n, possiblePoints, recordFields, recordLayouts };
        }
        finally { formingConstant = previous; }
      }),
      admitsKnown: (args, quoteLevelFloors = new Map()) => attempt(() => admitKnown(formed, args, quoteLevelFloors)),
      admits: (args) => attempt(() => ({ kind: "admission", admitted: admitSpecialized(args) !== undefined })),
      point: (args) => attempt(() => {
        requirePoint(node, body);
        return { kind: "point", value: actual(node, body.evaluate(admitted(args))) };
      }),
      defines: (args, coverage) => attempt(() => {
        const descriptor = body.evaluate(admitted(args));
        if (coverage === "scoped") scopedCarrier(node, descriptor);
        return { kind: "defined" };
      }),
      quote: (args) => attempt(() => ({ kind: "point", value: quoteDescriptor(body.evaluate(admitted(args)), body, scope) })),
      accepts: (args, value) => attempt(() => {
        if (!result || annotationKind !== "point") return invalid(node, "No point contract was declared");
        if (!sortOf(value)) return stop("evaluation-error", "Expected a point observation", node.span);
        return { kind: "membership", member: member(value, result.evaluate(admitted(args))) };
      }),
      member: (args, value, coverage) => attempt(() => {
        if (!sortOf(value)) return stop("evaluation-error", "Expected a point observation", node.span);
        const descriptor = body.evaluate(admitted(args));
        const check = coverage === "scoped" ? scopedCarrier(node, descriptor).requireCatalog : undefined;
        return { kind: "membership", member: member(value, descriptor, check) };
      }),
      scopedMember: (args, value) => attempt(() => {
        if (!sortOf(value)) return stop("evaluation-error", "Expected a point observation", node.span);
        const descriptor = body.evaluate(admitted(args));
        const {scope:selected, requireCatalog} = scopedCarrier(node, descriptor);
        const inScope = selected.carrier.items.some((candidate) => pointsEqual(value, candidate));
        return { kind: "scoped-membership", member: inScope && member(value, descriptor, requireCatalog), scope: identifyScope(selected) };
      }),
      enumerate: (args) => attempt(() => {
        const members = enumerate(node, body.evaluate(admitted(args)));
        return { kind: "enumeration", members: setPoint(members), scope: identifyScope(completeScope(node)) };
      }),
      inhabits: (args) => attempt(() => {
        const members = enumerate(node, body.evaluate(admitted(args)));
        return { kind: "inhabitation", inhabited: members.length > 0, scope: identifyScope(completeScope(node)) };
      }),
      truth: (args) => attempt(() => {
        requireTruth(node, body);
        return { kind: "truth", value: member(unit, body.evaluate(admitted(args))) };
      }),
    } satisfies FormedDeclaration;
  }, "formation");
}
