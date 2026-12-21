import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import {
  compileDeclaration, isPoint, withAnnotationPrerequisites, loadModel, pointKey, pointsEqual, CollectionPoint, RecordPoint, resolveModelDescriptor, selectDeclaration,
  type AnnotationPrerequisite, type DescriptorRef, type EvaluationScope, type ModelLoadRequest, type Point, type ResolvedModel,
} from "@archeonis/unvibe-language";

export type ArtifactRef = Readonly<{ locator: string; revision: string; contentDigest: string }>;
export type AdapterRef = Readonly<{ id: string; digest: string; target: string }>;
export type Endpoint = Readonly<{ kind: "model"; descriptor: DescriptorRef }> |
  Readonly<{ kind: "artifact"; descriptor: DescriptorRef; artifact: ArtifactRef; adapter: AdapterRef }>;
export type ClaimArgument = Readonly<{ kind: "quote"; endpoint: "abstract" | "concrete" }> |
  Readonly<{ kind: "descriptor-quote" | "model-point"; descriptor: DescriptorRef }> |
  Readonly<{ kind: "point"; value: Point }> | Readonly<{ kind: "evidence-point"; slot: string }>;
export type EvidenceSlot = Readonly<{ name: string; type: DescriptorRef; origin: "observation" | "witness" }>;
export type ClaimTemplate = Readonly<{ model: string; family: DescriptorRef["symbol"]; entry?: string; arguments: readonly ClaimArgument[] }>;
export type RefinementDeclaration = Readonly<{
  id: string; abstract: Extract<Endpoint, { kind: "model" }>; concrete: Endpoint; claim: ClaimTemplate;
  evidenceSlots: readonly EvidenceSlot[];
}>;
export type EndpointOperand = Readonly<{ index: number; path?: readonly string[]; kind: "quote" | "point" }>;
export type ClaimRoles = Readonly<{
  abstract: EndpointOperand; concrete: EndpointOperand;
  /** Indices whose evidence must derive from observation or from a separately justified witness. */
  slotOrigins?: Readonly<Record<number, EvidenceSlot["origin"]>>;
}>;
export type TrustedClaim = Readonly<{ model: string; family: DescriptorRef["symbol"]; roles: ClaimRoles; justification: string }>;
export type Refinement = Readonly<{
  digest: string; declaration: RefinementDeclaration;
  obligations: readonly Readonly<{ kind: "endpoint-admission" | "slot-admission" | "claim-admission" | "endpoint-correspondence"; slot?: string; endpoint?: "abstract" | "concrete" }>[];
}>;
export type RefinementErrorCode = "model" | "artifact" | "shape" | "claim" | "slot" | "correspondence";
export class RefinementError extends TypeError {
  constructor(readonly code: RefinementErrorCode, message: string, readonly status: "invalid" | "incomplete" | "execution-fault" = "invalid") { super(message); }
}
const reject = (code: RefinementErrorCode, message: string): never => { throw new RefinementError(code, message); };
function rejectJudgment(code: RefinementErrorCode, reason: string, result: {kind: string; reason?: string}): never {
  const status = result.kind === "execution-fault" ? "execution-fault" : ["undefined", "incomplete", "unsupported", "exhausted"].includes(result.kind) ? "incomplete" : "invalid";
  throw new RefinementError(code, result.reason ? `${reason}: ${result.reason}` : reason, status);
}
const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const nonempty = (value: unknown) => typeof value === "string" && !!value.trim();
const sameReference = (a: DescriptorRef, b: DescriptorRef) => refKey(a) === refKey(b);
const refKey = (ref: DescriptorRef) => JSON.stringify([ref.model, ref.entry, ref.symbol.module, ref.symbol.name, ref.arguments.map(pointKey)]);
const symbolKey = (model: string, family: DescriptorRef["symbol"]) => JSON.stringify([model, family.module, family.name]);

const direct = (abstract: number, concrete: number, slotOrigins?: ClaimRoles["slotOrigins"]): ClaimRoles => ({
  abstract: { index: abstract, kind: "quote" }, concrete: { index: concrete, kind: "quote" }, slotOrigins,
});
const nested = (index: number): ClaimRoles => ({
  abstract: { index, kind: "point", path: ["abstract"] }, concrete: { index, kind: "point", path: ["concrete"] },
  slotOrigins: { [index]: "witness" },
});
const builtinRoles = new Map<string, ClaimRoles>([
  ["Refinement.Included", direct(0, 1)], ["Refinement.Covers", direct(0, 1, { 2: "witness" })],
  ["Refinement.ActualIncluded", direct(0, 1, { 2: "observation" })],
  ["Refinement.Witnesses", direct(0, 1, { 2: "witness", 3: "observation", 4: "witness" })],
  ["Refinement.CoversActual", direct(0, 1, { 2: "witness", 3: "observation", 4: "witness" })],
  ["Operation.Refines", nested(4)], ["Behavior.Refines", nested(8)],
]);
const standardDigests = new Map<string, string>();
function isBundledClaim(model: ResolvedModel, name: string, path: string): boolean {
  const byPath = new Map(model.specification.files.map((file) => [file.path, file]));
  const pending = [path], seen = new Set<string>();
  if (basename(path) !== `${name.toLowerCase()}.uv`) return false;
  while (pending.length) {
    const path = pending.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const file = byPath.get(path)!;
    const candidate = basename(path);
    if (!/^[a-z]+\.uv$/.test(candidate)) return false;
    let digest = standardDigests.get(candidate);
    if (!digest) {
      try { digest = hash(readFileSync(new URL(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${candidate}`)), "utf8")); }
      catch { return false; }
      standardDigests.set(candidate, digest);
    }
    if (file.sourceDigest !== digest || file.imports.some((imp) => "module" in imp || imp.path !== `./${basename(imp.file)}`)) return false;
    pending.push(...file.imports.map(({ file }) => file));
  }
  return true;
}
function projectPoint(value: Point, path: readonly string[]): Point {
  for (const label of path) {
    if (!(value instanceof RecordPoint) || !Object.hasOwn(value.fields, label)) return reject("correspondence", `Missing witness field ${label}`);
    value = value.fields[label];
  }
  return value;
}
type PointFact = Readonly<{
  candidate?: Point;
  possiblePoints?: readonly Point[];
  recordFields?: readonly string[];
  recordLayouts?: readonly (readonly string[] | null)[];
  knownMembers?: CollectionPoint<"Set">;
}>;
type PointReader = (path: readonly string[], memberPath?: readonly string[]) => PointFact;

function disjointPointAlternatives(left: PointFact, right: PointFact): boolean {
  const alternatives = (fact: PointFact) => fact.candidate === undefined ? fact.possiblePoints : [fact.candidate];
  const a = alternatives(left), b = alternatives(right);
  if (!a?.length || !b?.length) return false;
  try {
    const keys = new Set(b.map(pointKey));
    return a.every((value) => !keys.has(pointKey(value)));
  } catch {
    // Opaque or over-budget point identities do not prove disjointness.
    return false;
  }
}

/** Reject a known differing field even when a sibling prevents whole-point comparison. */
function checkKnownCorrespondence(readWitness: PointReader, readEndpoint: PointReader, reason: string): boolean {
  const pending: (readonly string[])[] = [[]];
  // Bound supplementary inspection; any uninspected value remains deferred.
  for (let checked = 0; checked < 256 && pending.length; checked++) {
    const path = pending.pop()!;
    const witness = readWitness(path), endpoint = readEndpoint(path);
    const left = witness.candidate, right = endpoint.candidate;
    if (left !== undefined && right !== undefined) {
      if (!pointsEqual(left, right)) reject("correspondence", reason);
      if (!path.length) return true;
      continue;
    }
    if (disjointPointAlternatives(witness, endpoint)) reject("correspondence", reason);
    const layouts = (fact: PointFact) => fact.candidate !== undefined
      ? [fact.candidate instanceof RecordPoint ? Object.keys(fact.candidate.fields) : null] : fact.recordLayouts;
    const leftLayouts = layouts(witness), rightLayouts = layouts(endpoint);
    if (leftLayouts?.length && rightLayouts?.length) {
      const identity = (labels: readonly string[] | null) => labels === null ? "null" : JSON.stringify([...labels].sort());
      const available = new Set(rightLayouts.map(identity));
      if (!leftLayouts.some((labels) => available.has(identity(labels)))) reject("correspondence", reason);
    }
    const fields = (fact: PointFact) => fact.candidate instanceof RecordPoint ? Object.keys(fact.candidate.fields) : fact.recordFields;
    const leftFields = fields(witness), rightFields = fields(endpoint);
    if (left !== undefined && rightFields && (!(left instanceof RecordPoint) || rightFields.some((label) => !Object.hasOwn(left.fields,label)))) {
      reject("correspondence", reason);
    }
    if (right !== undefined && leftFields && (!(right instanceof RecordPoint) || leftFields.some((label) => !Object.hasOwn(right.fields,label)))) {
      reject("correspondence", reason);
    }
    if (leftFields && rightFields) {
      const available = new Set(rightFields);
      for (const label of leftFields) if (available.has(label) && pending.length < 256) pending.push([...path, label]);
    }
  }
  return false;
}
function checkOperationOrientation(read: PointReader): void {
  const isSet = (value: Point): value is CollectionPoint<"Set"> => value instanceof CollectionPoint && value.sort === "Set";
  function endpointOptions(fact: PointFact): readonly ReadonlySet<string>[] | undefined {
    const options = fact.candidate === undefined ? fact.possiblePoints : [fact.candidate];
    if (fact.candidate !== undefined && !isSet(fact.candidate)) reject("correspondence", "Expected a set in the operation witness");
    if (!options?.length || !options.every(isSet)) return undefined;
    return options.map((option) => new Set(option.items.map(pointKey)));
  }
  function incompatible(values: readonly Point[], options: readonly ReadonlySet<string>[] | undefined): boolean {
    if (!options) return false;
    const keys = values.map(pointKey);
    return !options.some((allowed) => keys.every((key) => allowed.has(key)));
  }
  for (const [label, left, right, members] of [["H", "abstract", "concrete", "domain"], ["G", "concrete", "abstract", "outcomes"]] as const) {
    const fact = read([label]);
    const mismatch = `Operation witness ${label} has points outside its oriented endpoints`;
    const alternatives = fact.candidate === undefined ? fact.possiblePoints : [fact.candidate];
    if (alternatives?.length) {
      if (fact.candidate !== undefined && !isSet(fact.candidate)) reject("correspondence", `Expected a set for ${label}`);
      const from = endpointOptions(read([left, members])), to = endpointOptions(read([right, members]));
      // Test each whole relation option. Intersecting its facts with the other
      // options would lose violations that differ from one branch to another.
      if (alternatives.every((relation) => {
        if (!isSet(relation)) return true;
        const first: Point[] = [], second: Point[] = [];
        for (const pair of relation.items) {
          if (!(pair instanceof RecordPoint) || !Object.hasOwn(pair.fields, "first") || !Object.hasOwn(pair.fields, "second")) return true;
          first.push(pair.fields.first);
          second.push(pair.fields.second);
        }
        return incompatible(first, from) || incompatible(second, to);
      })) reject("correspondence", mismatch);
      continue;
    }
    for (const [field, endpoint] of [["first", left], ["second", right]] as const) {
      const projected = read([label], [field]).knownMembers?.items;
      if (projected?.length && incompatible(projected, endpointOptions(read([endpoint, members])))) reject("correspondence", mismatch);
    }
  }
}
function snapshot<T>(value: T): T {
  if (value === null || typeof value !== "object" || isPoint(value)) return value;
  if (Array.isArray(value)) return Object.freeze(value.map(snapshot)) as T;
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, snapshot(child)]))) as T;
}

/** The host binds acquisition separately; registration receives only its claim configuration. */
export function createRefinementHost<Acquisition>(config: Parameters<typeof createRegistration>[0], acquisition: Acquisition) {
  return { registration: createRegistration(config), acquisition };
}

export function createRegistration(config: Readonly<{ trustedClaims?: readonly TrustedClaim[] }> = {}) {
  const models = new Map<string, ResolvedModel>();
  const registry = new WeakMap<Refinement, (supplied?: readonly SlotValue[], scope?: EvaluationScope, concreteObservation?: Point) => InstantiatedClaim>();
  const builtinClaims = new WeakMap<Refinement, string>();
  const refinements = new Map<string, Refinement>();
  const mappings = new Map<string, TrustedClaim>();
  for (const claim of config.trustedClaims ?? []) {
    const key = symbolKey(claim.model, claim.family);
    if (!nonempty(claim.justification) || mappings.has(key)) reject("claim", "Trusted claim mappings need a unique identity and justification");
    mappings.set(key, snapshot(claim));
  }
  function modelFor(digest: string): ResolvedModel {
    return models.get(digest) ?? reject("model", "Reference requires an explicitly loaded model digest");
  }
  function descriptor(ref: DescriptorRef, scope?: EvaluationScope) {
    try { return resolveModelDescriptor(modelFor(ref.model), ref, scope); }
    catch (error) { return reject("model", error instanceof Error ? error.message : "Invalid descriptor reference"); }
  }
  function refinement(input: RefinementDeclaration): Refinement {
    const declaration = snapshot(input);
    const { id, abstract, concrete, claim } = declaration;
    if (!nonempty(id) || abstract.kind !== "model" || (concrete.kind !== "model" && concrete.kind !== "artifact")) reject("shape", "Invalid refinement identity or endpoints");
    if (refinements.has(id)) reject("claim", `Duplicate refinement ID ${id}`);
    if (concrete.kind === "artifact" && ![concrete.artifact.locator, concrete.artifact.revision, concrete.artifact.contentDigest,
      concrete.adapter.id, concrete.adapter.digest, concrete.adapter.target].every(nonempty)) reject("artifact", "Artifact and adapter require pinned identities and an export target");
    const pending: Refinement["obligations"][number][] = [];
    function admitReference(ref: DescriptorRef, scope: EvaluationScope | undefined, code: RefinementErrorCode, reason: string): void {
      const checked = descriptor(ref, scope).admits();
      if (checked.kind !== "admission" || !checked.admitted) rejectJudgment(code, reason, checked);
    }
    function preflight(check: () => void, defer: () => void): void {
      try { check(); }
      catch (error) {
        if (!(error instanceof RefinementError) || error.status !== "incomplete") throw error;
        defer();
      }
    }
    const deferClaim = () => {
      if (!pending.some(({kind}) => kind === "claim-admission")) pending.push({kind: "claim-admission"});
    };
    for (const endpoint of ["abstract", "concrete"] as const) {
      preflight(() => admitReference(declaration[endpoint].descriptor, undefined, "shape", "Inadmissible endpoint valuation"),
        () => { pending.push({kind: "endpoint-admission", endpoint}); });
    }
    const model = modelFor(claim.model);
    const selection = selectDeclaration(model.specification, [claim.family.module, claim.family.name], claim.entry);
    const formed = compileDeclaration(model.specification, selection.target.id);
    if (formed.kind !== "formed" || !formed.truthDomain || formed.parameters.length !== claim.arguments.length) {
      return reject("claim", "Refinement must select a formed truth family with the correct arity");
    }
    const builtin = builtinRoles.get(`${claim.family.module}.${claim.family.name}`);
    const roles = (builtin && isBundledClaim(model, claim.family.module, selection.target.syntax.span.file) && builtin) ||
      mappings.get(symbolKey(claim.model, claim.family))?.roles || reject("claim", "No trusted refinement role mapping for the chosen truth family");
    if (JSON.stringify(roles.abstract) === JSON.stringify(roles.concrete)) reject("claim", "Refinement endpoints must occupy distinct operand positions");
    const slots = new Map<string, EvidenceSlot>();
    for (const slot of declaration.evidenceSlots) {
      if (!nonempty(slot.name) || slots.has(slot.name) || !["witness", "observation"].includes(slot.origin)) reject("slot", "Invalid or duplicate evidence slot");
      preflight(() => admitReference(slot.type, undefined, "slot", "Inadmissible slot descriptor valuation"), () => {});
      pending.push({kind: "slot-admission", slot: slot.name});
      slots.set(slot.name, slot);
    }
    const used = new Set<string>();
    const argumentKeys = claim.arguments.map((argument, index) => {
      if (argument.kind === "evidence-point") {
        const slot = slots.get(argument.slot) ?? reject("slot", "Unknown evidence slot");
        if (used.has(slot.name) || slot.origin !== roles.slotOrigins?.[index]) reject("slot", "Duplicate or wrong-origin evidence slot");
        const possible = descriptor(slot.type).descriptorSorts;
        const required = formed.parameterSorts(index);
        if (possible && (possible.length === 0 || (required && !possible.some((sort) => required.includes(sort))))) {
          reject("slot", `Evidence slot ${slot.name} cannot supply a point of the required claim argument sort`);
        }
        used.add(slot.name);
        return [argument.kind, slot.name, slot.origin, refKey(slot.type)];
      }
      if (concrete.kind === "artifact" && roles.slotOrigins?.[index] === "observation") reject("slot", "Artifact observations must come from an observation slot");
      if (argument.kind === "quote") return [argument.kind, argument.endpoint];
      if (argument.kind === "point") {
        if (!isPoint(argument.value)) reject("shape", "Expected a canonical claim point");
        return [argument.kind, pointKey(argument.value)];
      }
      preflight(() => admitReference(argument.descriptor, undefined, "shape", "Inadmissible argument descriptor valuation"), deferClaim);
      return [argument.kind, refKey(argument.descriptor)];
    });
    if (used.size !== slots.size) reject("slot", "Declared evidence slots must occur exactly once");
    if (concrete.kind === "artifact" && !roles.concrete.path?.length && !claim.arguments.some((arg, index) => arg.kind === "evidence-point" && roles.slotOrigins?.[index] === "observation")) {
      reject("slot", "An artifact cannot refine a model without actual observation operands");
    }
    function getArgument(index: number, supplied: ReadonlyMap<string, SlotValue>, scope?: EvaluationScope): Point | undefined {
      const arg = claim.arguments[index] ?? reject("correspondence", "Endpoint operand is outside the claim arity");
      switch (arg.kind) {
        case "point": return arg.value;
        case "evidence-point": return supplied.get(arg.slot)?.value;
        case "quote": return evaluateRef(declaration[arg.endpoint].descriptor, "quote", scope);
        case "descriptor-quote": return evaluateRef(arg.descriptor, "quote", scope);
        case "model-point": return evaluateRef(arg.descriptor, "point", scope);
      }
    }
    function evaluateRef(ref: DescriptorRef, kind: "point" | "quote", scope?: EvaluationScope): Point {
      const result = descriptor(ref, scope)[kind]();
      return result.kind === "point" ? result.value : rejectJudgment("shape", `Cannot resolve ${kind} claim argument`, result);
    }
    function modelPointReader(ref: DescriptorRef, view: "point" | "quote"): PointReader {
      const handle = descriptor(ref);
      return (path) => {
        const facts = handle.descriptorFacts(view, path);
        return facts.kind === "descriptor-facts" ? facts : {};
      };
    }
    function knownOperand(index: number, candidate: Point | undefined): PointReader {
      if (candidate !== undefined) return (path) => ({candidate:projectPoint(candidate, path)});
      const argument = claim.arguments[index];
      const source = argument.kind === "model-point" ? descriptor(argument.descriptor)
        : argument.kind === "evidence-point" ? descriptor(slots.get(argument.slot)!.type) : undefined;
      if (!source?.descriptorIsPoint) return () => ({});
      return (path, memberPath) => {
        const facts = source.descriptorFacts("point", path, memberPath);
        return facts.kind === "descriptor-facts" ? facts : {};
      };
    }
    type CorrespondenceCheck = { kind: "preflight"; candidate: Point | undefined }
      | { kind: "instantiate"; supplied: ReadonlyMap<string, SlotValue>; scope?: EvaluationScope; observed?: Point };
    function checkEndpoint(name: "abstract" | "concrete", check: CorrespondenceCheck): boolean {
      const endpoint = declaration[name], role = roles[name], arg = claim.arguments[role.index] ?? reject("correspondence", "Missing endpoint operand");
      if (role.kind === "quote" && !role.path?.length) {
        if ((arg.kind === "quote" && arg.endpoint === name) || (arg.kind === "descriptor-quote" && sameReference(arg.descriptor, endpoint.descriptor))) return true;
        return reject("correspondence", `Claim quote is not the registered ${name} endpoint`);
      }
      if (endpoint.kind === "artifact" && arg.kind !== "evidence-point") reject("slot", "Nested artifact endpoint requires a witness assembled from acquired observations");
      const path = role.path ?? [];
      const mismatch = `Claim operand differs from the registered ${name} endpoint`;
      if (check.kind === "preflight") {
        const read = knownOperand(role.index, check.candidate);
        if (endpoint.kind === "artifact") {
          read(path); // Validate any known projection without treating it as an observation.
          return false;
        }
        if (role.kind === "point" && !descriptor(endpoint.descriptor).descriptorIsPoint) {
          reject("shape", `The ${name} endpoint must produce a canonical point`);
        }
        return checkKnownCorrespondence((extra) => read([...path, ...extra]), modelPointReader(endpoint.descriptor, role.kind), mismatch);
      }
      const supplied = getArgument(role.index, check.supplied, check.scope);
      if (supplied === undefined) return false;
      const value = projectPoint(supplied, path);
      const expected = endpoint.kind === "artifact" ? check.observed : evaluateRef(endpoint.descriptor, role.kind, check.scope);
      if (expected === undefined) return false;
      if (!pointsEqual(value, expected)) reject("correspondence", mismatch);
      if (endpoint.kind === "artifact") {
        const accepted = descriptor(endpoint.descriptor, check.scope).member(value);
        if (accepted.kind !== "membership" || !accepted.member) rejectJudgment("correspondence", "Concrete observation is outside the registered descriptor", accepted);
      }
      return true;
    }
    const validateArguments = (supplied: ReadonlyMap<string, SlotValue>, scope?: EvaluationScope) => {
      const args = claim.arguments.map((_, index) => getArgument(index, supplied, scope));
      if (args.some((arg) => arg === undefined)) reject("slot", "Unfilled claim evidence slot");
      const selected = resolveModelDescriptor(model, { model: model.digest, symbol: claim.family, entry: claim.entry, arguments: args as Point[] }, scope);
      const result = selected.admits();
      if (result.kind !== "admission" || !result.admitted) rejectJudgment("shape", "Claim argument admission failed", result);
      if (roles === builtinRoles.get("Operation.Refines")) checkOperationOrientation((path) => ({candidate:projectPoint(selected.args[4], path)}));
      return selected.args;
    };
    const known = claim.arguments.map((_, index) => {
      let value: Point | undefined;
      preflight(() => { value = getArgument(index, new Map()); }, deferClaim);
      return value;
    });
    // These are conditional values for mismatch detection only. They neither
    // fill evidence slots nor establish endpoint or argument admission.
    const candidates = [...known];
    const pointAlternatives: (readonly Point[] | undefined)[] = new Array(known.length);
    const quoteLevelFloors = new Map<number, bigint>();
    for (const [index, argument] of claim.arguments.entries()) {
      if (known[index] !== undefined || argument.kind === "point") continue;
      if (argument.kind === "quote" || argument.kind === "descriptor-quote") {
        const ref = argument.kind === "quote" ? declaration[argument.endpoint].descriptor : argument.descriptor;
        const facts = descriptor(ref).descriptorFacts("quote");
        if (facts.kind === "descriptor-facts") {
          candidates[index] = facts.candidate;
          quoteLevelFloors.set(index, facts.rankFloor);
        }
        continue;
      }
      const pointSource = argument.kind === "model-point" ? descriptor(argument.descriptor)
        : argument.kind === "evidence-point" ? descriptor(slots.get(argument.slot)!.type) : undefined;
      if (!pointSource) continue;
      if (!pointSource.descriptorIsPoint) {
        if (argument.kind === "model-point") reject("shape", "A model-point claim operand must produce a canonical point");
        continue; // A domain's rank does not bound the ranks of its admitted members below.
      }
      const supplied = pointSource.descriptorSorts, required = formed.parameterSorts(index);
      if (supplied && (supplied.length === 0 || (required && !supplied.some((sort) => required.includes(sort))))) {
        reject("shape", "Point source cannot supply the required claim argument sort");
      }
      const facts = pointSource.descriptorFacts("point");
      if (facts.kind !== "descriptor-facts") continue;
      candidates[index] = facts.candidate;
      pointAlternatives[index] = facts.possiblePoints;
      if (supplied?.length === 1 && supplied[0] === "Quote" && facts.rankFloor > 0n) {
        // A singleton code's descriptor rank includes one extra universe level.
        quoteLevelFloors.set(index, facts.rankFloor - 1n);
      }
    }
    for (const name of ["abstract", "concrete"] as const) {
      const defer = () => { pending.push({ kind: "endpoint-correspondence", endpoint: name }); };
      preflight(() => { if (!checkEndpoint(name, {kind:"preflight", candidate:candidates[roles[name].index]})) defer(); }, defer);
    }
    if (slots.size) deferClaim();
    preflight(() => {
      const admission = formed.admitsKnown(candidates, quoteLevelFloors);
      if (admission.kind !== "partial-admission" || !admission.admitted) rejectJudgment("shape", "Known claim argument admission failed", admission);
      if (admission.deferred) deferClaim();
    }, deferClaim);
    // H/G direction depends on the known witness and its embedded endpoints,
    // not on the admission of unrelated quote operands.
    const operation = roles === builtinRoles.get("Operation.Refines");
    if (operation) checkOperationOrientation(knownOperand(4, candidates[4]));

    function boundedBindings(): (Point | undefined)[][] | undefined {
      let bindings = [candidates];
      let expanded = false;
      for (const [index, candidate] of candidates.entries()) {
        const alternatives = candidate === undefined ? pointAlternatives[index] : undefined;
        if (!alternatives?.length) continue;
        if (alternatives.length * bindings.length > 32) return undefined;
        expanded = true;
        // Independent source bounds may introduce combinations that cannot
        // occur; keep them. A whole witness value is never split into fields.
        bindings = bindings.flatMap((binding) => alternatives.map((value) => {
          const combined = [...binding];
          combined[index] = value;
          return combined;
        }));
      }
      return expanded ? bindings : undefined;
    }
    function ruledOut(check: () => void): "shape" | "correspondence" | undefined {
      try { check(); }
      catch (error) {
        if (error instanceof RefinementError && error.status === "invalid" && (error.code === "shape" || error.code === "correspondence")) return error.code;
      }
      return undefined;
    }
    const bindings = boundedBindings();
    if (bindings) {
      let code: "shape" | "correspondence" = "shape";
      const allRuledOut = bindings.every((binding) => {
        for (const name of ["abstract", "concrete"] as const) {
          if (ruledOut(() => { checkEndpoint(name, {kind:"preflight", candidate:binding[roles[name].index]}); })) {
            code = "correspondence";
            return true;
          }
        }
        if (operation && ruledOut(() => checkOperationOrientation(knownOperand(4, binding[4])))) {
          code = "correspondence";
          return true;
        }
        const admission = formed.admitsKnown(binding, quoteLevelFloors);
        return admission.kind === "partial-admission" && !admission.admitted;
      });
      if (allRuledOut) reject(code, "No possible claim binding satisfies argument admission, endpoint correspondence and witness orientation");
    }
    const digest = `unvibe-refinement-v1:${hash(JSON.stringify([id, refKey(abstract.descriptor), refKey(concrete.descriptor),
      concrete.kind === "artifact" ? [concrete.artifact.locator, concrete.artifact.revision, concrete.artifact.contentDigest,
        concrete.adapter.id, concrete.adapter.digest, concrete.adapter.target] : null,
      symbolKey(claim.model, claim.family), selection.entry, argumentKeys, roles]))}`;
    const result = snapshot({ digest, declaration, obligations: pending }) satisfies Refinement;
    if (roles === builtin) builtinClaims.set(result, `${claim.family.module}.${claim.family.name}`);
    registry.set(result, (values = [], scope, observed) => {
      const accepted = new Map<string, AnnotationPrerequisite>();
      return withAnnotationPrerequisites((premise) => { accepted.set(JSON.stringify(premise), premise); }, () => {
        for (const end of [abstract, concrete]) admitReference(end.descriptor, scope, "shape", "Inadmissible endpoint valuation");
        const supplied = new Map<string, SlotValue>();
        for (const value of values) {
          const slot = slots.get(value.name) ?? reject("slot", "Unexpected supplied evidence slot");
          if (supplied.has(slot.name) || slot.origin !== value.origin || !isPoint(value.value)) reject("slot", "Invalid supplied evidence slot");
          const result = descriptor(slot.type, scope).member(value.value);
          if (result.kind !== "membership" || !result.member) rejectJudgment("slot", "Evidence did not belong to its slot descriptor", result);
          supplied.set(slot.name, value);
        }
        if (supplied.size !== slots.size) reject("slot", "Not all evidence slots were filled");
        for (const name of ["abstract", "concrete"] as const) if (!checkEndpoint(name, {kind:"instantiate", supplied, scope, observed})) reject("correspondence", `No actual evidence for ${name} endpoint`);
        return Object.freeze({ model, declarationId: selection.target.id, entry: selection.entry, args: validateArguments(supplied, scope), prerequisites: Object.freeze([...accepted.values()]) });
      });
    });
    refinements.set(id, result);
    return result;
  }
  return Object.freeze({
    async load(request: ModelLoadRequest) {
      const result = await loadModel(request);
      if (result.status === "loaded") models.set(result.model.digest, result.model);
      return result;
    },
    refinement,
    owns: (refinement: Refinement) => registry.has(refinement),
    builtin: (refinement: Refinement) => builtinClaims.get(refinement),
    list: () => Object.freeze([...refinements.values()]),
    instantiate(refinement: Refinement, values?: readonly SlotValue[], scope?: EvaluationScope, observed?: Point): InstantiatedClaim {
      const registered = registry.get(refinement) ?? reject("claim", "Refinement was not registered by this instance");
      return registered(values, scope, observed);
    },
  });
}

export type SlotValue = Readonly<{ name: string; origin: EvidenceSlot["origin"]; value: Point }>;
export type InstantiatedClaim = Readonly<{ model: ResolvedModel; declarationId: string; entry: string; args: readonly Point[]; prerequisites: readonly AnnotationPrerequisite[] }>;
