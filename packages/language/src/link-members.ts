import { rejectCycles, type Edge } from "./link-graph.ts";
import {
  has, nameOf, rules, SpecificationError, tokens,
  type MemberDeclaration, type MemberKind, type RuleNode, type Span, type Symbol, type TokenNode,
} from "./model.ts";
import { requiresBindingLeaves } from "./requires-bindings.ts";

type Occurrence = RuleNode | TokenNode;
type Bindings = ReadonlyMap<string, Symbol>;
type Scope = Readonly<{ values: Bindings; slots: Bindings }>;
type RecordReference = (span: Span, segments: readonly string[], targetId: string) => void;
const empty: Bindings = new Map();
const blank: Scope = { values: empty, slots: empty };
const behaviorKinds = ["typestate", "session", "role", "composition"] as const;
const operationSlots = ["context", "input", "next", "output"];

export function segmentsOf(reference: RuleNode): string[] {
  return rules(reference, "name").map(nameOf);
}

function occurrenceName(node: Occurrence): string {
  return node.kind === "rule" ? nameOf(node) : node.text;
}

function unique<T extends Occurrence>(nodes: readonly T[], label: string): Map<string, T> {
  const names = new Map<string, T>();
  for (const node of nodes) {
    const name = occurrenceName(node);
    if (names.has(name)) throw new SpecificationError(`Duplicate ${label} ${JSON.stringify(name)}`, node.span);
    names.set(name, node);
  }
  return names;
}

function firstProjectionField(node: RuleNode): Occurrence | undefined {
  const separator = node.children[1];
  return separator?.kind === "token" && separator.type === "DOT" ? node.children[2] : undefined;
}

/** Resolve only the syntax-directed subset. Projection sorts and evaluation are not inferred. */
export function linkMembers(
  members: readonly MemberDeclaration[], symbols: Symbol[], record: RecordReference,
  resolve: (source: MemberDeclaration, reference: RuleNode) => MemberDeclaration,
): void {
  const participants = new Map<string, Bindings>();
  const typestateAliases = new Map<string, Bindings>();
  const actionUses: { endpoint: MemberDeclaration; name: RuleNode }[] = [];
  const resolved = new Map<RuleNode, MemberDeclaration>();
  const picks: RuleNode[] = [];
  for (const { id, kind, syntax } of members) {
    if (kind !== "session") continue;
    const list = rules(syntax, "names")[0];
    const names = unique(rules(list, "name"), "participant");
    if (names.size < 2) throw new SpecificationError("Session requires at least two participants", list.span);
    const peers = new Map<string, Symbol>();
    for (const [name, node] of names) {
      const peer: Symbol = { id: `${id}/binding:participant:${JSON.stringify(name)}`, name, kind: "binding", span: node.span };
      peers.set(name, peer);
      symbols.push(peer);
    }
    participants.set(id, peers);
  }

  function read(node: Occurrence, scope: Bindings, label = "binding"): Symbol {
    const name = occurrenceName(node);
    const target = scope.get(name);
    if (!target) throw new SpecificationError(`Unknown ${label} ${JSON.stringify(name)}`, node.span);
    record(node.span, [name], target.id);
    return target;
  }

  for (const declaration of members) {
    const { id, syntax } = declaration;
    const paths = new Map<Occurrence, string>();
    function index(node: Occurrence, path: string): void {
      paths.set(node, path);
      if (node.kind === "rule") node.children.forEach((child, i) => index(child, `${path}.${i}`));
    }
    index(syntax, "0");

    function bind(node: Occurrence, role: string, name = occurrenceName(node)): Symbol {
      const symbol: Symbol = { id: `${id}/binding:${role}:${paths.get(node)}:${name}`, name, kind: "binding", span: node.span };
      symbols.push(symbol);
      return symbol;
    }
    function withValue(scope: Scope, symbol: Symbol): Scope {
      return { ...scope, values: new Map(scope.values).set(symbol.name, symbol) };
    }
    function withSlot(scope: Scope, symbol: Symbol): Scope {
      return { ...scope, slots: new Map(scope.slots).set(symbol.name, symbol) };
    }
    function reference(node: RuleNode, kinds?: readonly MemberKind[], arity?: number): MemberDeclaration {
      const target = resolve(declaration, node);
      if (kinds && !kinds.includes(target.kind)) {
        throw new SpecificationError(`Expected ${kinds.join(" or ")} reference, got ${target.kind} ${target.id}`, node.span);
      }
      if (arity !== undefined) {
        const count = rules(target.syntax, "parameter").length;
        if (arity !== count) throw new SpecificationError(`Wrong arity for ${target.id}: expected ${count}, got ${arity}`, node.span);
      }
      resolved.set(node, target);
      return target;
    }

    type Field = Readonly<{ name: Occurrence; type: RuleNode }>;
    const fields = (node: RuleNode): Field[] => rules(node, "field").map((field) => ({
      name: rules(field, "name")[0], type: rules(field, "typeExpr")[0],
    }));
    // Track edges by resolved binder identity. Nested binders using the same
    // spelling neither create sibling edges nor erase outer dependencies.
    const fieldOwners = new Map<string, { active?: Edge[] }>();
    function dependentFields(entries: readonly Field[], outer: Scope, label: string): Scope {
      unique(entries.map(({ name }) => name), label);
      const values = new Map(outer.values);
      const graph = new Map<string, Edge[]>();
      const group: { active?: Edge[] } = {};
      const declared = entries.map(({ name }) => {
        const value = occurrenceName(name);
        if (outer.values.has(value)) throw new SpecificationError(`Field ${JSON.stringify(value)} shadows an outer binding`, name.span);
        const binding = bind(name, label);
        values.set(value, binding);
        const edges: Edge[] = [];
        graph.set(binding.id, edges);
        fieldOwners.set(binding.id, group);
        return edges;
      });
      const scope = { ...outer, values };
      entries.forEach(({ type }, i) => {
        group.active = declared[i];
        visit(type, scope);
      });
      for (const key of graph.keys()) fieldOwners.delete(key);
      rejectCycles(graph, "Dependent field cycle");
      return scope;
    }
    function readValue(node: TokenNode, scope: Scope): void {
      const target = read(node, node.type === "IDENT" ? scope.values : scope.slots);
      fieldOwners.get(target.id)?.active?.push({ targetId: target.id, span: node.span });
    }

    let contextMembers: Bindings = empty;
    let contextRequires: Bindings = empty;
    let operationEquation = false;
    let refinementSlots: readonly string[] | undefined;

    function aliases(node: RuleNode, label: string): Bindings {
      const entries = rules(node, "namedRef");
      unique(entries.map((entry) => rules(entry, "name")[0]), label);
      const result = new Map<string, Symbol>();
      for (const entry of entries) {
        const name = rules(entry, "name")[0];
        result.set(nameOf(name), bind(name, label));
        reference(rules(entry, "reference")[0], ["operation"]);
      }
      return result;
    }

    function bindingPaths(call: RuleNode): void {
      const seen = new Set<string>();
      const prefixes = new Set<string>();
      for (const { path, span } of requiresBindingLeaves(call)) {
        const key = JSON.stringify(path);
        if (seen.has(key) || prefixes.has(key)) throw new SpecificationError("Duplicate or overlapping required relation binding", span);
        for (let i = 1; i < path.length; i++) {
          const prefix = JSON.stringify(path.slice(0, i));
          if (seen.has(prefix)) throw new SpecificationError("Duplicate or overlapping required relation binding", span);
          prefixes.add(prefix);
        }
        seen.add(key);
      }
    }

    function visit(node: RuleNode, scope: Scope): void {
      switch (node.rule) {
        case "projection": {
          const base = tokens(node)[0];
          readValue(base, scope);
          const field = firstProjectionField(node);
          if (field && base.type === "CONTEXT") {
            if (field.kind === "token" && field.type === "REQUIRES") {
              throw new SpecificationError("Operation requires aliases are not value projections", field.span);
            }
            read(field, contextMembers, "context field");
          }
          if (field && refinementSlots && (base.type === "ABSTRACT" || base.type === "CONCRETE") &&
              !refinementSlots.includes(occurrenceName(field))) {
            throw new SpecificationError(`Unavailable refinement slot ${JSON.stringify(occurrenceName(field))}`, field.span);
          }
          return;
        }
        case "requiresCall": {
          read(tokens(node)[0], scope.slots);
          read(rules(node, "name")[0], contextRequires, "operation requires alias");
          bindingPaths(node);
          break;
        }
        case "typeExpr":
          if (has(node, "PICK")) picks.push(node);
          break;
        case "typeAtom": {
          const [name] = rules(node, "reference");
          if (name) reference(name, ["type"], actuals(node));
          if (has(node, "PRODUCT")) {
            dependentFields(fields(node), scope, "product field");
            return;
          }
          if (has(node, "SUM")) unique(fields(node).map(({ name }) => name), "sum tag");
          if (has(node, "RELATION")) {
            visit(rules(node, "typeExpr")[0], scope);
            visit(rules(node, "predicate")[0], withSlot(scope, bind(tokens(node)[0], "relation", "self")));
            return;
          }
          break;
        }
        case "predicateCall":
          reference(rules(node, "reference")[0], ["predicate"], actuals(node));
          break;
        case "predicateAtom": {
          const [behavior] = rules(node, "reference");
          if (behavior) reference(behavior, behaviorKinds);
          break;
        }
        case "quantifier": {
          const binder = rules(node, "binder")[0];
          visit(binder, scope);
          visit(rules(node, "predicate")[0], withValue(scope, bind(tokens(binder)[0], "quantifier")));
          return;
        }
        case "matchCase": {
          const types = rules(node, "typeExpr");
          if (types.length > 1 && !operationEquation) throw new SpecificationError("Match 'to' requires an operation equation", types[1].span);
          for (const type of types) visit(type, scope);
          const name = tokens(node).find(({ type }) => type === "IDENT")!;
          visit(rules(node, "predicate")[0], withValue(scope, bind(name, "match")));
          return;
        }
        case "termAtom": {
          if (has(node, "BEHAVIOR_GRAPH")) reference(rules(node, "reference")[0], behaviorKinds);
          if (has(node, "MAP") || has(node, "FILTER")) {
            const [source, body] = rules(node, "term");
            const name = tokens(node).find(({ type }) => type === "IDENT")!;
            const role = has(node, "MAP") ? "map" : "filter";
            visit(source, scope);
            visit(body ?? rules(node, "predicate")[0], withValue(scope, bind(name, role)));
            return;
          }
          break;
        }
        case "globalStep":
        case "localStep": {
          const peerNames = rules(node, "name");
          if (node.rule === "globalStep") {
            const peers = participants.get(id)!;
            for (const peer of peerNames) read(peer, peers, "participant");
            if (peerNames.length === 2 && nameOf(peerNames[0]) === nameOf(peerNames[1])) {
              throw new SpecificationError("Session send cannot target its sender", peerNames[1].span);
            }
          }
          const [message] = rules(node, "reference");
          if (message) reference(message, ["operation"]);
          const cases = rules(node, node.rule === "globalStep" ? "globalCase" : "localCase");
          unique(cases.map((entry) => rules(entry, "name")[0]), "protocol case");
          break;
        }
        case "reference":
          // The syntax position, not the spelling or a value binder, selects
          // which namespace/kind of declaration the enclosing rule can use.
          return;
      }
      for (const child of node.children) if (child.kind === "rule") visit(child, scope);
    }

    switch (declaration.kind) {
      case "type":
      case "predicate": {
        const parameters = rules(syntax, "parameter");
        unique(parameters.map((node) => tokens(node)[0]), "parameter");
        let scope = blank;
        for (const parameter of parameters) {
          visit(parameter, scope);
          scope = withValue(scope, bind(tokens(parameter)[0], "parameter"));
        }
        const [type] = rules(syntax, "typeExpr");
        if (type) visit(type, scope);
        const [predicate] = rules(syntax, "predicate");
        if (predicate) visit(predicate, declaration.kind === "type"
          ? withSlot(scope, bind(tokens(syntax)[0], "type", "self")) : scope);
        break;
      }
      case "operation": {
        const [context] = rules(syntax, "context");
        if (context) {
          const state = tokens(context).find(({ type }) => type === "STATE");
          const entries = fields(context);
          if (state) entries.unshift({ name: state, type: rules(context, "typeExpr")[0] });
          contextMembers = dependentFields(entries, blank, "context field").values;
          contextRequires = aliases(context, "operation requires alias");
        }
        const origin = rules(syntax, "name")[0];
        let scope = blank;
        for (const slot of operationSlots) {
          const at = syntax.children.findIndex((child) => child.kind === "token" && child.type === slot.toUpperCase());
          const token = syntax.children[at];
          if (at >= 0) visit(syntax.children[at + 2] as RuleNode, scope);
          scope = withSlot(scope, bind(at >= 0 ? token : context && slot === "context" ? tokens(context)[0] : origin, "operation", slot));
        }
        const [equation] = rules(syntax, "equation");
        operationEquation = true;
        if (equation) visit(equation, scope);
        break;
      }
      case "constraint": {
        const scope = dependentFields(fields(syntax), blank, "variable");
        visit(rules(syntax, "equation")[0], scope);
        break;
      }
      case "typestate": {
        for (const type of rules(syntax, "typeExpr")) visit(type, blank);
        const values = aliases(syntax, "typestate operation alias");
        typestateAliases.set(id, values);
        const [predicate] = rules(syntax, "predicate");
        if (predicate) visit(predicate, withSlot({ ...blank, values }, bind(tokens(syntax)[0], "typestate", "self")));
        break;
      }
      case "refinement": {
        const [parent, child] = rules(syntax, "reference");
        const abstract = reference(parent, ["type", "operation", "role", "session", "typestate"]);
        const concrete = reference(child, [refinementPairs[abstract.kind]!]);
        const [abstractSlot, concreteSlot] = tokens(syntax).filter(({ type }) => type === "ABSTRACT" || type === "CONCRETE");
        const concreteScope = withSlot(blank, bind(concreteSlot, "refinement"));
        const pairScope = withSlot(concreteScope, bind(abstractSlot, "refinement"));
        const [gluing] = rules(syntax, "gluing");
        const [inputs] = rules(syntax, "inputGluing");
        if (abstract.kind === "operation") {
          if (!inputs) throw new SpecificationError("Operation refinement requires inputs gluing", gluing.span);
          refinementSlots = operationSlots.slice(0, 2);
          visit(inputs, pairScope);
          refinementSlots = operationSlots;
        } else if (inputs) {
          throw new SpecificationError("Inputs gluing requires an operation refinement", inputs.span);
        }
        visit(gluing, has(gluing, "ABSTRACTION") ? concreteScope : pairScope);
        const [actions] = rules(syntax, "actions");
        if (actions) {
          const keys: RuleNode[] = [];
          for (let i = 1; i < actions.children.length - 2; i += 3) {
            const key = actions.children[i] as RuleNode;
            const target = actions.children[i + 2];
            keys.push(key);
            if (concrete.kind === "typestate") actionUses.push({ endpoint: concrete, name: key });
            if (abstract.kind === "typestate" && target.kind === "rule") actionUses.push({ endpoint: abstract, name: target });
          }
          unique(keys, "refinement action");
        }
        break;
      }
      case "role": {
        const [node] = rules(syntax, "reference");
        if (has(syntax, "PROJECT")) {
          const session = reference(node, ["session"]);
          read(rules(syntax, "name")[1], participants.get(session.id)!, "participant");
        } else if (has(syntax, "CONJUGATE")) reference(node, ["role"]);
        else visit(syntax, blank);
        break;
      }
      case "composition": {
        const session = reference(rules(syntax, "reference")[0], ["session"]);
        const peers = participants.get(session.id)!;
        const entries = rules(syntax, "namedRef");
        const names = unique(entries.map((entry) => rules(entry, "name")[0]), "participant assignment");
        for (const entry of entries) {
          read(rules(entry, "name")[0], peers, "participant");
          reference(rules(entry, "reference")[0], ["refinement"]);
        }
        for (const name of peers.keys()) {
          if (!names.has(name)) throw new SpecificationError(`Missing participant assignment ${JSON.stringify(name)}`, syntax.span);
        }
        break;
      }
      default:
        visit(syntax, blank);
    }
  }
  for (const { endpoint, name } of actionUses) {
    read(name, typestateAliases.get(endpoint.id)!, "typestate operation alias");
  }
  checkCompositions(members, resolved);
  checkPicks(picks, resolved);
}

function actuals(node: RuleNode): number {
  const [args] = rules(node, "terms");
  return args ? rules(args, "term").length : 0;
}

const refinementPairs: Partial<Record<MemberKind, MemberKind>> = {
  type: "type", operation: "operation", role: "typestate", session: "session", typestate: "composition",
};

function checkCompositions(members: readonly MemberDeclaration[], resolved: ReadonlyMap<RuleNode, MemberDeclaration>): void {
  for (const { kind, syntax } of members) {
    if (kind !== "composition") continue;
    const session = resolved.get(rules(syntax, "reference")[0]);
    for (const entry of rules(syntax, "namedRef")) {
      const occurrence = rules(entry, "reference")[0];
      const step = resolved.get(occurrence)!;
      const [parent, child] = rules(step.syntax, "reference").map((node) => resolved.get(node)!);
      if (parent.kind !== "role" || child.kind !== "typestate") {
        throw new SpecificationError("Composition requires a role-to-typestate refinement", occurrence.span);
      }
      if (has(parent.syntax, "PROJECT")) {
        const projectedSession = resolved.get(rules(parent.syntax, "reference")[0]);
        const projectedPeer = nameOf(rules(parent.syntax, "name")[1]);
        const peer = nameOf(rules(entry, "name")[0]);
        if (session !== projectedSession || peer !== projectedPeer) {
          throw new SpecificationError(`Projected role does not match composition participant ${JSON.stringify(peer)}`, occurrence.span);
        }
      }
    }
  }
}

function checkPicks(picks: readonly RuleNode[], resolved: ReadonlyMap<RuleNode, MemberDeclaration>): void {
  // Shape depends on syntax and resolved type identities, never on actual values.
  const memo = new Map<RuleNode, ReadonlySet<string> | undefined>();
  function shape(node: RuleNode): ReadonlySet<string> | undefined {
    if (memo.has(node)) return memo.get(node);
    const chain: RuleNode[] = [];
    let tags: ReadonlySet<string> | undefined;
    let current = node;
    while (!memo.has(current)) {
      memo.set(current, undefined); // Recursing through aliases does not establish a finite table.
      chain.push(current);
      const atom = rules(current, "typeAtom")[0];
      if (has(atom, "SUM")) {
        tags = new Set(rules(atom, "field").map((field) => nameOf(rules(field, "name")[0])));
        break;
      }
      if (has(atom, "RESULT")) {
        tags = new Set(["Ok", "Err"]);
        break;
      }
      const [ref] = rules(atom, "reference");
      const [inner] = rules(ref ? resolved.get(ref)!.syntax : atom, "typeExpr");
      if (!inner || (!ref && !has(atom, "LPAREN") && !has(atom, "RELATION"))) break;
      current = inner;
      if (memo.has(current)) tags = memo.get(current);
    }
    for (const type of chain.reverse()) {
      const [selection] = rules(type, "names");
      if (selection) {
        if (!tags) throw new SpecificationError("Pick base does not have a statically known sum shape", rules(type, "typeAtom")[0].span);
        const names = unique(rules(selection, "name"), "selected tag");
        for (const [name, occurrence] of names) {
          if (!tags.has(name)) throw new SpecificationError(`Unknown sum tag ${JSON.stringify(name)}`, occurrence.span);
        }
        tags = new Set(names.keys());
      }
      memo.set(type, tags);
    }
    return tags;
  }
  for (const node of picks) shape(node);
}
