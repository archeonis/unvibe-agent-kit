import type { AstDeclaration, AstModule, Expression, ModuleClause } from "../core/ast.ts";
import { rejectCycles, type Edge } from "./link-graph.ts";
import { isCoreName, linkMember } from "./link-members.ts";
import {
  atStart, declarationId, SpecificationError,
  type ContractLink, type Declaration, type LoadedDocument, type MemberDeclaration, type ModuleContract,
  type ResolvedReference, type Span, type Specification, type Symbol,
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

export function resolveDocuments(entries: readonly string[], files: readonly LoadedDocument[]): Specification {
  type LinkedMember = { ast: AstDeclaration; id: string; ownerId: string; segments: MemberDeclaration["segments"] };
  const declarations = new Map<string, LinkedMember>();
  const modules = new Map<string, AstModule>();
  const symbols: Symbol[] = [];
  const references: ResolvedReference[] = [];
  const lexicalReferences: Specification["lexicalReferences"][number][] = [];
  const bindings = new Map<string, Symbol>();
  const inClosure = closureMembership(entries, files);
  function record(span: Span, segments: readonly string[], targetId: string): void {
    references.push({ span, segments, targetId });
  }
  function symbol(node: AstModule | AstDeclaration): void {
    const { name, span } = node.name;
    if (isCoreName(name)) throw new SpecificationError(`Reserved Core name ${name}`, span);
    symbols.push({ id: node.id, kind: node.kind, name, span });
  }
  for (const { ast } of files) for (const module of ast.modules) {
    symbol(module);
    if (modules.has(module.id)) throw new SpecificationError(`Duplicate module ${module.id}`, module.name.span);
    modules.set(module.id, module);
    for (const member of module.declarations) {
      symbol(member);
      if (declarations.has(member.id)) throw new SpecificationError(`Duplicate declaration ${member.id}`, member.name.span);
      declarations.set(member.id, { ast: member, id: member.id, ownerId: module.id, segments: [module.name.name, member.name.name] });
    }
  }

  function member(segments: MemberDeclaration["segments"], span: Span): LinkedMember {
    const target = declarations.get(declarationId(segments));
    if (!target || !inClosure(span.file, target.ast.span.file)) {
      throw new SpecificationError(`Unknown declaration ${JSON.stringify(segments)}`, span);
    }
    return target;
  }

  const contracts = new Map<string, { requires: Map<string, ContractLink>; provides: Map<string, ContractLink> }>();
  const exported = new Set<string>();
  const requiresClauses = new Map<string, Extract<ModuleClause, { kind: "requires" }>>();
  for (const module of modules.values()) {
    const seen = new Set<string>();
    const provides = new Map<string, ContractLink>();
    for (const clause of module.clauses) {
      if (seen.has(clause.kind)) throw new SpecificationError(`Duplicate ${clause.kind} clause`, clause.span);
      seen.add(clause.kind);
      if (clause.kind === "requires") requiresClauses.set(module.id, clause);
      else for (const node of clause.names) {
        const target = member([module.name.name, node.name], node.span);
        if (provides.has(target.id)) throw new SpecificationError(`Duplicate provide ${target.id}`, node.span);
        provides.set(target.id, { targetId: target.id, segments: target.segments, span: node.span });
        exported.add(target.id);
        record(node.span, [node.name], target.id);
      }
    }
    contracts.set(module.id, { provides, requires: new Map() });
  }

  const moduleEdges = new Map<string, Edge[]>();
  for (const module of modules.values()) {
    const section = requiresClauses.get(module.id);
    const required = contracts.get(module.id)!.requires;
    const edges: Edge[] = [];
    for (const selector of section?.selectors ?? []) {
      if (selector.kind !== "qualified") continue;
      const { span } = selector;
      const segments = [selector.module.name, selector.member.name] as const;
      if (segments[0] === module.name.name) throw new SpecificationError("Module cannot require its own declaration", span);
      const target = member(segments, span);
      if (!exported.has(target.id)) throw new SpecificationError(`Required declaration ${target.id} is private`, span);
      if (required.has(target.id)) throw new SpecificationError(`Duplicate require ${target.id}`, span);
      required.set(target.id, { targetId: target.id, segments, span });
      edges.push({ targetId: target.ownerId, span });
      record(span, segments, target.id);
    }
    const seenWildcards = new Set<string>();
    for (const selector of section?.selectors ?? []) {
      if (selector.kind !== "wildcard") continue;
      const name = selector.module.name;
      const id = declarationId([name]);
      const { span } = selector;
      if (id === module.id) throw new SpecificationError("Module cannot require its own declaration", span);
      const provider = modules.get(id);
      if (!provider || !inClosure(span.file, provider.span.file)) {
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

  const contextualCalls = new Map<string, { tag: string; span: Span; unresolved: boolean }>();
  const noteCall = (tag: string, span: Span, unresolved = false) => {
    if (sumLabels.has(tag)) contextualCalls.set(`${span.file}\0${span.start.offset}`, { tag, span, unresolved });
  };
  const sumLabels = new Set<string>();
  const pending: unknown[] = files.map(({ ast }) => ast);
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== "object") continue;
    if ("kind" in value && value.kind === "sum") {
      for (const field of (value as Extract<Expression, { kind: "sum" }>).fields) sumLabels.add(field.label);
    }
    for (const [key, child] of Object.entries(value)) if (key !== "span" && key !== "labelSpan") pending.push(child);
  }
  for (const source of declarations.values()) {
    const required = contracts.get(source.ownerId)!.requires;
    linkMember(source.ast, ({ segments, span, headSpan, bareCall }) => {
      const [head, tail] = segments;
      if (tail !== undefined && modules.has(declarationId([head]))) {
        const target = member([head, tail], span);
        if (target.ownerId !== source.ownerId) {
          if (!exported.has(target.id)) throw new SpecificationError(`Declaration ${target.id} is private`, span);
          if (!required.has(target.id)) throw new SpecificationError(`Missing explicit requires for ${target.id}`, span);
        }
        record(span, segments, target.id);
        return;
      }
      const matches = [...required.values()].filter(({ segments }) => segments[1] === head);
      const local = declarations.get(declarationId([source.segments[0], head]));
      if (matches.length > 1 || (local && matches.length)) {
        throw new SpecificationError(`Ambiguous name ${JSON.stringify(head)}`, headSpan);
      }
      const id = local?.id ?? matches[0]?.targetId;
      if (id) {
        record(headSpan, [head], id);
      } else if (bareCall && sumLabels.has(head)) noteCall(head, headSpan, true);
      else throw new SpecificationError(`Unknown name ${JSON.stringify(head)}`, headSpan);
    }, noteCall, {
      define: (binding) => { bindings.set(binding.id, binding); },
      use: (bindingId, span) => { lexicalReferences.push({ bindingId, span }); },
    });
  }

  for (const module of modules.values()) {
    const names = new Set(module.declarations.map(({id})=>id));
    const required = contracts.get(module.id)!.requires;
    for (const refinement of module.refinements ?? []) {
      if (names.has(refinement.id)) throw new SpecificationError(`Duplicate declaration ${refinement.id}`,refinement.name.span);
      names.add(refinement.id);
      const roles = refinement.mode === "traces" ? [refinement.initial,refinement.step,refinement.gluing]
        : refinement.mode === "leadsTo" ? [refinement.claim,refinement.trigger,refinement.response]
        : refinement.mode === "reachability" ? [refinement.claim,refinement.target]
        : refinement.mode === "precedence" || refinement.mode === "neverAfter" ? [refinement.claim,refinement.first,refinement.second]
        : refinement.mode === "atMostOnce" ? [refinement.claim,refinement.first]
        : refinement.mode === "behavior" ? [refinement.claim,refinement.gluing] : [refinement.claim];
      if ("concrete" in refinement && refinement.concrete.kind === "concrete-artifact") {
        roles.push(refinement.concrete.carrier,refinement.concrete.scope);
        if (refinement.concrete.coverage) roles.push(refinement.concrete.coverage);
        if (refinement.concrete.sampling) roles.push(refinement.concrete.sampling);
      }
      if ("concrete" in refinement && refinement.concrete.kind === "observation-refinement") {
        const {observation,scope,carrier} = refinement.concrete;
        roles.push(observation,scope);
        if (carrier) roles.push(carrier);
      }
      if ("scope" in refinement && refinement.scope.kind === "model-scope") {
        const {settings,sampling,carrier,invariant,witness,cases,key,symbolic} = refinement.scope;
        for (const role of [settings,sampling,carrier,invariant,witness,cases,key,symbolic?.initial,symbolic?.next,symbolic?.terminal]) {
          if (role) roles.push(role);
        }
      }
      for (const {segments,span} of roles) {
        const target = member(segments,span);
        if (target.ownerId !== module.id && !required.has(target.id)) {
          throw new SpecificationError(`Missing explicit requires for ${target.id}`,span);
        }
        record(span,segments,target.id);
      }
    }
  }

  const linkedContracts: ModuleContract[] = [...contracts].map(([moduleId, { requires, provides }]) => ({
    moduleId, requires: [...requires.values()], provides: [...provides.values()],
  }));
  const exports = linkedContracts.flatMap(({ moduleId, provides }) => provides.map(({ targetId, segments }) => ({
    moduleId, targetId, name: segments[1],
  })));
  return { entry: entries[0], entries, files, symbols: [...symbols, ...bindings.values()], references, lexicalReferences, contextualCalls: [...contextualCalls.values()], contracts: linkedContracts, exports };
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
