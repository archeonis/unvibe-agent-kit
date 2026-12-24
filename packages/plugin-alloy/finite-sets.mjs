export class FiniteExpressionUnsupported extends Error {}

const TRUE = "no none";
const FALSE = "some none";
const at = (span) => JSON.stringify([span.file,span.start.offset]);
const ground = (wire) => ({kind:"ground",wire});
const set = (rows) => ({kind:"set",rows});
const truth = (formula) => ({kind:"truth",formula});
const choice = (rows) => ({kind:"choice",rows});

export function translateFiniteSets({model,scope,claim},host) {
  if (scope.kind !== "finite" || scope.bounds?.length || claim.arguments?.length ||
      !["truth","inhabitation"].includes(claim.kind)) {
    throw new FiniteExpressionUnsupported("The finite collection fragment requires a closed finite claim");
  }
  const declarations = new Map(model.declarations.map(node => [node.id,node]));
  const references = new Map(model.references.map(({span,targetId}) => [at(span),targetId]));
  const uses = new Map(model.lexicalReferences.map(({span,bindingId}) => [at(span),bindingId]));
  const binders = new Map(model.bindings.map(({span,id,name}) => [JSON.stringify([at(span),name]),id]));
  const bindingId = (name) => binders.get(JSON.stringify([at(name.span),name.name]));
  const active = new Set();
  const atoms = new Map();
  const aliases = [];
  const definitions = new Map();
  const explicit = scope.carrier?.values;
  let work = 0;
  const limit = Math.min(scope.workLimit ?? 100_000,100_000);

  function charge(count = 1) {
    if ((work += count) > limit) throw new FiniteExpressionUnsupported("The finite collection translation exceeded its work limit");
  }

  function predicate(operator, parts) {
    const identity = operator === "and" ? TRUE : FALSE;
    const absorbing = operator === "and" ? FALSE : TRUE;
    if (parts.includes(absorbing)) return absorbing;
    const values = [...new Set(parts.filter(value=>value !== identity))];
    if (!values.length) return identity;
    if (values.length === 1) return values[0];
    const body = values.map(value=>`(${value})`).join(` ${operator} `);
    charge(values.length);
    if (!definitions.has(body)) definitions.set(body,`Formula${definitions.size}`);
    return definitions.get(body);
  }
  const and = (...parts) => predicate("and",parts);
  const or = (...parts) => predicate("or",parts);
  const not = (formula) => formula === TRUE ? FALSE : formula === FALSE ? TRUE : `not (${formula})`;
  const encode = (value) => ground(host.encodeValue(value));
  const unit = '["unvibe-point-v1",["unit"]]';
  const unsupported = (message) => { throw new FiniteExpressionUnsupported(message); };

  function unwrap(node) {
    while (node.kind === "group") node = node.expression;
    return node;
  }

  function linked(id,env,read) {
    const declaration = declarations.get(id);
    if (!declaration || declaration.parameters.length || declaration.result || active.has(id)) {
      return unsupported("Only closed nonrecursive aliases are supported in finite collection expressions");
    }
    active.add(id);
    try { return read(declaration.body,env); }
    finally { active.delete(id); }
  }

  function add(rows,wire,formula) {
    rows.set(wire,or(rows.get(wire) ?? FALSE,formula));
  }

  function alternatives(value) {
    if (value.kind === "ground") return new Map([[value.wire,TRUE]]);
    if (value.kind === "choice") return value.rows;
    if (value.kind === "truth") return new Map([[unit,value.formula]]);
    return new Map(subsets([...value.rows]).map(([members,condition]) =>
      [host.encodeValue(host.setValue(members.map(host.decodeValue))),condition]));
  }

  function subsets(rows) {
    let result = [[[],TRUE]];
    for (const [wire,formula] of rows) {
      charge(result.length);
      result = result.flatMap(([members,condition]) => [
        [members,and(condition,not(formula))],[[...members,wire],and(condition,formula)],
      ].filter(([,guard])=>guard !== FALSE));
    }
    return result;
  }

  function setRows(value) {
    if (value.kind === "set") return value.rows;
    const rows = new Map();
    for (const [wire,condition] of alternatives(value)) {
      const contents = host.readSet(host.decodeValue(wire));
      if (!contents) return unsupported("Expected a finite set value");
      for (const item of contents) add(rows,host.encodeValue(item),condition);
    }
    return rows;
  }

  function equal(left,right) {
    if (left.kind === "truth" && right.kind === "truth") {
      const a = left.formula, b = right.formula;
      return a === b ? TRUE : or(and(a,b),and(not(a),not(b)));
    }
    if (left.kind === "set" || right.kind === "set") {
      if (left.kind === "set" && right.kind === "set") return sameMembers(left.rows,right.rows);
      const symbolic = left.kind === "set" ? left : right;
      const candidate = left.kind === "set" ? right : left;
      return or(...[...alternatives(candidate)].map(([wire,guard])=>{
        const values = host.readSet(host.decodeValue(wire));
        if (!values) return FALSE;
        return and(guard,sameMembers(symbolic.rows,new Map(values.map(value=>[host.encodeValue(value),TRUE]))));
      }));
    }
    const b = alternatives(right);
    return or(...[...alternatives(left)].map(([wire,condition])=>and(condition,b.get(wire) ?? FALSE)));
  }

  function sameMembers(a,b) {
    return and(...[...new Set([...a.keys(),...b.keys()])].map((wire)=>{
      const x = a.get(wire) ?? FALSE, y = b.get(wire) ?? FALSE;
      return x === y ? TRUE : or(and(x,y),and(not(x),not(y)));
    }));
  }

  function domain(expression,env) {
    charge();
    const node = unwrap(expression);
    const ref = references.get(at(node.span));
    if (ref) return linked(ref,env,domain);
    if (node.kind === "identifier" && !uses.has(at(node.span))) {
      if (node.name === "Bool") return {values:[encode(false).wire,encode(true).wire]};
      if (node.name === "Unit") return {values:[unit]};
      if (node.name === "Never") return {values:[]};
    }
    if (node.kind === "call" && coreCall(node)) {
      if (node.callee.name === "Union" && node.arguments.length) {
        return {values:[...new Set(node.arguments.flatMap(argument=>domainValues(domain(argument,env))))]};
      }
      if (node.callee.name === "Set" && node.arguments.length === 1) return {elements:domainValues(domain(node.arguments[0],env))};
    }
    const points = alternatives(expressionValue(node,env));
    if (points.size !== 1 || [...points.values()][0] !== TRUE) return unsupported("Expected a fixed point or finite domain");
    return {values:[...points.keys()]};
  }

  function coreCall(node) {
    const callee = at(node.callee.span);
    return node.callee.kind === "identifier" && !references.has(callee) && !uses.has(callee);
  }

  function domainValues(domain) {
    if (domain.values) return domain.values;
    let members = [[]];
    for (const wire of domain.elements) {
      charge(members.length);
      members = [...members,...members.map(set=>[...set,wire])];
    }
    return members.map(set=>host.encodeValue(host.setValue(set.map(host.decodeValue))));
  }

  function quantified(node,env) {
    const results = [];
    visit(node.bindings,env,TRUE,(locals,guard)=>{
      const property = formula(node.body,locals);
      results.push(node.kind === "forall" ? or(not(guard),property) : and(guard,property));
    });
    return node.kind === "forall" ? and(...results) : or(...results);
  }

  function visit(bindings,env,guard,leaf,index = 0) {
    if (guard === FALSE) return;
    charge();
    if (index === bindings.length) return leaf(env,guard);
    const binding = bindings[index];
    if (binding.kind === "pattern-binding") return unsupported("Pattern binders are outside the finite collection fragment");
    const id = bindingId(binding.name);
    if (!id) return unsupported("An unlinked quantifier cannot be translated");
    const rows = binding.kind === "collection-binding" ? setRows(expressionValue(binding.source,env))
      : new Map(domainValues(domain(binding.source,env)).filter(wire=>!explicit || explicit.includes(wire)).map(wire=>[wire,TRUE]));
    for (const [wire,condition] of rows) visit(bindings,new Map(env).set(id,ground(wire)),and(guard,condition),leaf,index+1);
  }

  function expressionValue(expression,env) {
    charge();
    const node = unwrap(expression);
    const ref = references.get(at(node.span));
    if (ref) {
      const declaration = declarations.get(ref);
      if (declaration?.result?.kind === "point" && !declaration.parameters.length) {
        const value = host.evaluatePoint(ref,[]);
        if (value.status !== "available") return unsupported("The linked point cannot be evaluated");
        return ground(value.value);
      }
      return linked(ref,env,expressionValue);
    }
    switch (node.kind) {
      case "identifier": {
        const id = uses.get(at(node.span));
        if (env.has(id)) return env.get(id);
        if (!id && node.name === "Unit") return truth(TRUE);
        if (!id && node.name === "Never") return truth(FALSE);
        break;
      }
      case "unit": return ground(unit);
      case "integer": return encode(BigInt(node.digits));
      case "string": case "boolean": return encode(node.value);
      case "record": {
        let rows = [[{},TRUE]];
        for (const {label,value} of node.fields) {
          const choices = alternatives(expressionValue(value,env));
          charge(rows.length*choices.size);
          rows = rows.flatMap(([fields,guard])=>[...choices].map(([wire,condition])=>
            [{...fields,[label]:host.decodeValue(wire)},and(guard,condition)]));
        }
        const records = new Map();
        for (const [fields,guard] of rows) add(records,host.encodeValue(host.recordValue(fields)),guard);
        return choice(records);
      }
      case "projection": {
        const rows = new Map();
        for (const [wire,condition] of alternatives(expressionValue(node.base,env))) {
          const record = host.readRecord(host.decodeValue(wire));
          if (!record || !Object.hasOwn(record,node.label)) return unsupported("A projection needs a known record field");
          add(rows,host.encodeValue(record[node.label]),condition);
        }
        return choice(rows);
      }
      case "set": {
        const rows = new Map();
        for (const entry of node.items) for (const [wire,condition] of alternatives(expressionValue(entry,env))) add(rows,wire,condition);
        return set(rows);
      }
      case "collect": {
        if (node.yield.kind !== "set") break;
        const rows = new Map();
        visit(node.bindings,env,TRUE,(locals,guard)=>{
          const condition = node.where ? and(guard,formula(node.where,locals)) : guard;
          for (const [wire,entry] of alternatives(expressionValue(node.yield.value,locals))) add(rows,wire,and(condition,entry));
        });
        return set(rows);
      }
      case "forall": case "exists": return truth(quantified(node,env));
      case "call": {
        if (coreCall(node) && node.callee.name === "Members" && node.arguments.length === 1) {
          if (!explicit) return unsupported("Members requires an explicit evaluation carrier");
          return set(new Map(domainValues(domain(node.arguments[0],env)).filter(wire=>explicit.includes(wire)).map(wire=>[wire,TRUE])));
        }
        break;
      }
      case "unary": {
        if (node.operator === "not") return truth(not(formula(node.operand,env)));
        if (node.operator === "-" && node.operand.kind === "integer") return encode(-BigInt(node.operand.digits));
        break;
      }
      case "binary": return binary(node,env);
    }
    return unsupported(`Unsupported finite collection expression: ${node.kind}`);
  }

  function binary(node,env) {
    const {operator,left,right} = node;
    if (["and","or","implies","iff"].includes(operator)) {
      const a = formula(left,env), b = formula(right,env);
      return truth(operator === "and" ? and(a,b) : operator === "or" ? or(a,b)
        : operator === "implies" ? or(not(a),b) : or(and(a,b),and(not(a),not(b))));
    }
    const a = expressionValue(left,env), b = expressionValue(right,env);
    if (operator === "=" || operator === "!=") {
      const condition = equal(a,b);
      return truth(operator === "=" ? condition : not(condition));
    }
    if (operator === "in" || operator === "not in") {
      const rows = setRows(b);
      const condition = or(...[...alternatives(a)].map(([wire,guard])=>and(guard,rows.get(wire) ?? FALSE)));
      return truth(operator === "in" ? condition : not(condition));
    }
    if (["union","intersection","difference"].includes(operator)) {
      const x = setRows(a), y = setRows(b);
      return set(new Map([...new Set([...x.keys(),...y.keys()])].map((wire)=>{
        const p = x.get(wire) ?? FALSE, q = y.get(wire) ?? FALSE;
        return [wire,operator === "union" ? or(p,q) : and(p,operator === "difference" ? not(q) : q)];
      })));
    }
    return unsupported(`Unsupported finite collection operator: ${operator}`);
  }

  function formula(node,env) {
    const value = expressionValue(node,env);
    if (value.kind === "truth") return value.formula;
    if (value.kind === "ground" && value.wire === unit) return TRUE;
    return unsupported("Expected a supported truth expression");
  }

  function variable(id,finite) {
    const entries = finite.values ?? finite.elements;
    const alias = `slot${aliases.length}`;
    const rows = new Map();
    for (const wire of entries) {
      charge();
      if (!atoms.has(wire)) atoms.set(wire,`Value${atoms.size}`);
      rows.set(wire,`${atoms.get(wire)} in Witness.${alias}`);
    }
    aliases.push({id,alias,set:finite.elements !== undefined});
    const atomUnion = entries.map(wire=>atoms.get(wire)).join(" + ") || "none";
    let condition = `Witness.${alias} in (${atomUnion})`;
    if (explicit) {
      if (finite.values) condition = and(condition,or(...explicit.map(wire=>rows.get(wire) ?? FALSE)));
      else condition = and(condition,or(...explicit.map(wire=>{
        const contents = host.readSet(host.decodeValue(wire));
        if (!contents) return FALSE;
        const wanted = new Set(contents.map(host.encodeValue));
        if ([...wanted].some(wire=>!rows.has(wire))) return FALSE;
        return and(...[...rows].map(([wire,guard])=>wanted.has(wire) ? guard : not(guard)));
      })));
    }
    return {value:finite.elements ? set(rows) : choice(rows),condition};
  }

  const target = declarations.get(claim.declaration);
  if (!target || target.parameters.length || target.result) return unsupported("Expected an unannotated finite declaration");
  const root = unwrap(target.body);
  let search;
  if (claim.kind === "inhabitation") search = variable(target.id,domain(root,new Map())).condition;
  else if (root.kind === "forall" && root.bindings.every(({kind})=>kind === "domain-binding")) {
    const env = new Map(), guards = [];
    for (const binder of root.bindings) {
      const id = bindingId(binder.name);
      if (!id) return unsupported("An unlinked quantifier cannot be translated");
      const {value,condition} = variable(id,domain(binder.source,env));
      env.set(id,value);
      guards.push(condition);
    }
    search = and(...guards,not(formula(root.body,env)));
  } else search = not(formula(root,new Map()));
  const reverse = new Map([...atoms].map(([wire,label])=>[label,wire]));
  const source = ["abstract sig Atom {}",
    ...(atoms.size ? [`one sig ${[...atoms.values()].join(", ")} extends Atom {}`] : []),
    ...(aliases.length ? [`one sig Witness { ${aliases.map(({alias,set})=>`${alias}: ${set ? "set" : "one"} Atom`).join(", ")} }`] : []),
    ...[...definitions].map(([body,name])=>`pred ${name} { ${body} }`),
    `pred Search { ${search} }`, `run Search for ${Math.max(1,atoms.size)} but 1 Int`, "",
  ].join("\n");
  return {source,decodeAssignment(fields) {
    return Object.fromEntries(aliases.map(({id,alias,set})=>{
      const words = (fields?.[alias] ?? []).map(([label])=>reverse.get(String(label).replace(/\$0$/u,"")));
      if (words.some(wire=>wire === undefined) || !set && words.length !== 1) throw new TypeError("Invalid finite collection witness");
      return [id,set ? host.encodeValue(host.setValue(words.map(host.decodeValue))) : words[0]];
    }));
  }};
}
