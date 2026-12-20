import { SemanticStop, stop } from "../core/diagnostics.ts";
import { indexSpecification, referenceKey } from "../core/specification-index.ts";
import { atStart, nameOf, rules, tokens, type Declaration, type RuleNode, type Specification } from "../core/model.ts";
import { type Binary, type Binding, type Compilation, type Domain, type Executable, type Expression, type ScalarSort, type SemanticValue, type Sort } from "./executable-model.ts";

import { visitOuterBindings } from "../frontend/link-members.ts";

type RecursionContext = Readonly<{ structuralDepth: number; expressionDepth: number }>;
type StaticBinding = Readonly<{ span: RuleNode["span"]; sort?: OperandSort; elementSorts?: SortPath; presentListSorts?: ReadonlySet<OperandSort>; alternatives?: ReadonlySet<OperandSort>; excludedListSorts?: ReadonlySet<OperandSort>; emptyList?: true; entryFields?: EntryFields; descriptor?: true; gap: SemanticStop; recursive?: RecursionContext }>;
type Scope = ReadonlyMap<string, Binding | StaticBinding>;
type OperandSort = Sort | "List" | "Set" | "Map" | "Product" | "Scalar" | "Unit" | "Descriptor";
// One step per lookup, from the outer collection inward. Keys and
// resulting element sorts are independent facts for a map lookup.
type LookupStep = Readonly<{ sort?: OperandSort; key?: OperandSort; alternatives?: ReadonlySet<OperandSort>;
  excludedListSorts?: ReadonlySet<OperandSort>; entryFields?: EntryFields; entryKeys?: SortPath }>;
type SortPath = readonly LookupStep[];
type EntryFields = ReadonlyMap<string, SortPath>;
const scalarSorts = new Set<OperandSort>(["Int", "String", "Bool", "Null", "Scalar", "Unit"]);
const collectionSorts = new Set<OperandSort>(["List", "Set", "Map"]);
const typeConstructors = new Set(["Restricted", "List", "Set", "Map", "Literal", "Intersect", "El"]);
const isUniverse = (name: string) => /^U[₀-₉]+$/u.test(name);
const isBuiltInType = (name: string) => primitiveSort(name) !== undefined || name === "Unit" || name === "Never" || isUniverse(name) || typeConstructors.has(name);
const unsupportedUnaryCalls = new Map<string, { input: OperandSort | "Collection"; output: OperandSort; elements?: SortPath; inputElement?: OperandSort }>([
  ["cardinality", { input: "Collection", output: "Int" }],
  ["keys", { input: "Map", output: "Set" }],
  ["entries", { input: "Map", output: "Set" }],
  ["codeUnits", { input: "String", output: "List", elements: [{ sort: "Int" }] }],
  ["fromCodeUnits", { input: "List", inputElement: "Int", output: "String" }],
]);
const requiredListMemberSorts = new Set([...unsupportedUnaryCalls.values()].flatMap(({ inputElement }) => inputElement ? [inputElement] : []));
const literalShapes = new Map<string, OperandSort>([
  ["listLiteral", "List"], ["setLiteral", "Set"], ["mapBlock", "Map"], ["productBlock", "Product"],
]);
const children = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const isProjection = (node: RuleNode) => rules(node, "fieldName").length > 0 || tokens(node)[0]?.text === "[";
const primitiveSort = (name: string): ScalarSort | undefined => {
  switch (name) {
    case "Int": case "String": case "Bool": case "Null": return name;
  }
};
function invalid(node: RuleNode, reason: string): never { return stop("invalid-model", reason, node.span); }
function unsupported(node: RuleNode, reason = `Executable semantics do not support ${node.rule}`): never {
  return stop("unsupported", reason, node.span);
}

/** Compile a declaration from a loaded, resolved specification, without running it. */
export function compileExecutable(spec: Specification, declarationId: string): Compilation {
  if (spec.revision === "v8") return { kind: "unsupported", reason: "The scalar compiler does not implement v8 descriptor semantics", span: atStart(spec.entry) };
  const { declarations, references } = indexSpecification(spec);
  const root = declarations.get(declarationId);
  if (!root) return { kind: "invalid-model", reason: `Unknown declaration ${declarationId}`, span: atStart(spec.entry) };
  const active = new Map<string, RecursionContext & { changingCallDepth: number }>();
  let changingCallDepth = 0;
  let structuralTypeDepth = 0;
  let expressionDepth = 0;
  const scalarSignatures = new Set<string>();
  const compiled = new Map<string, Executable>();
  type LocalBinding = Binding | StaticBinding;
  type Signature = { params: readonly LocalBinding[]; result?: LocalBinding; scope: Scope };
  const signatures = new Map<string, Signature>();
  const activeSignatures = new Set<string>();
  // Shape facts are scoped to this elaboration and never make an expression executable.
  const unsupportedSorts = new WeakMap<RuleNode, OperandSort>();
  const elementSorts = new WeakMap<RuleNode, SortPath>();
  const entryFieldFacts = new WeakMap<RuleNode, EntryFields>();
  const operandAlternatives = new WeakMap<RuleNode, ReadonlySet<OperandSort>>();
  const excludedListSorts = new WeakMap<RuleNode, ReadonlySet<OperandSort>>();
  // Keep concrete literal evidence even when no uniform member sort exists.
  const presentListSorts = new WeakMap<RuleNode, ReadonlySet<OperandSort>>();
  const emptyListFacts = new WeakMap<RuleNode, true>();
  // Sufficient condition for emptiness: each original binding in this set
  // must be empty. Missing evidence is distinct from an empty premise set.
  const emptyListRequirements = new WeakMap<RuleNode, ReadonlySet<LocalBinding>>();
  const emptyBindingRequirements = new WeakMap<LocalBinding, ReadonlySet<LocalBinding>>();
  const descriptorFacts = new WeakMap<RuleNode, true>();
  const descriptorDomains = new WeakMap<RuleNode, true>();
  const domainElementSorts = new WeakMap<RuleNode, SortPath>();
  const domainFieldFacts = new WeakMap<RuleNode, EntryFields>();
  const domainSorts = new WeakMap<RuleNode, OperandSort>();
  const implicitEndpoints = new Set<Binding>();
  let visited = 0;
  let depth = 0;
  let nextBinding = 0;

  function bounded<T>(node: RuleNode, step: () => T): T {
    if (++visited > 30_000 || depth >= 192) return stop("exhausted", "Executable elaboration budget exhausted", node.span);
    depth++;
    try { return step(); } finally { depth--; }
  }
  const binding = (node: RuleNode, sort: ScalarSort): Binding => ({ id: nextBinding++, sort, span: node.span });
  function useRecursiveBinder(node: RuleNode, binder: StaticBinding, applied: boolean): never {
    const entry = binder.recursive!;
    if (applied || expressionDepth !== entry.expressionDepth || structuralTypeDepth <= entry.structuralDepth) {
      return invalid(node, "Recursive type binder must occur under a structural guard, not in a type computation");
    }
    throw binder.gap;
  }

  function bind(scope: Scope, name: string, binder: Binding | StaticBinding): Scope {
    const existing = scope.get(name);
    if (existing && "id" in existing && implicitEndpoints.has(existing)) {
      return stop("invalid-model", `Cannot shadow implicit refinement binder ${name}`, binder.span);
    }
    return new Map([...scope, [name, binder]]);
  }

  function signature(source: Declaration) {
    const cached = signatures.get(source.id);
    if (cached) return cached;
    const node = source.syntax;
    if (activeSignatures.has(source.id)) return unsupported(node, "Recursive signature dependencies are not supported");
    return bounded(node, () => {
      activeSignatures.add(source.id);
      try {
        let scope: Scope = new Map();
        const params = rules(node, "parameters").flatMap((list) => rules(list, "parameter")).map((param) => {
          const name = tokens(param)[0].text;
          const parameter = annotationBinding(param, rules(param, "valueExpression")[0], scope);
          scope = bind(scope, name, parameter);
          return parameter;
        });
        const result = source.kind === "term" ? annotationBinding(node, rules(node, "valueExpression")[0], scope) : undefined;
        const callable = { params, result, scope };
        signatures.set(source.id, callable);
        return callable;
      } finally { activeSignatures.delete(source.id); }
    });
  }

  function declaration(source: Declaration): Executable {
    const cached = compiled.get(source.id);
    if (cached) return cached;
    const node = source.syntax;
    const entry = active.get(source.id);
    if (entry !== undefined) {
      // A structural step guards a cycle only on the type-construction path.
      // A collection descriptor inspected inside a predicate/value expression
      // does not descend into a smaller member of the enclosing recursive type.
      if (source.kind === "type" && expressionDepth === entry.expressionDepth && structuralTypeDepth > entry.structuralDepth) {
        return unsupported(node, "Guarded recursive types are not executable");
      }
      if (scalarSignatures.has(source.id)) return invalid(node, "Recursive scalar dependency has no structurally decreasing inductive argument");
      return unsupported(node, "Recursive executable dependencies are not supported");
    }
    return bounded(node, () => {
      active.set(source.id, { structuralDepth: structuralTypeDepth, expressionDepth, changingCallDepth });
      try {
        const [body] = rules(node, "expression");
        const parameters = rules(node, "parameters").flatMap((list) => rules(list, "parameter"));
        const header = { declarationId: source.id, span: node.span };
        let plan: Executable;
        if (source.kind === "type") {
          if (parameters.length) return unsupported(node, "Parameterized types are not supported");
          scalarSignatures.add(source.id); // A named alias cycle is not a guarded recursive binder.
          plan = { ...header, kind: "type", domain: domain(body, new Map()) };
        } else if (source.kind === "term" || source.kind === "predicate") {
          const { params, result, scope } = signature(source);
          if (params.every(({ sort }) => sort !== undefined && scalarSorts.has(sort))) scalarSignatures.add(source.id);
          // Unsupported annotations do not stop static checking of the body.
          // Only executable bindings can be emitted in a callable plan.
          if (params.some((param) => "gap" in param) || result && "gap" in result) {
            const expected = source.kind === "predicate" ? "Prop" : result?.sort;
            expression(body, scope, expected === "Prop" || expected === "Int" || expected === "Bool" || expected === "String" || expected === "Null" ? expected : undefined);
          }
          const scalarParams = params.map((param) => { if ("gap" in param) throw param.gap; return param; });
          if (result && "gap" in result) throw result.gap;
          plan = { ...header, kind: source.kind, params: scalarParams, body: expression(body, scope, result?.sort ?? "Prop") };
        } else if (source.kind === "refinement") {
          if (parameters.length || !tokens(node).some(({ text }) => text === "abstraction")) {
            return unsupported(node, "Executable refinement checks require a non-parameterized abstraction");
          }
          const [abstractType, concreteType] = rules(node, "valueExpression");
          const abstract = domain(abstractType, new Map());
          const concrete = domain(concreteType, new Map());
          const binder = binding(concreteType, concrete.sort);
          implicitEndpoints.add(binder);
          plan = { ...header, kind: "abstraction", abstract, concrete, binder,
            mapping: value(body, bind(new Map(), "concrete", binder)) };
        } else {
          return unsupported(node, `Declaration kind ${source.kind} is not executable`);
        }
        compiled.set(source.id, plan);
        return plan;
      } finally {
        active.delete(source.id);
        scalarSignatures.delete(source.id);
      }
    });
  }

  function domainBinding(node: RuleNode, location: RuleNode, gap: SemanticStop): StaticBinding {
    return { span: location.span, sort: domainSorts.get(node), elementSorts: domainElementSorts.get(node),
      entryFields: domainFieldFacts.get(node), descriptor: descriptorDomains.get(node), gap };
  }

  function annotationBinding(location: RuleNode, node: RuleNode, scope: Scope): LocalBinding {
    try {
      const result = domain(node, scope);
      if (result.kind !== "primitive") return unsupported(node, "Executable parameter and term result annotations require a primitive scalar type");
      return binding(location, result.sort);
    } catch (error) {
      if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      return domainBinding(node, location, error);
    }
  }

  const bindingOrigins = new WeakMap<LocalBinding, LocalBinding>();
  const expressionOrigins = new WeakMap<RuleNode, LocalBinding>();
  // Bindings whose list members are guaranteed to survive in a result.
  const retainedListBindings = new WeakMap<RuleNode, ReadonlySet<LocalBinding>>();
  const retainedByBinding = new WeakMap<LocalBinding, ReadonlySet<LocalBinding>>();
  const letBodyScopes = new WeakMap<RuleNode, Scope>();

  function bindingOrigin(node: RuleNode | undefined, scope: Scope): LocalBinding | undefined {
    while (node) {
      const origin = expressionOrigins.get(node);
      if (origin) return origin;
      if (node.rule === "valueName") {
        const binding = scope.get(nameOf(node));
        return binding && (bindingOrigins.get(binding) ?? binding);
      }
      const parts = children(node);
      if (parts.length !== 1 || tokens(node).some(({ text }) => text !== "(" && text !== ")")) return undefined;
      [node] = parts;
    }
  }

  function onlyForwardsStructuralArguments(caller: readonly LocalBinding[], callee: readonly LocalBinding[], scope: Scope, call?: RuleNode): boolean {
    const args = call ? rules(call, "argument") : [];
    const inputs = new Set(caller);
    return args.length === callee.length && args.every((arg, index) => {
      // Scalar results cannot be strict structural subvalues of a scalar.
      // Composite slots must forward a whole input; a computed value or
      // projection might descend and cannot be classified by this check.
      const sort = callee[index].sort;
      if (sort && scalarSorts.has(sort)) return true;
      const origin = bindingOrigin(rules(arg, "expression")[0], scope);
      return origin !== undefined && inputs.has(origin);
    });
  }

  function admitCall(node: RuleNode, scope: Scope, params: readonly LocalBinding[], call?: RuleNode) {
    const supplied = call ? rules(call, "argument") : [];
    if (supplied.length !== params.length) return invalid(node, `Expected ${params.length} arguments, received ${supplied.length}`);
    let gap: SemanticStop | undefined;
    const args: Expression[] = [];
    for (const [index, arg] of supplied.entries()) {
      const [operand] = rules(arg, "expression");
      const param = params[index];
      try {
        if (!operand) return invalid(arg, "A value argument cannot be a binder");
        if ("gap" in param) {
          const actual = knownOperandSort(operand, scope);
          if (param.sort && !mayHaveOperandSort(operand, actual, param.sort)) {
            return invalid(operand, `Expected ${param.sort}, found ${actual}`);
          }
          gap ??= param.gap;
        } else args.push(expression(operand, scope, param.sort));
      } catch (error) {
        if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
        gap ??= error;
      }
    }
    return { args, gap };
  }

  function reference(head: RuleNode, suffix?: RuleNode): { target: Declaration; qualified: boolean } | undefined {
    const link = references.get(referenceKey(head));
    const target = link && declarations.get(link.targetId);
    if (!link || !target) return undefined;
    if (link.segments.length === 1) return { target, qualified: false };
    const field = suffix && rules(suffix, "fieldName")[0];
    if (!field || link.segments.length !== 2 || field.span.end.offset !== link.span.end.offset) return undefined;
    return { target, qualified: true };
  }

  function rejectScalarDomain(node: RuleNode, scope: Scope): never {
    // Use normal expression typing for forms such as let and if. If that
    // cannot elaborate a type-valued expression, preserve its unsupported
    // diagnostic; a successfully elaborated scalar/Prop is never a type.
    try {
      const result = expression(node, scope);
      return invalid(node, `Expected a type, found ${result.sort}`);
    } catch (error) {
      if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      const sort = knownUnsupportedSort(node);
      // Product syntax is shared by descriptors and values; expression shape
      // alone does not classify an unsupported product as a value here.
      if (sort && sort !== "Product") return invalid(node, `Expected a type, found ${sort}`);
      throw error;
    }
  }

  function admitProjection(sort: OperandSort | undefined, suffix: RuleNode, scope: Scope,
    result?: { node: RuleNode; elements: SortPath | undefined; remaining: readonly RuleNode[]; entryFields?: EntryFields }): void {
    let elements = result?.elements ?? [];
    let depth = 0;
    let entryFields = result?.entryFields;
    let projected: LookupStep | undefined;
    const suffixes = [suffix, ...(result?.remaining ?? [])];
    for (const part of suffixes) {
      if (sort === "Product" && entryFields) {
        const field = rules(part, "fieldName")[0];
        const name = field && nameOf(rules(field, "valueName")[0] ?? field);
        const path = name === undefined ? undefined : entryFields.get(name);
        if (!path?.length) return;
        elements = path;
        projected = elements[0];
        depth = 1;
        sort = projected.sort;
        entryFields = projected.entryFields;
        continue;
      }
      if (sort && scalarSorts.has(sort)) return invalid(part, "Cannot project, index or apply a scalar expression");
      if (sort === "Descriptor" && tokens(part)[0]?.text === "[") return invalid(part, "Cannot index a type descriptor");
      if (sort === "Set" && isProjection(part)) return invalid(part, "Set values cannot be indexed or projected");
      if (sort !== "List" && sort !== "Map") return;
      const [index] = rules(part, "expression");
      if (!index) {
        if (sort === "List") return invalid(part, "List values require an index, not a field selection");
        return;
      }
      try {
        if (sort === "List") expression(index, scope, "Int");
        else {
          const actual = knownOperandSort(index, scope);
          const key = elements[depth]?.key;
          if (actual === "Prop" || (key && !mayHaveOperandSort(index, actual, key))) {
            return invalid(index, key ? `Expected ${key} map key, found ${actual}` : "A map key must be a value");
          }
        }
      }
      catch (error) {
        if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      }
      projected = elements[depth++];
      sort = projected?.sort;
      entryFields = projected?.entryFields;
    }
    if (result && sort && projected) {
      if (sort === "Descriptor") descriptorFacts.set(result.node, true);
      else unsupportedSorts.set(result.node, sort);
      if (projected.alternatives) operandAlternatives.set(result.node, projected.alternatives);
      if (projected.excludedListSorts) excludedListSorts.set(result.node, projected.excludedListSorts);
      if (entryFields) entryFieldFacts.set(result.node, entryFields);
      if (depth < elements.length) elementSorts.set(result.node, elements.slice(depth));
    }
  }

  function classifyProjectionBase(node: RuleNode, scope: Scope, suffix: RuleNode, resultNode: RuleNode, remaining: readonly RuleNode[]): void {
    try {
      expression(node, scope);
    } catch (error) {
      if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      const known = knownUnsupportedSort(node);
      if (known) {
        if (known === "Prop" || scalarSorts.has(known)) return invalid(suffix, "Cannot project or index a scalar expression or proposition");
        admitProjection(known, suffix, scope, { node: resultNode, elements: knownFact(node, elementSorts), entryFields: knownFact(node, entryFieldFacts), remaining });
        throw error; // A known composite value is not a type-position expression.
      }
      // Constructor applications can be known descriptors even when their
      // underlying domain's value sort cannot be inferred.
      if (knownFact(node, descriptorFacts) && tokens(suffix)[0]?.text === "[") {
        return invalid(suffix, "Cannot index a type descriptor");
      }
      // Classify a grouped type descriptor before rejecting its suffix.
      checkKnownTypeSuffix(suffix, () => domain(node, scope), () => domainSorts.get(node));
    }
  }

  function checkKnownTypeSuffix<T>(suffix: RuleNode | undefined, elaborateBase: () => T, knownSort: () => OperandSort | undefined): T {
    try { return elaborateBase(); }
    catch (error) {
      if (suffix && error instanceof SemanticStop && error.diagnostic.kind === "unsupported") {
        const sort = knownSort();
        if (sort && (scalarSorts.has(sort) || tokens(suffix)[0]?.text === "[")) {
          return invalid(suffix, "Cannot index a type descriptor or project or apply a scalar type descriptor");
        }
      }
      throw error;
    }
  }

  function completeDomain(base: Domain, suffix?: RuleNode): Domain {
    if (suffix) return invalid(suffix, "Cannot project, index or apply a scalar type descriptor");
    return base;
  }

  function domain(node: RuleNode, scope: Scope): Domain {
    return bounded(node, () => {
      const descend = (part: RuleNode): Domain => {
        try { return domain(part, scope); }
        finally {
          retainFact(node, part, domainSorts);
          retainFact(node, part, domainElementSorts);
          retainFact(node, part, domainFieldFacts);
          retainFact(node, part, descriptorDomains);
        }
      };
      const parts = children(node);
      if (node.rule === "postfix") {
        const [primary, first, next] = parts;
        const [head] = rules(primary, "valueName");
        if (!head) {
          if (!first) return descend(primary);
          // Check the projected result, rather than demanding that the base
          // itself be a type. The expression path retains known result sorts
          // and validates the suffix, just as for a named base.
          if (isProjection(first)) return rejectScalarDomain(node, scope);
          return checkKnownTypeSuffix(first, () => completeDomain(descend(primary), first), () => domainSorts.get(node));
        }
        const name = nameOf(head);
        const local = scope.get(name);
        if (local) {
          if ("gap" in local && local.recursive) return useRecursiveBinder(head, local, first !== undefined);
          // In a projection the binding is the base, not the result. The
          // expression path diagnoses scalar bases but leaves composite lookup unsupported.
          if (first && isProjection(first)) return rejectScalarDomain(node, scope);
          // The shared product syntax may denote a descriptor or a value.
          // A static Product shape alone does not establish a model error.
          if (local.sort !== undefined && local.sort !== "Product") return invalid(node, `Expected a type, found ${local.sort} binding ${name}`);
          if ("gap" in local) throw local.gap;
        }
        const sort = primitiveSort(name);
        if (sort && !(first && rules(first, "fieldName").length)) {
          domainSorts.set(node, sort);
          return completeDomain({ kind: "primitive", sort, span: node.span }, first);
        }
        if (name === "Restricted" && first && tokens(first)[0]?.text === "(") {
          if (next && tokens(next)[0]?.text === "[") return invalid(next, "Cannot index a type descriptor");
          const args = rules(first, "argument");
          const baseExpression = args[0] && rules(args[0], "expression")[0];
          const lambda = args[1] && rules(args[1], "binderBody")[0];
          const ids = lambda && tokens(lambda).filter(({ type }) => type === "IDENT");
          if (args.length !== 2 || !baseExpression || !lambda || ids?.length !== 1) return invalid(node, "Restricted needs a base and one predicate binder");
          return checkKnownTypeSuffix(next, () => {
            const body = rules(lambda, "expression")[0];
            let base: Domain;
            try { base = domain(baseExpression, scope); }
            catch (error) {
              if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
              const baseSort = domainSorts.get(baseExpression);
              // A restriction filters membership; it does not change the
              // structure of the base's values or the predicate binder.
              const elements = domainElementSorts.get(baseExpression);
              if (baseSort) domainSorts.set(node, baseSort);
              if (elements && !next) domainElementSorts.set(node, elements);
              if (!next) retainFact(node, baseExpression, domainFieldFacts);
              const descriptor = descriptorDomains.get(baseExpression);
              if (descriptor && !next) descriptorDomains.set(node, descriptor);
              const binder = domainBinding(baseExpression, lambda, error);
              expression(body, bind(scope, ids[0].text, binder), "Prop");
              throw error;
            }
            domainSorts.set(node, base.sort);
            const binder = binding(lambda, base.sort);
            const predicate = expression(body, bind(scope, ids[0].text, binder), "Prop");
            return completeDomain({ kind: "restricted", sort: base.sort, base, binder, predicate, span: node.span }, next);
          }, () => domainSorts.get(node));
        }
        const linked = reference(head, first);
        if (!linked) {
          if (isBuiltInType(name)) {
            const index = parts.slice(1).find((part) => tokens(part)[0]?.text === "[");
            if (index) return invalid(index, "Cannot index a type descriptor");
            if (isUniverse(name) && !first) descriptorDomains.set(node, true);
            if (name === "Unit" && !first) domainSorts.set(node, "Unit");
          }
          if (unsupportedUnaryCalls.has(name)) return rejectScalarDomain(node, scope);
          if (name === "El" && first && tokens(first)[0]?.text === "(") {
            const args = rules(first, "argument");
            const [operand] = args.length === 1 ? rules(args[0], "expression") : [];
            if (!operand) return invalid(first, "El needs one type-valued argument");
            expressionDepth++;
            try { domain(operand, scope); }
            finally { expressionDepth--; }
            return unsupported(node, "Executable type computations are not supported");
          }
          if (name === "Intersect" && first && tokens(first)[0]?.text === "(") {
            const args = rules(first, "argument");
            if (!args.length) return invalid(first, "Intersect needs at least one type argument");
            const domains = args.map((arg) => {
              const [operand] = rules(arg, "expression");
              if (!operand) return invalid(arg, "Intersect requires type arguments");
              try { domain(operand, scope); }
              catch (error) {
                if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
              }
              return { sort: domainSorts.get(operand), elements: domainElementSorts.get(operand), fields: domainFieldFacts.get(operand) };
            });
            const sort = domains.find(part => part.sort)?.sort;
            if (sort && domains.every(part => !part.sort || part.sort === sort)) {
              if (next && scalarSorts.has(sort)) return invalid(next, "Cannot project, index or apply a scalar type descriptor");
              if (!next) {
                domainSorts.set(node, sort);
                const members = intersectPaths(domains.flatMap(part => part.elements ? [part.elements] : []));
                if (members.length) domainElementSorts.set(node, members);
                const fields = intersectFields(domains.flatMap(part => part.fields ? [part.fields] : []));
                if (fields) domainFieldFacts.set(node, fields);
              }
            }
            return unsupported(node, "Executable intersections are not supported");
          }
          if (name === "Literal" && first && tokens(first)[0]?.text === "(") {
            const args = rules(first, "argument");
            const [operand] = args.length === 1 ? rules(args[0], "expression") : [];
            if (!operand) return invalid(first, "Literal needs one value argument");
            // A singleton inherits the operand's value sort even when its
            // membership is not executable. Keep that fact for outer binders.
            const sort = knownOperandSort(operand, scope);
            if (sort === "Prop") return invalid(operand, "Literal needs a value, not a proposition");
            if (!next && sort === "Descriptor") descriptorDomains.set(node, true);
            if (sort && sort !== "Descriptor" && !next) {
              domainSorts.set(node, sort);
              const elements = knownFact(operand, elementSorts);
              if (elements?.length) domainElementSorts.set(node, elements);
              const fields = knownFact(operand, entryFieldFacts);
              if (fields) domainFieldFacts.set(node, fields);
            }
            if (sort && scalarSorts.has(sort) && next) return invalid(next, "Cannot project, index or apply a scalar type descriptor");
            return unsupported(node, "Executable singleton types are not supported");
          }
          if ((name === "List" || name === "Set" || name === "Map") && first && tokens(first)[0]?.text === "(") {
            const args = rules(first, "argument");
            const arity = name === "Map" ? 2 : 1;
            if (args.length !== arity) return invalid(first, `${name} expects ${arity} type arguments`);
            let keySort: OperandSort | undefined;
            let lookupSorts: SortPath | undefined;
            for (const [index, arg] of args.entries()) {
              const [operand] = rules(arg, "expression");
              const [binder] = rules(arg, "binderBody");
              let type = operand;
              let inner = scope;
              if (name === "Map" && index === 1 && binder) {
                const names = tokens(binder).filter(({ type }) => type === "IDENT");
                if (names.length !== 1) return invalid(binder, "Map needs one key binder");
                type = rules(binder, "expression")[0];
                const gap = new SemanticStop({ kind: "unsupported", reason: "Dependent Map types are not executable", span: binder.span });
                // A universe key is a descriptor, not an ordinary value
                // masquerading as a domain in the dependent codomain.
                inner = bind(scope, names[0].text, { sort: keySort === "Descriptor" ? undefined : keySort,
                  descriptor: keySort === "Descriptor" ? true : undefined, span: binder.span, gap });
              }
              if (!type) return invalid(arg, `${name} requires type arguments`);
              // Collection member types preserve recursive references below
              // a structural step; a guard before entering a cycle does not.
              structuralTypeDepth++;
              try { domain(type, inner); }
              catch (error) {
                if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
              } finally { structuralTypeDepth--; }
              const memberSort = descriptorDomains.has(type) ? "Descriptor" : domainSorts.get(type);
              if (index === 0) keySort = memberSort;
              // For a map, lookup follows the codomain, not the key type.
              if (name === "Map" ? index === 1 && (memberSort || keySort) : memberSort) {
                lookupSorts = [{ sort: memberSort, entryFields: domainFieldFacts.get(type), ...(name === "Map" ? { key: keySort } : {}) }, ...(domainElementSorts.get(type) ?? [])];
              }
            }
            if (!next) {
              domainSorts.set(node, name);
              if (lookupSorts) domainElementSorts.set(node, lookupSorts);
            }
          }
          return unsupported(node, `Executable type ${name} is not supported`);
        }
        const { target } = linked;
        if (target.kind === "predicate") return invalid(node, "A proposition is not a type");
        if (target.kind === "term") {
          if (parts.slice(linked.qualified ? 2 : 1).some(isProjection)) return rejectScalarDomain(node, scope);
          const { result, params } = signature(target);
          const call = parts[linked.qualified ? 2 : 1];
          const { gap } = admitCall(node, scope, params, call);
          // A product singleton may contain a type descriptor. Its shape
          // alone cannot establish that the call returns an ordinary value.
          if (result && "gap" in result && (!result.sort || result.sort === "Product")) throw gap ?? result.gap;
          return invalid(node, "A value-returning term is not a type");
        }
        if (target.kind !== "type") return unsupported(node, "Applied or dependent types are not supported");
        const typeSuffixes = parts.slice(linked.qualified ? 2 : 1);
        const [suffix] = typeSuffixes;
        const indexSuffix = typeSuffixes.find((part) => tokens(part)[0]?.text === "[");
        if (indexSuffix) return invalid(indexSuffix, "Cannot index a type descriptor");
        if (suffix && tokens(suffix)[0]?.text === "(") {
          admitCall(node, scope, signature(target).params, suffix);
          return unsupported(node, "Parameterized type evaluation is not supported");
        }
        const body = rules(target.syntax, "expression")[0];
        try {
          const plan = checkKnownTypeSuffix(suffix, () => declaration(target), () => domainSorts.get(body));
          if (plan.kind !== "type") return invalid(node, "Expected a type declaration");
          domainSorts.set(node, plan.domain.sort);
          return completeDomain(plan.domain, suffix);
        } finally {
          if (!suffix) {
            retainFact(node, body, domainSorts);
            retainFact(node, body, domainElementSorts);
            retainFact(node, body, domainFieldFacts);
            retainFact(node, body, descriptorDomains);
          }
        }
      }
      if (node.rule === "primary" && parts.length === 1) {
        if (tokens(node)[0]?.text === "(") return descend(parts[0]);
        const [descriptor] = parts;
        if (descriptor.rule === "recursiveType") {
          const identifier = tokens(descriptor).find(({ type }) => type === "IDENT")!;
          const [body] = rules(descriptor, "valueExpression");
          const gap = new SemanticStop({ kind: "unsupported", reason: "Guarded recursive types are not executable", span: descriptor.span });
          const recursive = { structuralDepth: structuralTypeDepth, expressionDepth };
          domain(body, bind(scope, identifier.text, { span: identifier.span, gap, recursive }));
          throw gap;
        }
        if (descriptor.rule === "productBlock" || descriptor.rule === "sumBlock") {
          const fields = rules(descriptor, "field");
          const gap = new SemanticStop({ kind: "unsupported", reason: `Executable semantics do not support ${descriptor.rule}`, span: descriptor.span });
          let fieldScope = scope;
          if (descriptor.rule === "productBlock") {
            domainSorts.set(node, "Product");
            // Dependent fields have lexical names but no executable bindings
            // here. Do not mistake them for module-level references.
            for (const field of fields) {
              const [label] = rules(field, "fieldName");
              const [identifier] = rules(label, "valueName");
              if (identifier) fieldScope = bind(fieldScope, nameOf(identifier), { span: label.span, gap });
            }
          }
          // Fields and variant payloads descend into a strict subvalue.
          // Continue past unsupported fields to check their siblings too.
          const fieldFacts = new Map<string, SortPath>();
          const seenFields = new Set<string>();
          structuralTypeDepth++;
          try {
            for (const field of fields) {
              const [type] = rules(field, "expression");
              let sort: OperandSort | undefined;
              try { sort = domain(type, fieldScope).sort; }
              catch (error) {
                if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
                sort = descriptorDomains.has(type) ? "Descriptor" : domainSorts.get(type);
              }
              const [label] = rules(field, "fieldName");
              if (descriptor.rule !== "productBlock" || !label) continue;
              const name = nameOf(rules(label, "valueName")[0] ?? label);
              if (seenFields.has(name)) fieldFacts.delete(name);
              else if (sort) fieldFacts.set(name, [{ sort, entryFields: domainFieldFacts.get(type) }, ...(domainElementSorts.get(type) ?? [])]);
              seenFields.add(name);
            }
          } finally { structuralTypeDepth--; }
          if (fieldFacts.size) domainFieldFacts.set(node, fieldFacts);
          throw gap;
        }
      }
      if (parts.length === 1 && tokens(node).length === 0 && wrappers.has(node.rule)) return descend(parts[0]);
      return rejectScalarDomain(node, scope);
    });
  }

  const wrappers = new Set(["expression", "letValue", "iffExpression", "implication", "disjunction", "conjunction", "negation",
    "comparison", "valueExpression", "collectionExpression", "additive", "multiplicative", "unary"]);

  // An unsupported expression can hide a nonstructural back edge under
  // syntax we do not elaborate (intrinsics, quantifiers, etc.). Walk only
  // resolved references, not source spellings, and do not diagnose a cycle
  // among unrelated declarations as recursion of the enclosing type.
  const referencesByFile = new Map<string, Specification["references"][number][]>();
  let indexedReferences = false;
  function rejectOpaqueRecursion(node: RuleNode, scope: Scope): void {
    const recursiveNames = [...scope].filter(([, binder]) => "gap" in binder && binder.recursive &&
      binder.recursive.expressionDepth < expressionDepth).map(([name]) => name);
    if (recursiveNames.length) {
      visitOuterBindings(node, recursiveNames,
        (span) => stop("invalid-model", "Recursive type binder cannot occur in a predicate or value expression", span),
        (span) => { if (++visited > 30_000) stop("exhausted", "Executable elaboration budget exhausted", span); },
        ({ headSpan }) => memberAt(headSpan),
        (_owner, head) => memberAt(head.span));
    }
    function memberAt(span: RuleNode["span"]) {
      const linked = references.get(referenceKey({ span }));
      const target = linked && declarations.get(linked.targetId);
      return target?.kind === "module" ? undefined : target;
    }
    if (![...active].some(([id, entry]) => entry.expressionDepth < expressionDepth && scalarSignatures.has(id))) return;
    if (!indexedReferences) {
      for (const reference of spec.references) {
        const existing = referencesByFile.get(reference.span.file);
        if (existing) existing.push(reference);
        else referencesByFile.set(reference.span.file, [reference]);
      }
      for (const file of referencesByFile.values()) file.sort((a, b) => a.span.start.offset - b.span.start.offset);
      indexedReferences = true;
    }
    function* within(root: RuleNode) {
      const { file, start, end } = root.span;
      const entries = referencesByFile.get(file) ?? [];
      let low = 0;
      let high = entries.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (entries[middle].span.start.offset < start.offset) low = middle + 1;
        else high = middle;
      }
      for (let index = low; index < entries.length && entries[index].span.start.offset < end.offset; index++) yield entries[index];
    }
    const seen = new Set<string>();
    for (const reference of within(node)) {
      const pending = [reference.targetId];
      while (pending.length) {
        if (++visited > 30_000) return stop("exhausted", "Executable elaboration budget exhausted", reference.span);
        const id = pending.pop()!;
        if (seen.has(id)) continue;
        seen.add(id);
        const target = declarations.get(id);
        if (!target || target.kind === "module") continue;
        const entry = active.get(id);
        if (entry && entry.expressionDepth < expressionDepth && scalarSignatures.has(id)) {
          const reason = target.kind === "type" ? "Recursive type occurrence in a predicate or value expression"
            : "Recursive scalar dependency has no structurally decreasing inductive argument";
          return stop("invalid-model", reason, reference.span);
        }
        for (const dependency of within(target.syntax)) pending.push(dependency.targetId);
      }
    }
  }

  function expression(node: RuleNode, scope: Scope, expected?: Sort): Expression {
    return bounded(node, () => {
      expressionDepth++;
      try {
        const result = elaborate(node, scope, expected);
        if (expected !== undefined && result.sort !== expected) return invalid(node, `Expected ${expected}, found ${result.sort}`);
        return result;
      } catch (error) {
        if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
        rejectOpaqueRecursion(node, scope);
        if (expected === undefined) throw error;
        const sort = knownUnsupportedOperandSort(node);
        const alternatives = knownFact(node, operandAlternatives);
        if (!mayHaveOperandSort(node, sort, expected)) {
          return invalid(node, `Expected ${expected}, found ${alternatives ? [...alternatives].join(" or ") : sort}`);
        }
        throw error;
      } finally { expressionDepth--; }
    });
  }

  // An operator may be outside the executable subset even when its operands
  // are not. Preserve proven formation errors without guessing unknown sorts.
  function knownOperandSort(node: RuleNode, scope: Scope): OperandSort | undefined {
    try { return expression(node, scope).sort; }
    catch (error) {
      if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      return knownUnsupportedOperandSort(node);
    }
  }

  // A descriptor is a value, but not a scalar or collection operand.
  // Keep this separate from domain checking, where descriptors are admissible.
  function knownUnsupportedOperandSort(node: RuleNode): OperandSort | undefined {
    return knownFact(node, descriptorFacts) ? "Descriptor" : knownUnsupportedSort(node);
  }

  function mayHaveOperandSort(node: RuleNode, sort: OperandSort | undefined, expected: OperandSort | "Collection"): boolean {
    const matches = (candidate: OperandSort) => expected === "Collection" ? collectionSorts.has(candidate)
      : candidate === expected || candidate === "Scalar" && scalarSorts.has(expected) || expected === "Scalar" && scalarSorts.has(candidate);
    const alternatives = knownFact(node, operandAlternatives);
    return alternatives ? [...alternatives].some(matches) : sort === undefined || matches(sort);
  }

  function knownUnsupportedSort(node: RuleNode): OperandSort | undefined {
    return knownFact(node, unsupportedSorts);
  }

  function knownFact<T>(node: RuleNode, facts: WeakMap<RuleNode, T>): T | undefined {
    // Only transparent wrappers preserve an unsupported child's sort.
    for (;;) {
      const known = facts.get(node);
      if (known) return known;
      const parts = children(node);
      if (parts.length !== 1) return undefined;
      if (node.rule === "primary" && tokens(node)[0]?.text === "(" ||
          (wrappers.has(node.rule) || node.rule === "postfix") && tokens(node).length === 0) {
        node = parts[0];
      } else return undefined;
    }
  }

  function retainFact<T>(node: RuleNode, body: RuleNode, facts: WeakMap<RuleNode, T>): void {
    const fact = knownFact(body, facts);
    if (fact !== undefined) facts.set(node, fact);
  }

  // Every conjunct constrains the same value; absence of a field or lookup
  // fact in one conjunct cannot cancel a constraint supplied by another.
  function intersectFields(inputs: EntryFields[], depth = 0): EntryFields | undefined {
    if (!inputs.length || depth >= 32) return;
    if (inputs.length === 1) return inputs[0];
    const paths = new Map<string, SortPath[]>();
    for (const fields of inputs) for (const [name, path] of fields) {
      const group = paths.get(name);
      if (group) group.push(path); else paths.set(name, [path]);
    }
    const fields = new Map<string, SortPath>();
    for (const [name, group] of paths) {
      const path = intersectPaths(group, depth + 1);
      if (path.length) fields.set(name, path);
    }
    return fields;
  }

  function intersectPaths(paths: SortPath[], depth = 0): SortPath {
    if (depth >= 32 || !paths.length) return [];
    if (paths.length === 1) return paths[0];
    const result: LookupStep[] = [];
    for (let i = 0; paths.some(path => i < path.length); i++) {
      const steps = paths.flatMap(path => path[i] ? [path[i]] : []);
      const sorts = new Set(steps.flatMap(step => step.sort ? [step.sort] : []));
      if (sorts.size > 1 && [...sorts].every(s => scalarSorts.has(s))) sorts.delete('Scalar');
      if (sorts.size > 1) break;
      const keys = intersectPaths(steps.flatMap(step => { const key = mapKeyPath(step); return key ? [key] : []; }), depth + 1);
      result.push({ sort: [...sorts][0], key: keys[0]?.sort, entryKeys: keys.length ? keys : undefined,
        entryFields: intersectFields(steps.flatMap(step => step.entryFields ? [step.entryFields] : []), depth + 1),
        excludedListSorts: new Set(steps.flatMap(step => [...(step.excludedListSorts ?? [])])),
        alternatives: steps.map(step => step.alternatives).filter(a => a !== undefined)
          .reduce<ReadonlySet<OperandSort> | undefined>((a, b) => a ? new Set([...a].filter(s => b.has(s))) : b, undefined) });
    }
    return result;
  }

  function commonSortPath(a: SortPath | undefined, b: SortPath | undefined, depth = 0, fuel = { remaining: 4096 }): SortPath {
    if (!a || !b || depth >= 32) return [];
    if (a === b) return a;
    const common: LookupStep[] = [];
    for (let index = 0; index < a.length && index < b.length && fuel.remaining > 0; index++) {
      fuel.remaining--;
      const left = a[index].sort;
      const right = b[index].sort;
      // Unequal scalar sorts still rule out a collection result. Do not
      // invent a precise sort or extend the path past a scalar member.
      const sort = left === right ? left : left && right && scalarSorts.has(left) && scalarSorts.has(right) ? "Scalar" : undefined;
      const key = a[index].key === b[index].key ? a[index].key : undefined;
      const entryKeys = commonSortPath(mapKeyPath(a[index]), mapKeyPath(b[index]), depth + 1, fuel);
      if (!sort && !key && !entryKeys.length) break;
      const possibilities = (step: LookupStep): ReadonlySet<OperandSort> | undefined =>
        step.alternatives ?? (step.sort && step.sort !== "Scalar" ? new Set([step.sort]) : undefined);
      const first = sort === "Scalar" ? possibilities(a[index]) : undefined;
      const second = sort === "Scalar" ? possibilities(b[index]) : undefined;
      const alternatives = first && second ? new Set([...first, ...second]) : undefined;
      const sharedExclusions = sort === "List" ? [...(a[index].excludedListSorts ?? [])]
        .filter((member) => b[index].excludedListSorts?.has(member)) : [];
      const entryFields = sort === "Product" ? commonEntryFields(a[index].entryFields, b[index].entryFields, depth + 1, fuel) : undefined;
      common.push({ sort, key, alternatives, entryFields, entryKeys: entryKeys.length ? entryKeys : undefined,
        excludedListSorts: sharedExclusions.length ? new Set(sharedExclusions) : undefined });
      if (!sort) break;
    }
    return common;
  }

  function mapKeyPath(step: LookupStep | undefined): SortPath | undefined {
    return step?.entryKeys ?? (step?.key ? [{ sort: step.key }] : undefined);
  }

  function commonEntryFields(a: EntryFields | undefined, b: EntryFields | undefined, depth = 0, fuel = { remaining: 4096 }): EntryFields | undefined {
    if (!a || !b) return;
    const fields = new Map<string, SortPath>();
    for (const [name, path] of a) {
      if (fuel.remaining <= 0) break;
      fuel.remaining--;
      const common = commonSortPath(path, b.get(name), depth, fuel);
      if (common.length) fields.set(name, common);
    }
    if (fields.size) return fields;
  }

  function operandPath(node: RuleNode, sort: OperandSort | undefined): SortPath {
    return sort ? [{ sort, alternatives: knownFact(node, operandAlternatives), excludedListSorts: knownFact(node, excludedListSorts),
      entryFields: knownFact(node, entryFieldFacts) }, ...(knownFact(node, elementSorts) ?? [])] : [];
  }

  function staticMapKey(node: RuleNode, scope: Scope): { value?: SemanticValue; sort?: OperandSort } {
    try {
      let plan = expression(node, scope);
      const sort = plan.sort;
      let negate = false;
      while (plan.kind === "unary" && plan.op === "-") {
        negate = !negate;
        plan = plan.operand;
      }
      if (plan.kind === "literal") return { sort, value: negate && typeof plan.value === "bigint" ? -plan.value : plan.value };
      return { sort };
    } catch (error) {
      if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
      return { sort: knownUnsupportedOperandSort(node) };
    }
  }

  function mentionsBinding(root: RuleNode, names: ReadonlySet<string>): boolean {
    // Syntactic overapproximation: a shadowing name or field label can make
    // this return true, but must never cause us to assume independence.
    const pending = [root];
    while (pending.length) {
      const part = pending.pop()!;
      if (++visited > 30_000) return stop("exhausted", "Executable elaboration budget exhausted", part.span);
      if (part.rule === "valueName" && names.has(nameOf(part))) return true;
      for (const child of children(part)) pending.push(child);
    }
    return false;
  }

  function preservesIterationBound(root: RuleNode, scope: Scope, accumulator: LocalBinding, name: string,
    sort: "List" | "Product"): boolean {
    // A conditional selects either branch; list concatenation combines
    // members. When each leaf is the accumulator or an independent value,
    // a bound shared by the seed and body also holds on later iterations.
    const pending = [{ part: root, scope, dependent: new Set([name]) }];
    while (pending.length) {
      const { part, scope, dependent } = pending.pop()!;
      if (++visited > 30_000) return stop("exhausted", "Executable elaboration budget exhausted", part.span);
      if (bindingOrigin(part, scope) === accumulator ||
          (knownUnsupportedSort(part) === sort && !mentionsBinding(part, dependent))) continue;
      const parts = children(part);
      const operators = tokens(part);
      if (part.rule === "letExpression") {
        const [binder, initial, body] = parts;
        const inner = letBodyScopes.get(part);
        if (!inner) return false;
        const alias = bindingOrigin(initial, scope) === accumulator;
        if (!alias && mentionsBinding(initial, dependent)) return false;
        // Independence is deliberately conservative under shadowing; the
        // actual identity check uses the original lexical binding objects.
        pending.push({ part: body, scope: inner, dependent: alias ? new Set([...dependent, nameOf(binder)]) : dependent });
      } else if (part.rule === "ifExpression" && parts.length === 3 && operators[0]?.text === "if") {
        // Both result paths must preserve the bound; the condition was
        // checked separately and need not be known or invariant.
        for (const branch of parts.slice(1)) pending.push({ part: branch, scope, dependent });
      } else if (sort === "List" && part.rule === "additive" && operators.length && operators.every(({ text }) => text === "++")) {
        for (const child of parts) pending.push({ part: child, scope, dependent });
      } else if (parts.length === 1 && (part.rule === "primary" && operators[0]?.text === "(" ||
          (wrappers.has(part.rule) || part.rule === "postfix") && !operators.length)) {
        pending.push({ part: parts[0], scope, dependent });
      } else return false;
    }
    return true;
  }

  function emptinessRequirements(node: RuleNode): ReadonlySet<LocalBinding> | undefined {
    return knownFact(node, emptyListFacts) ? new Set() : knownFact(node, emptyListRequirements);
  }

  function recordEmptiness(node: RuleNode, premises: ReadonlySet<LocalBinding>): void {
    if (premises.size) emptyListRequirements.set(node, premises);
    else emptyListFacts.set(node, true);
  }

  function joinEmptiness(node: RuleNode, parts: readonly RuleNode[]): void {
    const premises = new Set<LocalBinding>();
    for (const part of parts) {
      const required = emptinessRequirements(part);
      if (!required) return;
      for (const binder of required) premises.add(binder);
    }
    recordEmptiness(node, premises);
  }

  function sharedMemberBound(left: RuleNode, right: RuleNode): SortPath {
    const a = knownFact(left, elementSorts);
    const b = knownFact(right, elementSorts);
    // An empty list adds no possible member sort. This says nothing about
    // whether an index is in bounds or whether a particular member exists.
    if (knownFact(left, emptyListFacts)) return b ?? [];
    if (knownFact(right, emptyListFacts)) return a ?? [];
    return commonSortPath(a, b);
  }

  function sharedCollectionFacts(left: RuleNode, right: RuleNode, result?: RuleNode): SortPath {
    const elements = sharedMemberBound(left, right);
    if (!result) return elements;
    if (elements.length) elementSorts.set(result, elements);
    // A definite bad member must be present in either possible result:
    // the seed (zero iterations) or the accumulator-independent body.
    const otherMembers = new Set(knownListMemberSorts(right));
    const sharedMembers = new Set(knownListMemberSorts(left).filter((sort) => otherMembers.has(sort)));
    if (sharedMembers.size) presentListSorts.set(result, sharedMembers);
    const otherExcluded = knownFact(right, excludedListSorts);
    const sharedExcluded = new Set([...(knownFact(left, excludedListSorts) ?? [])].filter((sort) => otherExcluded?.has(sort)));
    if (sharedExcluded.size) excludedListSorts.set(result, sharedExcluded);
    return elements;
  }

  function joinExcludedListSorts(node: RuleNode, ...parts: RuleNode[]): void {
    const excluded = new Set(parts.flatMap((part) => [...(knownFact(part, excludedListSorts) ?? [])]));
    if (excluded.size) excludedListSorts.set(node, excluded);
  }

  function knownListMemberSorts(node: RuleNode): OperandSort[] {
    const sorts = [...(knownFact(node, presentListSorts) ?? [])];
    const member = knownFact(node, elementSorts)?.[0]?.sort;
    if (member) sorts.push(member);
    return sorts;
  }

  function retainBodySorts(node: RuleNode, body: RuleNode): void {
    retainFact(node, body, unsupportedSorts);
    retainFact(node, body, elementSorts);
    retainFact(node, body, presentListSorts);
    retainFact(node, body, descriptorFacts);
    retainFact(node, body, operandAlternatives);
    retainFact(node, body, excludedListSorts);
    retainFact(node, body, retainedListBindings);
    retainFact(node, body, entryFieldFacts);
    retainFact(node, body, emptyListFacts);
    retainFact(node, body, emptyListRequirements);
  }

  function value(node: RuleNode, scope: Scope): Expression & { sort: ScalarSort } {
    try {
      const result = expression(node, scope);
      if (result.sort === "Prop") return invalid(node, "A proposition is not a scalar value");
      return result as Expression & { sort: ScalarSort };
    } catch (error) {
      if (error instanceof SemanticStop && error.diagnostic.kind === "unsupported" && knownUnsupportedSort(node) === "Prop") {
        return invalid(node, "A proposition is not a scalar value");
      }
      throw error;
    }
  }

  function admitOperands<T extends readonly unknown[]>(node: RuleNode, sort: Sort,
    operands: { [K in keyof T]: () => T[K] }): T {
    let gap: SemanticStop | undefined;
    const plans = operands.map((operand) => {
      try { return operand(); }
      catch (error) {
        if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
        gap ??= error;
        return undefined;
      }
    });
    if (gap) {
      // All independent operands were checked. Preserve the operator's
      // result sort for callers without producing a partial executable.
      unsupportedSorts.set(node, sort);
      throw gap;
    }
    return plans as unknown as T;
  }

  function elaborate(node: RuleNode, scope: Scope, expected?: Sort): Expression {
    const parts = children(node);
    const [left, middle, right] = parts;
    const operators = tokens(node).map(({ text }) => text);
    const span = node.span;
    const binary = (op: Binary, a: Expression, b: Expression, sort: Sort): Expression => ({ kind: "binary", op, left: a, right: b, sort, span });
    if (parts.length === 1 && operators.length === 0 && wrappers.has(node.rule)) return expression(left, scope, expected);
    switch (node.rule) {
      case "letExpression": {
        let initial: ReturnType<typeof value>;
        try { initial = value(middle, scope); }
        catch (error) {
          if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
          const sort = knownUnsupportedSort(middle);
          if (sort === "Prop") return invalid(middle, "A proposition is not a scalar value");
          const binder: StaticBinding = { sort, elementSorts: knownFact(middle, elementSorts),
            presentListSorts: knownFact(middle, presentListSorts), alternatives: knownFact(middle, operandAlternatives),
            descriptor: knownFact(middle, descriptorFacts), excludedListSorts: knownFact(middle, excludedListSorts),
            emptyList: knownFact(middle, emptyListFacts), entryFields: knownFact(middle, entryFieldFacts), span: left.span, gap: error };
          // Even an unsupported initializer can establish binding identity
          // when elaboration discovers that a nested let returns an alias.
          const origin = bindingOrigin(middle, scope);
          if (origin) bindingOrigins.set(binder, origin);
          const retained = knownFact(middle, retainedListBindings);
          if (retained) retainedByBinding.set(binder, retained);
          const emptiness = emptinessRequirements(middle);
          if (emptiness) emptyBindingRequirements.set(binder, emptiness);
          const inner = bind(scope, nameOf(left), binder);
          letBodyScopes.set(node, inner);
          try {
            unsupportedSorts.set(node, expression(right, inner, expected).sort);
          } catch (bodyError) {
            if (!(bodyError instanceof SemanticStop) || bodyError.diagnostic.kind !== "unsupported") throw bodyError;
            retainBodySorts(node, right);
          }
          const bodyOrigin = bindingOrigin(right, inner);
          if (bodyOrigin) expressionOrigins.set(node, bodyOrigin);
          // Even if the body does not use this binding, the initializer is
          // still unevaluable: the static binding never enters the IR.
          throw error;
        }
        const binder = binding(left, initial.sort);
        const origin = bindingOrigin(middle, scope);
        if (origin) bindingOrigins.set(binder, origin);
        const inner = bind(scope, nameOf(left), binder);
        letBodyScopes.set(node, inner);
        let body: Expression;
        try { body = expression(right, inner, expected); }
        catch (error) {
          if (error instanceof SemanticStop && error.diagnostic.kind === "unsupported") {
            retainBodySorts(node, right);
            const bodyOrigin = bindingOrigin(right, inner);
            if (bodyOrigin) expressionOrigins.set(node, bodyOrigin);
          }
          throw error;
        }
        const bodyOrigin = bindingOrigin(right, inner);
        if (bodyOrigin) expressionOrigins.set(node, bodyOrigin);
        return { kind: "let", binder, value: initial, body, sort: body.sort, span };
      }
      case "letValue":
      case "ifExpression": {
        // v7 permits proposition branches in a Bool-valued conditional. The
        // bridge belongs to the conditional, not to bare propositions.
        const branchSort = expected === "Bool" ? undefined : expected;
        let gap: SemanticStop | undefined;
        function partPlan(part: RuleNode, sort: Sort | undefined) {
          try { const plan = expression(part, scope, sort); return { plan, sort: plan.sort }; }
          catch (error) {
            if (!(error instanceof SemanticStop) || error.diagnostic.kind !== "unsupported") throw error;
            gap ??= error;
            return { plan: undefined, sort: knownUnsupportedSort(part) };
          }
        }
        const { plan: condition } = partPlan(left, "Prop");
        const yesBranch = partPlan(middle, branchSort);
        const noBranch = partPlan(right, branchSort);
        const { plan: yes, sort: yesSort } = yesBranch;
        const { plan: no, sort: noSort } = noBranch;
        if (yesSort === "Product" && noSort === "Product") {
          const fields = commonEntryFields(knownFact(middle, entryFieldFacts), knownFact(right, entryFieldFacts));
          if (fields) entryFieldFacts.set(node, fields);
        }
        if (yesSort === noSort && yesSort && collectionSorts.has(yesSort)) {
          const common = sharedMemberBound(middle, right);
          if (common.length) elementSorts.set(node, common);
          if (yesSort === "List") {
            joinEmptiness(node, [middle, right]);
            const other = knownFact(right, retainedListBindings);
            const retained = new Set([...(knownFact(middle, retainedListBindings) ?? [])].filter((binder) => other?.has(binder)));
            if (retained.size) retainedListBindings.set(node, retained);
            // An expected element type must admit both branches. Keep
            // counterevidence from either branch even when they disagree.
            const present = new Set([...knownListMemberSorts(middle), ...knownListMemberSorts(right)]);
            if (present.size) presentListSorts.set(node, present);
            joinExcludedListSorts(node, middle, right);
          }
        }
        if (knownFact(middle, descriptorFacts) && knownFact(right, descriptorFacts)) descriptorFacts.set(node, true);
        const bridgesTruth = expected === "Bool" || expected === undefined && (yesSort === "Prop" || noSort === "Prop");
        if (bridgesTruth) {
          for (const [part, sort] of [[middle, yesSort], [right, noSort]] as const) {
            if (!mayHaveOperandSort(part, sort, "Bool") && !mayHaveOperandSort(part, sort, "Prop")) {
              return invalid(part, "Bool conditionals require Bool or proposition branches");
            }
          }
          unsupportedSorts.set(node, "Bool");
        } else {
          // Both normal outcomes return the same lexical value, regardless
          // of which branch is taken. Do not elide the condition itself.
          const yesOrigin = bindingOrigin(middle, scope);
          if (yesOrigin && yesOrigin === bindingOrigin(right, scope)) expressionOrigins.set(node, yesOrigin);
        }
        if (!bridgesTruth && yesSort && noSort) {
          const sort = yesSort === noSort ? yesSort
            : scalarSorts.has(yesSort) && scalarSorts.has(noSort) ? "Scalar" : undefined;
          if (sort) unsupportedSorts.set(node, sort);
          if (sort === "Scalar") {
            const first = knownFact(middle, operandAlternatives) ?? (yesSort === "Scalar" ? undefined : [yesSort]);
            const second = knownFact(right, operandAlternatives) ?? (noSort === "Scalar" ? undefined : [noSort]);
            if (first && second) operandAlternatives.set(node, new Set([...first, ...second]));
          }
        }
        if (!condition || !yes || !no) {
          if (gap) throw gap;
          return unsupported(node);
        }
        if (bridgesTruth) return { kind: "if", condition, yes, no, sort: "Bool", span };
        if (yes.sort !== no.sort) return unsupported(node, "Executable conditionals require branches of the same scalar sort or the Bool bridge");
        return { kind: "if", condition, yes, no, sort: yes.sort, span };
      }
      case "forallBlock": case "existsBlock": {
        const gap = new SemanticStop({ kind: "unsupported", reason: "Executable quantification is not supported", span });
        let inner = scope;
        for (const clause of rules(left, "binder")) {
          const name = tokens(clause).find(({ type }) => type === "IDENT")!;
          const [source] = rules(clause, "valueExpression");
          if (tokens(clause).some(({ text }) => text === ":")) {
            inner = bind(inner, name.text, annotationBinding(clause, source, inner));
          } else {
            const sort = knownOperandSort(source, inner);
            if (sort && !collectionSorts.has(sort)) {
              return invalid(source, `Expected a collection for quantifier iteration, found ${sort}`);
            }
            const [element, ...nested] = (sort === "Map" ? undefined : knownFact(source, elementSorts)) ?? [];
            inner = bind(inner, name.text, { sort: element?.sort === "Descriptor" ? undefined : element?.sort, descriptor: element?.sort === "Descriptor" ? true : undefined,
              alternatives: element?.alternatives, excludedListSorts: element?.excludedListSorts, entryFields: element?.entryFields,
              elementSorts: nested, span: name.span, gap });
          }
        }
        admitOperands(node, "Prop", [() => expression(middle, inner, "Prop")] as const);
        unsupportedSorts.set(node, "Prop");
        throw gap;
      }
      case "primary": {
        if (operators[0] === "(" && parts.length === 1) return expression(left, scope, expected);
        if (left?.rule === "forallBlock" || left?.rule === "existsBlock") {
          unsupportedSorts.set(node, "Prop");
          return expression(left, scope, expected);
        }
        if (left) {
          if (left.rule === "sumBlock" || left.rule === "recursiveType" ||
              left.rule === "productBlock" && ["exact", "open"].includes(tokens(left)[0]?.text ?? "")) {
            descriptorFacts.set(node, true);
            domain(node, scope);
            return unsupported(node, "Executable scalar expressions do not support type values");
          }
          const shape = literalShapes.get(left.rule);
          if (shape) unsupportedSorts.set(node, shape);
          // Check literal elements without evaluating the collection. A gap
          // in one element must not hide a formation error in another.
          if (left.rule === "listLiteral" || left.rule === "setLiteral") {
            const excluded = new Set<OperandSort>();
            const paths = rules(left, "expression").map((element) => {
              const sort = knownOperandSort(element, scope);
              if (left.rule === "listLiteral") {
                for (const required of requiredListMemberSorts) {
                  if (!mayHaveOperandSort(element, sort, required)) excluded.add(required);
                }
              }
              return operandPath(element, sort);
            });
            if (excluded.size) excludedListSorts.set(node, excluded);
            if (left.rule === "listLiteral") {
              if (paths.length === 0) emptyListFacts.set(node, true);
              const present = new Set(paths.flatMap((path) => path[0]?.sort ? [path[0].sort] : []));
              if (present.size) presentListSorts.set(node, present);
            }
            // Keep only the common prefix of facts across all members.
            const common = paths.length ? paths.reduce<SortPath>((common, path) => commonSortPath(common, path), paths[0]) : [];
            if (common.length) elementSorts.set(node, common);
          } else if (left.rule === "productBlock" && tokens(left)[0]?.text === "product") {
            const fields = new Map<string, SortPath>();
            const seen = new Set<string>();
            for (const field of rules(left, "field")) {
              const [label] = rules(field, "fieldName");
              const [value] = rules(field, "expression");
              if (!value) continue;
              const path = operandPath(value, knownOperandSort(value, scope));
              if (!label) continue;
              const name = nameOf(rules(label, "valueName")[0] ?? label);
              // Do not infer a field type from an ambiguous duplicate.
              if (seen.has(name)) fields.delete(name);
              else if (path.length) fields.set(name, path);
              seen.add(name);
            }
            if (fields.size) entryFieldFacts.set(node, fields);
          } else if (left.rule === "mapBlock") {
            const keys = new Set<SemanticValue>();
            let keyPath: SortPath | undefined;
            let valuePath: SortPath | undefined;
            for (const entry of rules(left, "mapEntry")) {
              const [keyNode, entryValue] = rules(entry, "expression");
              const { value: key, sort: keySort } = staticMapKey(keyNode, scope);
              if (key !== undefined) {
                if (keys.has(key)) return invalid(keyNode, "Duplicate map key");
                keys.add(key);
              }
              const keyFacts = operandPath(keyNode, keySort);
              const valueFacts = operandPath(entryValue, knownOperandSort(entryValue, scope));
              keyPath = keyPath === undefined ? keyFacts : commonSortPath(keyPath, keyFacts);
              valuePath = valuePath === undefined ? valueFacts : commonSortPath(valuePath, valueFacts);
            }
            // Literal key evidence describes entries; it does not impose a
            // declared key domain on lookups of this unannotated map.
            if (keyPath?.length || valuePath?.length) {
              const [head, ...tail] = valuePath ?? [];
              elementSorts.set(node, [{ ...head, entryKeys: keyPath }, ...tail]);
            }
          }
          return unsupported(left);
        }
        const [token] = tokens(node);
        if (token?.type === "INTEGER") {
          if (token.text.length > 4_096) return stop("exhausted", "Integer literal exceeds elaboration budget", span);
          return { kind: "literal", sort: "Int", value: BigInt(token.text), span };
        }
        if (token?.type === "STRING") return { kind: "literal", sort: "String", value: token.value as string, span };
        if (token?.text === "unit") {
          unsupportedSorts.set(node, "Unit");
          return unsupported(node, "Executable scalar expressions do not support unit values");
        }
        if (token?.text === "null") return { kind: "literal", sort: "Null", value: null, span };
        if (token?.text === "true" || token?.text === "false") {
          return { kind: "literal", sort: expected === "Prop" ? "Prop" : "Bool", value: token.text === "true", span };
        }
        return unsupported(node);
      }
      case "postfix": {
        const [head] = rules(left, "valueName");
        if (!head) {
          if (!middle) return expression(left, scope, expected);
          if (isProjection(middle)) {
            classifyProjectionBase(left, scope, middle, node, parts.slice(2));
            return invalid(middle, "Cannot project or index a scalar expression or proposition");
          }
          return unsupported(node);
        }
        const binder = scope.get(nameOf(head));
        if (binder) {
          if ("gap" in binder && binder.recursive) return useRecursiveBinder(head, binder, middle !== undefined);
          if (middle && binder.sort && scalarSorts.has(binder.sort)) return invalid(middle, "A scalar binding cannot be projected, indexed or applied");
          if ("gap" in binder) {
            if (binder.descriptor && middle && tokens(middle)[0]?.text === "[") {
              return invalid(middle, "Cannot index a type descriptor");
            }
            if (middle && isProjection(middle)) {
              admitProjection(binder.sort, middle, scope, { node, elements: binder.elementSorts, entryFields: binder.entryFields, remaining: parts.slice(2) });
            }
            if (!middle) {
              if (binder.sort) unsupportedSorts.set(node, binder.sort);
              if (binder.elementSorts?.length) elementSorts.set(node, binder.elementSorts);
              if (binder.presentListSorts) presentListSorts.set(node, binder.presentListSorts);
              if (binder.entryFields) entryFieldFacts.set(node, binder.entryFields);
              if (binder.alternatives) operandAlternatives.set(node, binder.alternatives);
              if (binder.excludedListSorts) excludedListSorts.set(node, binder.excludedListSorts);
              if (binder.emptyList) emptyListFacts.set(node, true);
              const emptiness = emptyBindingRequirements.get(binder);
              if (emptiness) recordEmptiness(node, emptiness);
              if (binder.sort === "List") {
                retainedListBindings.set(node, new Set([binder, ...(retainedByBinding.get(binder) ?? [])]));
              }
              if (binder.descriptor) descriptorFacts.set(node, true);
            }
            throw binder.gap;
          }
          return { kind: "binding", binder, sort: binder.sort, span };
        }
        const name = nameOf(head);
        const linked = reference(head, middle);
        // Type expressions are also possible value operands (e.g. equality).
        // Use the same constructor/argument admission as in type position,
        // but do not build a scalar plan for a type value.
        if (linked?.target.kind === "type" || (!linked && isBuiltInType(name))) {
          if (!parts.slice(linked?.qualified ? 2 : 1).some(isProjection)) descriptorFacts.set(node, true);
          domain(node, scope);
          return unsupported(node, "Executable scalar expressions do not support type values");
        }
        if (!linked && name === "defined" && middle && tokens(middle)[0]?.text === "(") {
          const operands = rules(middle, "argument");
          const [operand] = operands.length === 1 ? rules(operands[0], "expression") : [];
          if (!operand) return invalid(middle, "defined needs one value argument");
          // Check operand formation without probing definedness at runtime.
          unsupportedSorts.set(node, "Prop");
          value(operand, scope);
          return unsupported(node, "Executable definedness checks are not supported");
        }
        if (!linked && (name === "repeat" || name === "fold") && middle && tokens(middle)[0]?.text === "(") {
          const operands = rules(middle, "argument");
          const [source] = operands[0] ? rules(operands[0], "expression") : [];
          const [seed] = operands[1] ? rules(operands[1], "expression") : [];
          const [lambda] = operands[2] ? rules(operands[2], "binderBody") : [];
          const binders = lambda && tokens(lambda).filter(({ type }) => type === "IDENT");
          if (operands.length !== 3 || !source || !seed || !lambda || binders?.length !== 2) {
            return invalid(middle, `${name} needs a source, a seed and a two-parameter binder`);
          }
          const sourceSort = knownOperandSort(source, scope);
          if (!mayHaveOperandSort(source, sourceSort, name === "fold" ? "Collection" : "Int")) {
            return invalid(source, `${name} requires ${name === "fold" ? "a collection" : "an Int"}, found ${sourceSort}`);
          }
          const seedSort = knownOperandSort(seed, scope);
          if (seedSort === "Prop") return invalid(seed, `${name} requires a value seed`);
          const gap = new SemanticStop({ kind: "unsupported", reason: `Executable ${name} is not supported`, span });
          const [item, accumulator] = binders;
          const [itemSort, ...nested] = name === "repeat" ? [{ sort: "Int" as const }] : (sourceSort === "Map" ? undefined : knownFact(source, elementSorts)) ?? [];
          const withItem = bind(scope, item.text, { sort: itemSort?.sort === "Descriptor" ? undefined : itemSort?.sort,
            descriptor: itemSort?.sort === "Descriptor" ? true : undefined,
            alternatives: itemSort?.alternatives, excludedListSorts: itemSort?.excludedListSorts, entryFields: itemSort?.entryFields,
            elementSorts: nested, span: item.span, gap });
          const accumulatorBinding: StaticBinding = { sort: seedSort === "Descriptor" ? undefined : seedSort,
            descriptor: seedSort === "Descriptor" ? true : undefined, alternatives: knownFact(seed, operandAlternatives),
            elementSorts: knownFact(seed, elementSorts), excludedListSorts: knownFact(seed, excludedListSorts),
            presentListSorts: knownFact(seed, presentListSorts), entryFields: knownFact(seed, entryFieldFacts), span: accumulator.span, gap };
          if (seedSort === "List") emptyBindingRequirements.set(accumulatorBinding, new Set([accumulatorBinding]));
          const inner = bind(withItem, accumulator.text, accumulatorBinding);
          const [body] = rules(lambda, "expression");
          const bodySort = knownOperandSort(body, inner);
          if (bodySort === "Prop") return invalid(body, `${name} requires a value body`);
          const seedAlternatives = knownFact(seed, operandAlternatives) ?? (seedSort ? [seedSort] : undefined);
          const bodyAlternatives = knownFact(body, operandAlternatives) ?? (bodySort ? [bodySort] : undefined);
          if ((seedAlternatives && ![...seedAlternatives].some((sort) => mayHaveOperandSort(body, bodySort, sort))) ||
              (bodyAlternatives && ![...bodyAlternatives].some((sort) => mayHaveOperandSort(seed, seedSort, sort)))) {
            return invalid(body, `${name} accumulator seed and body have incompatible sorts`);
          }
          if (!right && seedSort === "List" && bodySort === "List") {
            const seedEmpty = emptinessRequirements(seed);
            const bodyEmpty = emptinessRequirements(body);
            if (seedEmpty && bodyEmpty) {
              // Induction: the seed establishes emptiness, and an empty
              // accumulator discharges the body's self-reference premise.
              recordEmptiness(node, new Set([...seedEmpty, ...[...bodyEmpty].filter((binder) => binder !== accumulatorBinding)]));
            }
          }
          // An identity accumulator retains every seed fact for zero or
          // more iterations, including nested element facts and alternatives.
          if (bindingOrigin(body, inner) === accumulatorBinding) {
            if (!right) {
              retainBodySorts(node, seed);
              if (seedSort === "Descriptor") descriptorFacts.set(node, true);
              else if (seedSort) unsupportedSorts.set(node, seedSort);
            }
            else if (seedSort === "Descriptor" && tokens(right)[0]?.text === "[") return invalid(right, "Cannot index a type descriptor");
            else if (isProjection(right)) admitProjection(seedSort, right, scope, {
              node, elements: knownFact(seed, elementSorts), entryFields: knownFact(seed, entryFieldFacts), remaining: parts.slice(3),
            });
          } else if (seedSort && seedSort === bodySort) {
            // Keep only facts shared with the seed and preserved by the
            // body, including list concatenations of invariant operands.
            const independent = (collectionSorts.has(seedSort) || seedSort === "Product") &&
              !mentionsBinding(body, new Set([accumulator.text]));
            let sharedElements: SortPath | undefined;
            const sharedFields = seedSort === "Product" &&
              (independent || preservesIterationBound(body, inner, accumulatorBinding, accumulator.text, "Product"))
              ? commonEntryFields(knownFact(seed, entryFieldFacts), knownFact(body, entryFieldFacts)) : undefined;
            if (sharedFields && !right) entryFieldFacts.set(node, sharedFields);
            if (independent && collectionSorts.has(seedSort)) sharedElements = sharedCollectionFacts(seed, body, right ? undefined : node);
            else if (seedSort === "List" && preservesIterationBound(body, inner, accumulatorBinding, accumulator.text, "List")) {
              // A shared bound on every member is stronger than evidence
              // about one member. Do not infer presence across a branch join.
              sharedElements = sharedMemberBound(seed, body);
              if (!right && sharedElements.length) elementSorts.set(node, sharedElements);
            }
            if (!right && seedSort === "List" && knownFact(body, retainedListBindings)?.has(accumulatorBinding)) {
              // Every iteration retains the seed's actual members. Do not
              // assume that new members have the same sort as the seed.
              retainFact(node, seed, presentListSorts);
              retainFact(node, seed, excludedListSorts);
            }
            if (!right && seedSort === "Descriptor") descriptorFacts.set(node, true);
            else if (!right) unsupportedSorts.set(node, seedSort);
            else if (seedSort === "Descriptor" && tokens(right)[0]?.text === "[") return invalid(right, "Cannot index a type descriptor");
            else if (scalarSorts.has(seedSort)) return invalid(right, `Cannot project, index or apply a ${seedSort} result`);
            else if (isProjection(right)) admitProjection(seedSort, right, scope, {
              node, elements: sharedElements, entryFields: sharedFields, remaining: parts.slice(3),
            });
          }
          throw gap;
        }
        const intrinsic = !linked && unsupportedUnaryCalls.get(name);
        if (intrinsic && middle && tokens(middle)[0]?.text === "(") {
          const { input, output, inputElement } = intrinsic;
          let { elements } = intrinsic;
          const operands = rules(middle, "argument");
          const [operand] = operands.length === 1 ? rules(operands[0], "expression") : [];
          if (!operand) return invalid(middle, `${name} needs one ${input} argument`);
          const sort = knownOperandSort(operand, scope);
          if (!mayHaveOperandSort(operand, sort, input)) {
            return invalid(operand, `${name} requires ${input}, found ${sort}`);
          }
          if (inputElement) {
            const wrong = knownListMemberSorts(operand).find((sort) => sort !== inputElement && sort !== "Scalar");
            if (wrong) return invalid(operand, `${name} requires ${inputElement} elements, found ${wrong}`);
            const alternatives = knownFact(operand, elementSorts)?.[0]?.alternatives;
            if (knownFact(operand, excludedListSorts)?.has(inputElement) || (alternatives && !alternatives.has(inputElement))) {
              return invalid(operand, `${name} requires ${inputElement} elements, but an element cannot have that sort`);
            }
          }
          if (name === "entries" || name === "keys") {
            const map = knownFact(operand, elementSorts);
            const keyPath = mapKeyPath(map?.[0]);
            const fields = new Map<string, SortPath>();
            if (keyPath?.length) fields.set("key", keyPath);
            if (map?.length) fields.set("value", map);
            elements = name === "keys" ? keyPath : [{ sort: "Product", entryFields: fields }];
          }
          if (!right) {
            unsupportedSorts.set(node, output);
            if (elements) elementSorts.set(node, elements);
          } else if (scalarSorts.has(output)) return invalid(right, `Cannot project, index or apply a ${output} result`);
          else if (isProjection(right)) admitProjection(output, right, scope, { node, elements, remaining: parts.slice(3) });
          return unsupported(node, `Executable ${name} is not supported`);
        }
        if (!linked) return unsupported(node, `Executable reference ${nameOf(head)} is not supported`);
        const { target, qualified } = linked;
        const suffix = parts.slice(qualified ? 2 : 1);
        const projection = suffix.find(isProjection);
        if (projection && (target.kind === "term" || target.kind === "predicate")) {
          if (target.kind === "term") {
            const { result, params } = signature(target);
            const call = suffix[0] && tokens(suffix[0])[0]?.text === "(" ? suffix[0] : undefined;
            const { gap } = admitCall(node, scope, params, call);
            if (result && "gap" in result && (!result.sort || !scalarSorts.has(result.sort))) {
              if (result.descriptor && tokens(projection)[0]?.text === "[") return invalid(projection, "Cannot index a type descriptor");
              const projectionIndex = call ? 1 : 0;
              if (suffix[projectionIndex] === projection) {
                admitProjection(result.sort, projection, scope, { node, elements: result.elementSorts, entryFields: result.entryFields, remaining: suffix.slice(projectionIndex + 1) });
              }
              throw gap ?? result.gap;
            }
          }
          return invalid(projection, "Cannot project or index a scalar type, term or proposition");
        }
        if (suffix.length > 1 || suffix[0] && tokens(suffix[0])[0]?.text !== "(") return unsupported(node);
        if (target.kind !== "term" && target.kind !== "predicate") return unsupported(node, "Expected a scalar term or predicate reference");
        const { params, result } = signature(target);
        const sort = target.kind === "predicate" ? "Prop" : result?.sort;
        const { args, gap } = admitCall(node, scope, params, suffix[0]);
        const callerId = [...active.keys()].at(-1);
        const caller = callerId === undefined ? undefined : signatures.get(callerId);
        const forwardsArguments = caller !== undefined && onlyForwardsStructuralArguments(caller.params, params, scope, suffix[0]);
        if (forwardsArguments && active.get(target.id)?.changingCallDepth === changingCallDepth) {
          return invalid(head, "Recursive cycle cannot decrease structurally: composite arguments only forward whole inputs");
        }
        // Retain the declared result for enclosing formation checks; leaving
        // the executable subset never bypasses argument type admission.
        if (sort) unsupportedSorts.set(node, sort);
        if (result && "gap" in result) {
          if (result.elementSorts?.length) elementSorts.set(node, result.elementSorts);
          if (result.entryFields) entryFieldFacts.set(node, result.entryFields);
          if (result.descriptor) descriptorFacts.set(node, true);
        }
        // Follow a forwarding edge even if its annotations cannot execute.
        // Copying or reordering whole inputs cannot sustain strict descent
        // around a cycle. Do not infer that for newly computed composites.
        if (gap && !forwardsArguments) throw gap;
        if (!forwardsArguments) changingCallDepth++;
        let definition: Executable;
        try { definition = declaration(target); }
        finally { if (!forwardsArguments) changingCallDepth--; }
        if (gap) throw gap;
        if (definition.kind !== "term" && definition.kind !== "predicate") return invalid(node, "Expected a callable declaration");
        return { kind: "call", definition, sort: definition.body.sort, span, args };
      }
      case "negation":
      case "unary": {
        const op = node.rule === "negation" ? "not" : "-";
        const sort = op === "not" ? "Prop" : "Int";
        const [operand] = admitOperands(node, sort, [() => expression(left, scope, sort)] as const);
        return { kind: "unary", op, sort, operand, span };
      }
      case "comparison": {
        const op = tokens(middle).map(({ text }) => text).join(" ");
        switch (op) {
          case "belongs to": case "not belongs to": {
            const [member, type] = admitOperands(node, "Prop", [() => value(left, scope), () => domain(right, scope)] as const);
            return { kind: "membership", sort: "Prop", value: member, domain: type, negate: op.startsWith("not"), span };
          }
          case "=": case "!=": {
            const [a, b] = admitOperands(node, "Prop", [() => value(left, scope), () => value(right, scope)] as const);
            return binary(op, a, b, "Prop");
          }
          case "<": case "<=": case ">": case ">=": {
            const [a, b] = admitOperands(node, "Prop", [() => expression(left, scope, "Int"), () => expression(right, scope, "Int")] as const);
            return binary(op, a, b, "Prop");
          }
          case "in": case "not in": {
            const sort = knownOperandSort(right, scope);
            if (sort !== undefined && !collectionSorts.has(sort)) {
              return invalid(right, "Membership with in requires a collection on the right");
            }
            if (knownOperandSort(left, scope) === "Prop") return invalid(left, "Membership with in requires a value on the left");
            return unsupported(middle);
          }
          default: return unsupported(middle);
        }
      }
      case "collectionExpression": {
        for (const operand of parts) {
          const sort = knownOperandSort(operand, scope);
          if (sort !== undefined && sort !== "Set") return invalid(operand, "Set operations require set operands");
        }
        unsupportedSorts.set(node, "Set");
        return unsupported(node);
      }
      case "additive": case "multiplicative": {
        if (operators.includes("++")) {
          // Operators associate left-to-right. Even with unknown collection
          // operands, concatenation cannot yield Int and arithmetic must.
          const firstSort = knownOperandSort(left, scope);
          let prefix: readonly OperandSort[] | undefined;
          const present = new Set(knownListMemberSorts(left));
          for (const [index, op] of operators.entries()) {
            const operand = parts[index + 1];
            const sort = knownOperandSort(operand, scope);
            const required: OperandSort[] = op === "++" ? ["String", "List"] : ["Int"];
            const leftModes = required.filter((mode) => prefix ? prefix.includes(mode) : mayHaveOperandSort(left, firstSort, mode));
            const rightModes = required.filter((mode) => mayHaveOperandSort(operand, sort, mode));
            if (!leftModes.length) return invalid(parts[index], op === "++" ? "Concatenation requires String or List operands" : "Arithmetic requires Int operands");
            if (!rightModes.length) return invalid(operand, op === "++" ? "Concatenation requires String or List operands" : "Arithmetic requires Int operands");
            prefix = leftModes.filter((mode) => rightModes.includes(mode));
            if (!prefix.length) return invalid(operand, "Concatenation operands must both be String or both be List");
            if (op === "++") for (const member of knownListMemberSorts(operand)) present.add(member);
          }
          if (prefix?.length === 1) unsupportedSorts.set(node, prefix[0]);
          else if (prefix?.length) operandAlternatives.set(node, new Set(prefix));
          if (prefix?.length === 1 && prefix[0] === "List") {
            // Every operand was checked above. Empty operands do not change
            // the members or identity of the sole other list operand.
            const nonemptyOrUnknown = parts.filter((part) => !knownFact(part, emptyListFacts));
            joinEmptiness(node, parts);
            if (nonemptyOrUnknown.length === 1) {
              const [other] = nonemptyOrUnknown;
              const origin = bindingOrigin(other, scope);
              if (origin) expressionOrigins.set(node, origin);
            }
            // An empty list contributes no members at any position in the
            // chain. An unknown list still participates in the bound.
            const [head, ...tail] = nonemptyOrUnknown;
            const memberSorts = head && tail.reduce<SortPath | undefined>(
              (bound, part) => commonSortPath(bound, knownFact(part, elementSorts)), knownFact(head, elementSorts));
            joinExcludedListSorts(node, ...parts);
            const retained = new Set(parts.flatMap((part) => [...(knownFact(part, retainedListBindings) ?? [])]));
            if (retained.size) retainedListBindings.set(node, retained);
            if (memberSorts?.length) elementSorts.set(node, memberSorts);
            if (present.size) presentListSorts.set(node, present);
          }
          return unsupported(node, "Executable semantics do not support concatenation");
        }
        const values = admitOperands(node, "Int", parts.map((part) => () => expression(part, scope, "Int")));
        let result = values[0];
        for (const [index, op] of operators.entries()) {
          if (op !== "+" && op !== "-" && op !== "*") return unsupported(node, `Executable arithmetic does not support ${op}`);
          result = binary(op, result, values[index + 1], "Int");
        }
        return result;
      }
      case "iffExpression": case "implication": case "conjunction": case "disjunction": {
        const values = admitOperands(node, "Prop", parts.map((part) => () => expression(part, scope, "Prop")));
        if (node.rule === "iffExpression" && operators.length > 1) {
          unsupportedSorts.set(node, "Prop");
          return unsupported(node, "Use parentheses for chained iff in the executable subset");
        }
        let result = values[0];
        for (const [index, op] of operators.entries()) {
          if (op !== "iff" && op !== "implies" && op !== "and" && op !== "or") return unsupported(node);
          result = binary(op, result, values[index + 1], "Prop");
        }
        return result;
      }
      default: return unsupported(node);
    }
  }

  try { return { kind: "compiled", executable: declaration(root) }; }
  catch (error) {
    if (error instanceof SemanticStop) return error.diagnostic;
    throw error;
  }
}