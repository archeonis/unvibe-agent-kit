import { elaborateMembers } from "./elaborate.ts";
import { rejectCycles, type Edge } from "./link-graph.ts";
import { isV8CoreName, linkMember } from "./link-members.ts";
import {
  atStart, declarationId, nameOf, rules, tokens, SpecificationError,
  type ContractLink, type Declaration, type LoadedDocument, type MemberDeclaration, type ModuleContract,
  type ModuleDeclaration, type ResolvedReference, type RuleNode, type Span, type Specification, type Symbol,
} from "../core/model.ts";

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

export function resolveDocuments(entries: readonly string[], files: readonly LoadedDocument[], revision: "v7" | "v8"): Specification {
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
      const span = tokens(declaration.syntax)[1].span;
      if (revision === "v8" && isV8CoreName(declaration.name)) throw new SpecificationError(`Reserved Core name ${declaration.name}`, span);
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
      if (clause.kind !== "rule" || (clause.rule !== "requiresBlock" && clause.rule !== "providesBlock")) continue;
      if (clauses.has(clause.rule)) {
        throw new SpecificationError(`Duplicate ${clause.rule === "providesBlock" ? "provides" : "requires"} clause`, clause.span);
      }
      clauses.set(clause.rule, clause);
    }
    const requirements = clauses.get("requiresBlock");
    if (requirements) requiresClauses.set(module.id, requirements);
    const provides = new Map<string, ContractLink>();
    const section = clauses.get("providesBlock");
    for (const node of section ? tokens(section).filter(({ type }) => type === "IDENT") : []) {
      const target = member([module.name, node.text], node.span);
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
    const required = contracts.get(module.id)!.requires;
    const edges: Edge[] = [];
    for (const selector of section ? rules(section, "qualifiedSymbol") : []) {
      const [provider, , name] = tokens(selector);
      const { span } = selector;
      const segments = [provider.text, name.text] as const;
      if (segments[0] === module.name) throw new SpecificationError("Module cannot require its own declaration", span);
      const target = member(segments, span);
      if (!exported.has(target.id)) throw new SpecificationError(`Required declaration ${target.id} is private`, span);
      if (required.has(target.id)) throw new SpecificationError(`Duplicate require ${target.id}`, span);
      required.set(target.id, { targetId: target.id, segments, span });
      edges.push({ targetId: target.ownerId, span });
      record(span, segments, target.id);
    }
    const seenWildcards = new Set<string>();
    for (const selector of section ? rules(section, "wildcard") : []) {
      const name = nameOf(selector);
      const id = declarationId([name]);
      const { span } = selector;
      if (id === module.id) throw new SpecificationError("Module cannot require its own declaration", span);
      const provider = modules.get(id);
      if (!provider || !inClosure(span.file, provider.syntax.span.file)) {
        throw new SpecificationError(`Unknown required module ${id}`, span);
      }
      if (seenWildcards.has(id)) throw new SpecificationError(`Duplicate wildcard require ${id}`, span);
      seenWildcards.add(id);
      edges.push({ targetId: id, span });
      record(span, [name], id);
      for (const [targetId, link] of contracts.get(id)!.provides) {
        if (!required.has(targetId)) required.set(targetId, { ...link, span });
      }
    }
    moduleEdges.set(module.id, edges);
  }
  rejectCycles(moduleEdges, "Module dependency cycle");

  for (const source of members) {
    const required = contracts.get(source.ownerId)!.requires;
    linkMember(source, ({ segments, span, headSpan, mayBeConstructor }) => {
      const [head, tail] = segments;
      if (tail !== undefined && modules.has(declarationId([head]))) {
        const target = member([head, tail], span);
        if (target.ownerId !== source.ownerId) {
          if (!exported.has(target.id)) throw new SpecificationError(`Declaration ${target.id} is private`, span);
          if (!required.has(target.id)) throw new SpecificationError(`Missing explicit requires for ${target.id}`, span);
        }
        record(span, segments, target.id);
        return target;
      }
      const matches = [...required.values()].filter(({ segments }) => segments[1] === head);
      const local = declarations.get(declarationId([source.segments[0], head]));
      if (matches.length > 1 || (revision === "v8" && local && matches.length)) {
        throw new SpecificationError(`Ambiguous name ${JSON.stringify(head)}`, headSpan);
      }
      const id = local?.id ?? matches[0]?.targetId;
      if (id) {
        record(headSpan, [head], id);
        const target = declarations.get(id);
        if (target?.kind !== "module") return target;
      } else if (!mayBeConstructor) throw new SpecificationError(`Unknown name ${JSON.stringify(head)}`, headSpan);
    }, (owner, head, field) => {
      const name = nameOf(head);
      const visible = contracts.get(owner.ownerId)!.requires;
      if (field) {
        const target = declarations.get(declarationId([name, nameOf(rules(field, "valueName")[0] ?? field)]));
        if (target && target.kind !== "module" && (target.ownerId === owner.ownerId || visible.has(target.id))) return target;
        return undefined;
      }
      const matches = [...visible.values()].filter(({ segments }) => segments[1] === name);
      if (matches.length > 1) return undefined;
      const target = declarations.get(declarationId([owner.segments[0], name])) ?? declarations.get(matches[0]?.targetId ?? "");
      return target?.kind === "module" ? undefined : target;
    }, revision);
  }

  // v7 formation rules do not apply to v8's descriptor algebra.
  const elaboratedReferences = revision === "v8" ? references : elaborateMembers(members, references, inClosure);

  const linkedContracts: ModuleContract[] = [...contracts].map(([moduleId, { requires, provides }]) => ({
    moduleId, requires: [...requires.values()], provides: [...provides.values()],
  }));
  const exports = linkedContracts.flatMap(({ moduleId, provides }) => provides.map(({ targetId, segments }) => ({
    moduleId, targetId, name: segments[1],
  })));
  return { ...(revision === "v8" ? { revision } : {}), entry: entries[0], entries, files, symbols, references: elaboratedReferences, contracts: linkedContracts, exports };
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
