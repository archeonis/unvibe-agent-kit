import { rejectCycles, type Edge } from "./link-graph.ts";
import { linkMembers, segmentsOf } from "./link-members.ts";
import {
  atStart, declarationId, nameOf, rules, SpecificationError,
  type ContractLink, type Declaration, type LoadedDocument, type MemberDeclaration, type ModuleContract,
  type ModuleDeclaration, type ResolvedReference, type RuleNode, type SatisfactionObligation, type Span, type Specification, type Symbol,
} from "./model.ts";

// A multi-entry load shares the identity index, not permissions. A shared file
// has to link in each entry that reaches it, without borrowing another root.
function closureMembership(entries: readonly string[], files: readonly LoadedDocument[]) {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const reachedBy = new Map<string, Set<string>>();
  for (const entry of entries) {
    const pending = [entry];
    while (pending.length) {
      const path = pending.pop()!;
      let roots = reachedBy.get(path);
      if (!roots) reachedBy.set(path, roots = new Set());
      if (roots.has(entry)) continue;
      roots.add(entry);
      for (const imported of byPath.get(path)!.imports) pending.push(imported.file);
    }
  }
  return (source: string, target: string) => {
    const roots = reachedBy.get(target);
    return !!roots && [...reachedBy.get(source)!].every((entry) => roots.has(entry));
  };
}

export function resolveDocuments(entries: readonly string[], files: readonly LoadedDocument[]): Specification {
  const declarations = new Map<string, Declaration>();
  const modules = new Map<string, ModuleDeclaration>();
  const members: MemberDeclaration[] = [];
  const symbols: Symbol[] = [];
  const references: ResolvedReference[] = [];
  const inClosure = closureMembership(entries, files);
  function record(span: Span, segments: readonly string[], targetId: string): void {
    references.push({ span, segments, targetId });
  }
  for (const file of files) {
    for (const declaration of file.declarations) {
      const span = rules(declaration.syntax, "name")[0].span;
      if (declarations.has(declaration.id)) {
        const label = declaration.ownerId === null ? "module" : "declaration";
        throw new SpecificationError(`Duplicate ${label} ${declaration.id}`, span);
      }
      declarations.set(declaration.id, declaration);
      symbols.push({ id: declaration.id, kind: declaration.kind, name: declaration.name, span });
      if (declaration.ownerId === null) modules.set(declaration.id, declaration);
      else members.push(declaration);
    }
  }

  function member(segments: MemberDeclaration["segments"], span: Span): MemberDeclaration {
    const target = declarations.get(declarationId(segments));
    if (!target || target.ownerId === null || !inClosure(span.file, target.syntax.span.file)) {
      throw new SpecificationError(`Unknown declaration ${JSON.stringify(segments)}`, span);
    }
    return target;
  }

  const contracts = new Map<string, { requires: Map<string, ContractLink>; provides: Map<string, ContractLink> }>();
  const exported = new Set<string>();
  const requiresClauses = new Map<string, RuleNode>();
  for (const module of modules.values()) {
    const clauses = new Map<string, RuleNode>();
    for (const wrapper of rules(module.syntax, "moduleMember")) {
      const clause = wrapper.children[0];
      if (clause.kind !== "rule" || (clause.rule !== "moduleRequires" && clause.rule !== "moduleProvides")) continue;
      if (clauses.has(clause.rule)) {
        throw new SpecificationError(`Duplicate ${clause.rule === "moduleProvides" ? "provides" : "requires"} clause`, clause.span);
      }
      clauses.set(clause.rule, clause);
    }
    const requirements = clauses.get("moduleRequires");
    if (requirements) requiresClauses.set(module.id, requirements);
    const provides = new Map<string, ContractLink>();
    const section = clauses.get("moduleProvides");
    for (const node of section ? rules(section, "name") : []) {
      const target = member([module.name, nameOf(node)], node.span);
      if (provides.has(target.id)) throw new SpecificationError(`Duplicate provide ${target.id}`, node.span);
      provides.set(target.id, { targetId: target.id, segments: target.segments, span: node.span });
      exported.add(target.id);
      record(node.span, [target.name], target.id);
    }
    contracts.set(module.id, { provides, requires: new Map() });
  }

  const moduleEdges = new Map<string, Edge[]>();
  for (const module of modules.values()) {
    const section = requiresClauses.get(module.id);
    const names = section ? rules(section, "name") : [];
    const required = contracts.get(module.id)!.requires;
    for (let i = 0; i < names.length; i += 2) {
      const provider = names[i];
      const name = names[i + 1];
      const span = { ...provider.span, end: name.span.end };
      const segments = [nameOf(provider), nameOf(name)] as const;
      if (segments[0] === module.name) throw new SpecificationError("Module cannot require its own declaration", span);
      const target = member(segments, span);
      if (!exported.has(target.id)) throw new SpecificationError(`Required declaration ${target.id} is private`, span);
      if (required.has(target.id)) throw new SpecificationError(`Duplicate require ${target.id}`, span);
      required.set(target.id, { targetId: target.id, segments, span });
      record(span, segments, target.id);
    }
    const seenWildcards = new Set<string>();
    for (const selector of section ? rules(section, "wildcardReference") : []) {
      const name = nameOf(rules(selector, "name")[0]);
      const id = declarationId([name]);
      const { span } = selector;
      if (id === module.id) throw new SpecificationError("Module cannot require its own declaration", span);
      const provider = modules.get(id);
      if (!provider || !inClosure(span.file, provider.syntax.span.file)) {
        throw new SpecificationError(`Unknown required module ${id}`, span);
      }
      if (seenWildcards.has(id)) throw new SpecificationError(`Duplicate wildcard require ${id}`, span);
      seenWildcards.add(id);
      record(span, [name], id);
      for (const [targetId, link] of contracts.get(id)!.provides) {
        if (!required.has(targetId)) required.set(targetId, { ...link, span });
      }
    }
    moduleEdges.set(module.id, [...required.values()].map(({ segments, span }) => ({
      targetId: declarationId([segments[0]]), span,
    })));
  }
  rejectCycles(moduleEdges, "Module dependency cycle");

  const dependencies = new Map<string, Edge[]>();
  function resolveReference(source: Declaration, node: RuleNode): MemberDeclaration {
    const segments = segmentsOf(node);
    if (segments.length !== 1 && segments.length !== 2) {
      throw new SpecificationError("Expected a local name or an exact qualified external name", node.span);
    }
    const [head, tail] = segments;
    const owner = source.segments[0];
    if (segments.length === 2 && head === owner) {
      throw new SpecificationError("Local declaration references must be unqualified", node.span);
    }
    const target = member(segments.length === 1 ? [owner, head] : [head, tail], node.span);
    if (target.ownerId !== (source.ownerId ?? source.id)) {
      if (!exported.has(target.id)) throw new SpecificationError(`Declaration ${target.id} is private`, node.span);
      if (!contracts.get(source.ownerId ?? source.id)!.requires.has(target.id)) {
        throw new SpecificationError(`Missing explicit requires for ${target.id}`, node.span);
      }
    } else if (exported.has(source.id) && !exported.has(target.id)) {
      throw new SpecificationError(`Public declaration ${source.id} depends on private declaration ${target.id}`, node.span);
    }
    const edge = { targetId: target.id, span: node.span };
    const edges = dependencies.get(source.id);
    if (edges) edges.push(edge);
    else dependencies.set(source.id, [edge]);
    record(node.span, segments, target.id);
    return target;
  }
  linkMembers(members, symbols, record, resolveReference);

  const satisfactionObligations: SatisfactionObligation[] = [];
  for (const subject of declarations.values()) {
    const clauses = subject.ownerId === null
      ? rules(subject.syntax, "moduleMember").flatMap((node) => rules(node, "satisfiesClause"))
      : rules(subject.syntax, "satisfiesClause");
    const attached = new Set<string>();
    for (const clause of clauses) {
      const [reference] = rules(clause, "reference");
      const target = resolveReference(subject, reference);
      if (target.kind !== "constraint") throw new SpecificationError(`Expected constraint reference, got ${target.kind} ${target.id}`, reference.span);
      if (attached.has(target.id)) throw new SpecificationError(`Duplicate satisfaction attachment ${target.id}`, reference.span);
      attached.add(target.id);
      satisfactionObligations.push({ subjectId: subject.id, constraintId: target.id, span: clause.span });
    }
  }
  rejectCycles(dependencies, "Predicate dependency cycle", (id) => declarations.get(id)?.kind === "predicate");

  const linkedContracts: ModuleContract[] = [...contracts].map(([moduleId, { requires, provides }]) => ({
    moduleId, requires: [...requires.values()], provides: [...provides.values()],
  }));
  const exports = linkedContracts.flatMap(({ moduleId, provides }) => provides.map(({ targetId, segments }) => ({
    moduleId, targetId, name: segments[1],
  })));
  return { entry: entries[0], entries, files, symbols, references, contracts: linkedContracts, exports, satisfactionObligations };
}

export class DeclarationNotFoundError extends SpecificationError {
  override name = "DeclarationNotFoundError";
}
export class AmbiguousDeclarationError extends SpecificationError {
  override name = "AmbiguousDeclarationError";
}

/** Host selection is deliberately separate from references written inside a module. */
export function findDeclaration(spec: Specification, target: string | readonly string[], from = spec.entry): Declaration {
  const location = atStart(from);
  const file = spec.files.find(({ path }) => path === from);
  if (!file) throw new SpecificationError("File is not part of this specification", location);
  const owned = file.declarations.filter((declaration) => declaration.ownerId !== null);
  function bare(name: string): Declaration | undefined {
    const matches = owned.filter((declaration) => declaration.name === name);
    if (matches.length > 1) {
      throw new AmbiguousDeclarationError(`Ambiguous declaration ${JSON.stringify(name)}: ${matches.map(({ id }) => id).join(", ")}`, location);
    }
    return matches[0];
  }
  const ownerIds = new Set(owned.map(({ ownerId }) => ownerId));
  for (const declaration of file.declarations) if (declaration.ownerId === null) ownerIds.add(declaration.id);
  const requiredIds = new Set(spec.contracts.filter(({ moduleId }) => ownerIds.has(moduleId))
    .flatMap(({ requires }) => requires.map(({ targetId }) => targetId)));
  const permits = (declaration: Declaration) => declaration.ownerId !== null &&
    (declaration.syntax.span.file === from || requiredIds.has(declaration.id));
  const declarations = spec.files.flatMap(({ declarations }) => declarations);
  const missing = () => new DeclarationNotFoundError(`Declaration ${JSON.stringify(target)} is not visible`, location);
  if (typeof target === "string") {
    const local = bare(target);
    if (local) return local;
    const exact = declarations.find(({ id }) => id === target);
    if (exact) {
      if (permits(exact)) return exact;
      throw missing();
    }
  }
  const segments = typeof target === "string" ? target.split(".") : target;
  if (segments.length === 1) {
    const local = bare(segments[0]);
    if (local) return local;
  } else if (segments.length === 2) {
    const id = declarationId([segments[0], segments[1]]);
    const match = declarations.find((declaration) => declaration.id === id);
    if (match && permits(match)) return match;
  }
  throw missing();
}

export type DeclarationTarget = string | readonly string[] | Readonly<{ module: readonly [name: string] }>;
export type DeclarationSelection = Readonly<{ entry: string; target: Declaration }>;

/** Select from a canonical root entry, without changing in-language visibility. */
export function selectDeclaration(spec: Specification, target: DeclarationTarget, entry?: string): DeclarationSelection {
  if (entry === undefined && spec.entries.length !== 1) {
    throw new SpecificationError("Selection requires an explicit entry for a multi-entry specification", atStart(spec.entry));
  }
  const from = entry ?? spec.entry;
  if (!spec.entries.includes(from)) {
    throw new SpecificationError("Selection entry is not a canonical specification entry", atStart(from));
  }
  if (typeof target === "string" || !("module" in target)) {
    return { entry: from, target: findDeclaration(spec, target, from) };
  }
  if (!Array.isArray(target.module) || target.module.length !== 1 || typeof target.module[0] !== "string") {
    throw new SpecificationError("Module selection requires exactly one name segment", atStart(from));
  }
  const id = declarationId(target.module);
  const inClosure = closureMembership([from], spec.files);
  for (const file of spec.files) {
    if (!inClosure(from, file.path)) continue;
    const module = file.declarations.find((declaration) => declaration.ownerId === null && declaration.id === id);
    if (module) return { entry: from, target: module };
  }
  throw new DeclarationNotFoundError(`Module ${id} is not in the selection entry's import closure`, atStart(from));
}
