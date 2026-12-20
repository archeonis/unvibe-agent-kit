import { nameOf, rules, SpecificationError, tokens, type MemberDeclaration, type ResolvedReference, type RuleNode } from "../core/model.ts";

import { expectsTypeArgument } from "./link-members.ts";

type Sort = "Type" | "Predicate" | "Term" | "Int" | "Bool" | "String" | "List" | "Set" | "Map" | "Collection" | "Tag" | "Unknown";
type Scope = ReadonlyMap<string, Sort>;
const children = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const ids = (node: RuleNode) => tokens(node).filter(({ type }) => type === "IDENT").map(({ text }) => text);
const fieldName = (node: RuleNode) => nameOf(rules(node, "valueName")[0] ?? node);
const isUniverse = (name: string) => /^U[₀-₉]+$/u.test(name);
const primitiveTypes = new Set(["Never", "Unit", "Null", "Bool", "Int", "String"]);
const parameters = (node: RuleNode) => rules(node, "parameters").flatMap((list) => rules(list, "parameter"));
const add = (scope: Scope, names: readonly string[], sort: Sort): Scope => new Map([...scope, ...names.map((name) => [name, sort] as const)]);
const error = (node: RuleNode, message: string): never => { throw new SpecificationError(message, node.span); };

// Read simple annotations without normalizing aliases or evaluating types.
function annotationSort(node: RuleNode): Sort {
  while (node.rule !== "postfix" && children(node).length === 1 && tokens(node).length === 0) node = children(node)[0];
  if (node.rule !== "postfix") return "Unknown";
  const [primary, suffix] = children(node);
  const [name] = rules(primary, "valueName");
  if (!name) return "Unknown";
  const text = nameOf(name);
  if (!suffix) {
    if (isUniverse(text)) return "Type";
    if (text === "Int" || text === "String" || text === "Bool") return text;
  } else if (tokens(suffix)[0]?.text === "(") {
    if (text === "List" || text === "Set" || text === "Map") return text;
  }
  return "Unknown";
}

type Argument = Sort | { arity: number; body: Sort; value?: Sort };
type Intrinsic = { args: readonly Argument[]; result: Sort; rest?: Sort };
const intrinsics: ReadonlyMap<string, Intrinsic> = new Map<string, Intrinsic>([
  ["Literal", { args: ["Term"], result: "Type" }],
  ["List", { args: ["Type"], result: "Type" }],
  ["Set", { args: ["Type"], result: "Type" }],
  ["Map", { args: ["Type", { arity: 1, body: "Type", value: "Type" }], result: "Type" }],
  ["Intersect", { args: ["Type"], rest: "Type", result: "Type" }],
  ["Restricted", { args: ["Type", { arity: 1, body: "Predicate" }], result: "Type" }],
  ["El", { args: ["Type"], result: "Type" }],
  ["cardinality", { args: ["Collection"], result: "Int" }],
  ["keys", { args: ["Map"], result: "Set" }],
  ["entries", { args: ["Map"], result: "Set" }],
  ["Members", { args: ["Type"], result: "Set" }],
  ["fold", { args: ["Collection", "Term", { arity: 2, body: "Term" }], result: "Unknown" }],
  ["repeat", { args: ["Int", "Term", { arity: 2, body: "Term" }], result: "Unknown" }],
  ["codeUnits", { args: ["String"], result: "List" }],
  ["fromCodeUnits", { args: ["List"], result: "String" }],
  ["tag", { args: ["Term"], result: "Tag" }],
  ["defined", { args: ["Term"], result: "Predicate" }],
]);

function accepts(expected: Sort, actual: Sort): boolean {
  if (expected === "Unknown" || actual === "Unknown" || expected === actual) return true;
  if (expected === "Collection" && (actual === "List" || actual === "Set" || actual === "Map")) return true;
  return expected === "Term" && actual !== "Predicate" && actual !== "Tag";
}

/** Check surface elaboration without normalizing dependent types or discharging membership obligations. */
export function elaborateMembers(
  members: readonly MemberDeclaration[], references: readonly ResolvedReference[], inClosure: (from: string, to: string) => boolean,
): readonly ResolvedReference[] {
  const constructorReferences = new Set<ResolvedReference>();
  const byId = new Map(members.map((member) => [member.id, member]));
  const at = (node: Pick<RuleNode, "span">) => `${node.span.file}\0${node.span.start.offset}`;
  const linked = new Map(references.map((ref) => [at(ref), ref]));
  const tags = new Map<string, Set<string>>();
  function collectTags(node: RuleNode): void {
    if (node.rule === "sumBlock") {
      for (const field of rules(node, "field")) {
        const name = fieldName(rules(field, "fieldName")[0]);
        let files = tags.get(name);
        if (!files) tags.set(name, files = new Set());
        files.add(node.span.file);
      }
    }
    for (const child of children(node)) collectTags(child);
  }
  for (const member of members) collectTags(member.syntax);
  const visibleTag = (name: string, node: RuleNode) => [...(tags.get(name) ?? [])].some((file) => inClosure(node.span.file, file));

  function binder(scope: Scope, node: RuleNode, names: readonly string[], sort: Sort): Scope {
    if (new Set(names).size !== names.length) error(node, "Duplicate binding");
    return add(scope, names, sort);
  }

  const precedence = new Set(["expression", "valueExpression", "comparison", "iffExpression", "implication", "disjunction", "conjunction", "negation", "additive", "multiplicative", "unary", "collectionExpression", "letValue", "ifExpression"]);
  function check(node: RuleNode, scope: Scope, expected: Sort = "Unknown"): Sort {
    while (precedence.has(node.rule) && node.children.length === 1 && node.children[0].kind === "rule") {
      node = node.children[0];
    }
    const actual = infer(node, scope, expected);
    if (!accepts(expected, actual)) error(node, `Expected ${expected}, got ${actual}`);
    return actual;
  }

  function call(node: RuleNode, scope: Scope, name: string, args: RuleNode[], signature: Intrinsic): Sort {
    const { args: formals, rest, result } = signature;
    if (args.length < formals.length || (!rest && args.length !== formals.length)) {
      error(node, `${name} expects ${rest ? "at least " : ""}${formals.length} argument(s), got ${args.length}`);
    }
    for (const [index, arg] of args.entries()) {
      const [binding] = rules(arg, "binderBody");
      const formal = formals[index] ?? rest!;
      if (binding) {
        if (typeof formal === "string") return error(binding, `Binder argument is not allowed in ${name}`);
        const names = ids(binding);
        if (names.length !== formal.arity) error(binding, `${name} binder expects ${formal.arity} parameter(s), got ${names.length}`);
        check(rules(binding, "expression")[0], binder(scope, binding, names, "Unknown"), formal.body);
      } else {
        const sort = typeof formal === "string" ? formal : formal.value;
        if (!sort) return error(arg, `${name} requires a binder argument`);
        check(rules(arg, "expression")[0], scope, sort);
      }
    }
    return result;
  }

  function pattern(node: RuleNode, scope: Scope): Scope {
    const [tag, , payload] = tokens(node);
    if (!visibleTag(nameOf(node), node)) error(node, `Unknown sum tag ${tag.text}`);
    return payload ? add(scope, [payload.text], "Unknown") : scope;
  }

  function branches(node: RuleNode, alternatives: readonly [RuleNode, Scope][], expected: Sort): Sort {
    // Conditionals and matches can bridge proposition branches to Bool. Bare
    // predicate references cannot be used as first-class term values.
    const branchSort = expected === "Bool" || expected === "Term" ? "Unknown" : expected;
    const sorts = alternatives.map(([part, scope]) => check(part, scope, branchSort));
    if (expected !== "Predicate" && sorts.includes("Predicate")) {
      for (const [index, [part]] of alternatives.entries()) {
        if (sorts[index] !== "Predicate" && !accepts("Bool", sorts[index])) error(part, `Expected Bool or Predicate branch, got ${sorts[index]}`);
      }
      return "Bool";
    }
    if (expected === "Bool" && sorts.some((sort) => !accepts("Bool", sort))) error(node, "Expected Bool branches");
    return sorts.every((sort) => sort === sorts[0]) ? sorts[0] : "Unknown";
  }

  function infer(node: RuleNode, scope: Scope, expected: Sort): Sort {
    const parts = children(node);
    const operators = tokens(node);
    switch (node.rule) {
      case "postfix": {
        const [primary, ...suffixes] = parts;
        const [head] = rules(primary, "valueName");
        let sort: Sort;
        if (!head) sort = check(primary, scope, suffixes.length ? "Unknown" : expected);
        else {
          const name = nameOf(head);
          const ref = linked.get(at(head));
          const target = ref && byId.get(ref.targetId);
          if (ref?.segments.length === 2) suffixes.shift();
          const app = suffixes[0] && tokens(suffixes[0])[0]?.text === "(" ? suffixes.shift() : undefined;
          const args = app ? rules(app, "argument") : [];
          if (scope.has(name)) {
            if (app) error(app, `Cannot call bound value ${name}`);
            sort = scope.get(name)!;
          } else if (!app && expected === "Tag" && ref?.segments.length !== 2 && visibleTag(name, head)) {
            if (ref) constructorReferences.add(ref);
            sort = "Tag";
          } else if (target && ref?.segments.length === 1 && app && args.length === 1 && expected !== "Type" && expected !== "Predicate" &&
              parameters(target.syntax).length !== args.length && visibleTag(name, head)) {
            constructorReferences.add(ref);
            // Library models may reuse a tag name as a declaration (e.g. Role.Explicit).
            sort = call(app, scope, name, args, { args: ["Term"], result: "Term" });
          } else if (target) {
            const params = parameters(target.syntax);
            if (params.length && !app) error(head, `${target.name} requires ${params.length} argument(s)`);
            if (app && !rules(target.syntax, "parameters").length) error(app, `${target.name} is not parameterized`);
            if (target.kind === "refinement") error(head, `${target.name} is a refinement, not a value`);
            const result = target.kind === "type" ? "Type" : target.kind === "predicate" ? "Predicate" :
              annotationSort(rules(target.syntax, "valueExpression")[0]);
            sort = call(app ?? head, scope, target.name, args, { args: params.map((param, index) => {
              const annotation = rules(param, "valueExpression")[0];
              if (expectsTypeArgument(target, params, args, index, (_owner, head) => {
                const reference = linked.get(at(head));
                return reference && byId.get(reference.targetId);
              }, new Set(scope.keys()))) return "Type";
              const sort = annotationSort(annotation);
              return sort === "Unknown" ? "Term" : sort;
            }), result });
          } else if (primitiveTypes.has(name) || isUniverse(name)) {
            if (app) error(app, `${name} is not parameterized`);
            sort = "Type";
          } else if (intrinsics.has(name)) {
            if (!app) error(head, `${name} requires arguments`);
            sort = call(app!, scope, name, args, intrinsics.get(name)!);
          } else if (visibleTag(name, head) && (app || expected === "Tag")) {
            sort = app ? call(app, scope, name, args, { args: ["Term"], result: "Term" }) : "Tag";
          } else return error(head, `Unknown name ${JSON.stringify(name)}`);
        }
        for (const suffix of suffixes) {
          if (tokens(suffix)[0]?.text === "(") error(suffix, "Cannot call an expression value");
          if (sort === "Predicate" || sort === "Int" || sort === "Bool" || sort === "Tag") error(suffix, `Cannot project or index ${sort}`);
          for (const index of rules(suffix, "expression")) check(index, scope, "Term");
          sort = "Unknown";
        }
        return sort;
      }
      case "primary": {
        if (parts.length) return check(parts[0], scope, expected);
        switch (operators[0]?.type) {
          case "INTEGER": return "Int";
          case "STRING": return "String";
          case "TRUE": case "FALSE": return expected === "Predicate" ? "Predicate" : "Bool";
          default: return "Term";
        }
      }
      case "ifExpression":
      case "letValue":
        if (parts.length === 3) {
          check(parts[0], scope, "Predicate");
          return branches(node, [[parts[1], scope], [parts[2], scope]], expected);
        }
        break;
      case "letExpression": {
        const sort = check(parts[1], scope, "Term");
        return check(parts[2], add(scope, [nameOf(parts[0])], sort), expected);
      }
      case "comparison": {
        if (parts.length === 1) return check(parts[0], scope, expected);
        const op = tokens(parts[1]).map(({ text }) => text).join(" ");
        if (["<", "<=", ">", ">="].includes(op)) {
          check(parts[0], scope, "Int"); check(parts[2], scope, "Int");
        } else if (op.endsWith("belongs to") || op.endsWith("in")) {
          check(parts[0], scope, "Term"); check(parts[2], scope, op.endsWith("in") ? "Collection" : "Type");
        } else {
          const left = check(parts[0], scope);
          if (left === "Predicate") error(parts[0], "Expected Term, got Predicate");
          check(parts[2], scope, left === "Tag" ? "Tag" : "Term");
        }
        return "Predicate";
      }
      case "iffExpression": case "implication": case "disjunction": case "conjunction": case "negation":
        if (operators.length) {
          for (const part of parts) check(part, scope, "Predicate");
          return "Predicate";
        }
        break;
      case "additive": case "multiplicative": case "unary": case "collectionExpression":
        if (operators.length) {
          if (node.rule === "additive") {
            let left = check(parts[0], scope);
            for (const [index, op] of operators.entries()) {
              const right = check(parts[index + 1], scope);
              if (op.text === "++") {
                const concatenable = (sort: Sort) => sort === "Unknown" || sort === "String" || sort === "List";
                if (!concatenable(left) || !concatenable(right) || left !== "Unknown" && right !== "Unknown" && left !== right) {
                  error(node, "Concatenation requires two strings or two lists");
                }
                if (left === "Unknown") left = right;
              } else {
                if (!accepts("Int", left) || !accepts("Int", right)) error(node, "Arithmetic requires Int operands");
                left = "Int";
              }
            }
            return left;
          }
          const operand = node.rule === "collectionExpression" ? "Set" : "Int";
          for (const part of parts) check(part, scope, operand);
          return operand;
        }
        break;
      case "sumBlock": case "productBlock": {
        const fields = rules(node, "field");
        const labels = fields.map((field) => fieldName(rules(field, "fieldName")[0]));
        if (new Set(labels).size !== labels.length) error(node, "Duplicate field or sum tag");
        const isType = node.rule === "sumBlock" || expected === "Type" || operators.some(({ text }) => text === "exact" || text === "open");
        let fieldScope = scope;
        for (const [index, field] of fields.entries()) {
          const [value] = rules(field, "expression");
          check(value, fieldScope, isType ? "Type" : "Term");
          if (isType && node.rule === "productBlock") fieldScope = add(fieldScope, [labels[index]], annotationSort(value));
        }
        return isType ? "Type" : "Term";
      }
      case "recursiveType":
        check(rules(node, "valueExpression")[0], add(scope, ids(node), "Type"), "Type");
        return "Type";
      case "matchBlock": {
        check(parts[0], scope, "Term");
        return branches(node, parts.slice(1).map((branch) => [rules(branch, "expression")[0], pattern(rules(branch, "pattern")[0], scope)]), expected);
      }
      case "forallBlock": case "existsBlock": case "collectBlock": {
        let nested = scope;
        for (const clause of children(parts[0])) {
          const [tag] = rules(clause, "pattern");
          const [domain] = rules(clause, "valueExpression");
          const typed = tokens(clause).some(({ text }) => text === ":");
          check(domain, nested, tag ? "Term" : typed ? "Type" : "Collection");
          nested = tag ? pattern(tag, nested) : add(nested, ids(clause), typed ? annotationSort(domain) : "Unknown");
        }
        const collect = node.rule === "collectBlock";
        for (const [index, part] of parts.slice(1).entries()) {
          check(part, nested, !collect || index === 0 && operators.some(({ text }) => text === "where") ? "Predicate" : "Term");
        }
        if (!collect) return "Predicate";
        return operators[1].text === "list" ? "List" : operators[1].text === "map" ? "Map" : "Set";
      }
      case "setLiteral": case "listLiteral": case "mapBlock":
        for (const part of parts) check(part, scope, "Term");
        return node.rule === "listLiteral" ? "List" : node.rule === "setLiteral" ? "Set" : "Map";
      case "mapEntry":
        for (const part of parts) check(part, scope, "Term");
        return "Term";
    }
    if (parts.length === 1) return check(parts[0], scope, expected);
    return "Unknown";
  }

  for (const member of members) {
    const syntax = member.syntax;
    let scope: Scope = new Map();
    for (const param of parameters(syntax)) {
      const [name] = ids(param);
      if (scope.has(name)) error(param, `Duplicate parameter ${name}`);
      const [annotation] = rules(param, "valueExpression");
      check(annotation, scope, "Type");
      scope = add(scope, [name], annotationSort(annotation));
    }
    const annotations = rules(syntax, "valueExpression");
    for (const annotation of annotations) check(annotation, scope, "Type");
    const [body] = rules(syntax, "expression");
    let expected: Sort = member.kind === "type" ? "Type" : member.kind === "predicate" ? "Predicate" : "Term";
    if (member.kind === "term") {
      const sort = annotationSort(annotations[0]);
      if (sort !== "Unknown") expected = sort;
    } else if (member.kind === "refinement") {
      const gluing = tokens(syntax).some(({ text }) => text === "gluing");
      const names = gluing ? ["concrete", "abstract"] : ["concrete"];
      for (const name of names) if (scope.has(name)) error(syntax, `Parameter shadows implicit refinement binder ${name}`);
      scope = add(scope, names, "Unknown");
      if (gluing) expected = "Unknown";
    }
    check(body, scope, expected);
  }
  return references.filter((reference) => !constructorReferences.has(reference));
}
