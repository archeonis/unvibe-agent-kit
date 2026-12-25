export class Unsupported extends Error {}

const comparisons = new Set(["=", "!=", "<", "<=", ">", ">="]);
const connective = new Set(["and", "or", "implies", "iff"]);
const location = ({ file, start: { offset } }) => JSON.stringify([file, offset]);
const referenceAt = ({file,start,end}) => JSON.stringify([file,start.offset,end.offset]);
const conjunction = (parts) => parts.filter(Boolean).map((part) => "(" + part + ")").join(" and ");
const disjunction = (parts) => parts.map((part) => "(" + part + ")").join(" or ");
const t = "no none";
const f = "some none";

export function translate({ model, scope, claim }, host) {
  if (scope.kind !== "finite" || scope.workLimit !== undefined || claim.arguments?.length ||
      (claim.kind !== "truth" && claim.kind !== "inhabitation")) {
    throw new Unsupported("Alloy supports closed truth and inhabitation claims with a finite scope");
  }
  const declarations = new Map(model.declarations.map((declaration) => [declaration.id, declaration]));
  const references = new Map(model.references.map(({ span, targetId }) => [referenceAt(span), targetId]));
  const uses = new Map(model.lexicalReferences.map(({ span, bindingId }) => [location(span), bindingId]));
  const binders = new Map(model.bindings.map(({ span, name, id }) => [JSON.stringify([location(span), name]), id]));
  const boundId = (name) => binders.get(JSON.stringify([location(name.span), name.name]));
  const target = declarations.get(claim.declaration);
  const scopeBounds = new Map((scope.bounds ?? []).map((bound) => [bound.binding, bound]));
  const usedBounds = new Set();
  const activeDeclarations = new Set();
  const picks = [];
  let symbols = 0;
  let lower = 0n, upper = 0n;

  function integer(value) {
    if (value < lower) lower = value;
    if (value > upper) upper = value;
    return value.toString();
  }

  const carrier = scope.carrier?.values.map((wire) => {
    const value = host.decodeValue(wire);
    if (typeof value !== "bigint") throw new Unsupported("Alloy's integer carrier requires integer values");
    return integer(value);
  });

  function ungroup(node) {
    while (node.kind === "group") node = node.expression;
    return node;
  }

  function literal(expression) {
    const node = ungroup(expression);
    if (node.kind === "integer") return BigInt(node.digits);
    if (node.kind === "unary" && node.operator === "-") {
      const value = literal(node.operand);
      if (value !== undefined) return -value;
    }
  }

  function withDeclaration(id, convert) {
    const declaration = declarations.get(id);
    if (!declaration || declaration.parameters.length || declaration.result || activeDeclarations.has(id)) {
      throw new Unsupported("Alloy supports non-recursive and unannotated declaration aliases without parameters");
    }
    activeDeclarations.add(id);
    try { return convert(declaration.body); }
    finally { activeDeclarations.delete(id); }
  }

  function term(expression, env) {
    const node = ungroup(expression);
    const value = literal(node);
    if (value !== undefined) return integer(value);
    const at = location(node.span);
    if (node.kind === "identifier" && env.has(uses.get(at))) return env.get(uses.get(at));
    const ref = references.get(referenceAt(node.span));
    if (ref) return withDeclaration(ref, (body) => term(body, env));
    throw new Unsupported("Alloy integer terms support literals and bound variables");
  }

  // Derive only bounds that are guaranteed by conjunctions of comparisons.
  function limits(expression, id) {
    const node = ungroup(expression);
    if (node.kind === "binary" && node.operator === "and") {
      const parts = [limits(node.left, id), limits(node.right, id)];
      return {
        low: parts.flatMap(({ low }) => low === undefined ? [] : [low]).reduce((a, b) => a === undefined || a < b ? b : a, undefined),
        high: parts.flatMap(({ high }) => high === undefined ? [] : [high]).reduce((a, b) => a === undefined || a > b ? b : a, undefined),
      };
    }
    if (node.kind !== "binary" || !comparisons.has(node.operator)) return {};
    const operators = { "<": ">", "<=": ">=", ">": "<", ">=": "<=", "=": "=", "!=": "!=" };
    const left = uses.get(location(ungroup(node.left).span)) === id;
    const right = uses.get(location(ungroup(node.right).span)) === id;
    if (left === right) return {};
    const value = literal(left ? node.right : node.left);
    if (value === undefined) return {};
    switch (left ? node.operator : operators[node.operator]) {
      case ">": return { low: value + 1n };
      case ">=": return { low: value };
      case "<": return { high: value - 1n };
      case "<=": return { high: value };
      case "=": return { low: value, high: value };
      default: return {};
    }
  }

  function domain(expression, name, env) {
    const node = ungroup(expression);
    const ref = references.get(referenceAt(node.span));
    if (ref) return withDeclaration(ref, (body) => domain(body, name, env));
    if (node.kind === "identifier" && node.name === "Int" && !uses.has(location(node.span))) return {};
    const value = literal(node);
    if (value !== undefined) return { low: value, high: value, guard: name + " = " + integer(value) };
    if (node.kind === "call" && node.callee.kind === "identifier" && node.callee.name === "Restricted" &&
        !references.has(referenceAt(node.callee.span)) && node.arguments.length === 2) {
      const [base, binder] = node.arguments;
      if (base.kind === "binder" || binder.kind !== "binder" || binder.parameters.length !== 1) {
        throw new Unsupported("Unsupported Restricted domain");
      }
      const id = boundId(binder.parameters[0]);
      if (!id) throw new Unsupported("Unresolved Restricted binder");
      const parent = domain(base, name, env);
      const child = limits(binder.body, id);
      return {
        low: child.low ?? parent.low,
        high: child.high ?? parent.high,
        guard: conjunction([parent.guard, formula(binder.body, new Map(env).set(id, name))]),
      };
    }
    throw new Unsupported("Alloy requires an integer domain or a restricted integer alias");
  }

  function guarded(binding, name, env) {
    if (binding.kind !== "domain-binding") throw new Unsupported("Alloy currently supports quantification over integer domains");
    const id = boundId(binding.name);
    if (!id) throw new Unsupported("Unresolved quantified binding");
    const bounds = scopeBounds.get(id);
    if (bounds) usedBounds.add(id);
    return { id, guard: membership(binding.source, name, env, bounds) };
  }

  function membership(source, name, env, bounds) {
    const { low, high, guard } = domain(source, name, env);
    if (!carrier && (bounds === undefined && (low === undefined || high === undefined))) {
      throw new Unsupported("Integer domain needs proven finite bounds or an explicit carrier");
    }
    return conjunction([
      guard,
      bounds ? name + " >= " + integer(BigInt(bounds.minimum)) : "",
      bounds ? name + " <= " + integer(BigInt(bounds.maximum)) : "",
      carrier ? (carrier.length ? disjunction(carrier.map((value) => name + " = " + value)) : f) : "",
    ]) || t;
  }

  function quantify(node, env, external = false) {
    function bind(index, context) {
      if (index === node.bindings.length) return external ? "not (" + formula(node.body, context) + ")" : formula(node.body, context);
      const alias = "v" + symbols++;
      const name = external ? "Witness." + alias : alias;
      const { id, guard } = guarded(node.bindings[index], name, context);
      if (external) picks.push({ id, alias });
      const rest = bind(index + 1, new Map(context).set(id, name));
      if (external) return conjunction([guard, rest]);
      return node.kind === "forall"
        ? "(all " + alias + ": Int | (" + guard + ") implies (" + rest + "))"
        : "(some " + alias + ": Int | " + conjunction([guard, rest]) + ")";
    }
    return bind(0, env);
  }

  function formula(expression, env = new Map()) {
    const node = ungroup(expression);
    const ref = references.get(referenceAt(node.span));
    if (ref) return withDeclaration(ref, (body) => formula(body, env));
    if (node.kind === "identifier" && !uses.has(location(node.span))) {
      if (node.name === "Unit") return t;
      if (node.name === "Never") return f;
    }
    if (node.kind === "unit") return t;
    if (node.kind === "unary" && node.operator === "not") return "not (" + formula(node.operand, env) + ")";
    if (node.kind === "binary" && comparisons.has(node.operator)) {
      return "(" + term(node.left, env) + " " + node.operator + " " + term(node.right, env) + ")";
    }
    if (node.kind === "binary" && connective.has(node.operator)) {
      return "(" + formula(node.left, env) + ") " + node.operator + " (" + formula(node.right, env) + ")";
    }
    if (node.kind === "forall" || node.kind === "exists") return quantify(node, env);
    throw new Unsupported("Unsupported Alloy expression: " + node.kind);
  }

  if (!target || target.parameters.length) throw new Unsupported("Alloy requires a parameterless declaration");
  const source = withDeclaration(target.id, (body) => {
    if (claim.kind === "inhabitation") {
      picks.push({ id: target.id, alias: "v0" });
      return membership(body, "Witness.v0", new Map());
    }
    const root = ungroup(body);
    return root.kind === "forall" ? quantify(root, new Map(), true) : "not (" + formula(root) + ")";
  });
  if (scopeBounds.size !== usedBounds.size) throw new Unsupported("Alloy scope selects a binding outside the translated claim");
  let bitwidth = 2;
  while (lower < -(2n ** BigInt(bitwidth - 1)) || upper >= 2n ** BigInt(bitwidth - 1)) {
    if (++bitwidth > 12) throw new Unsupported("Alloy integer encoding exceeds its 12-bit scope");
  }
  const signature = picks.length ? "one sig Witness { " + picks.map(({ alias }) => alias + ": one Int").join(", ") + " }\n" : "";
  return { picks, source: signature + "pred Search { " + source + " }\nrun Search for " + bitwidth + " Int\n" };
}
