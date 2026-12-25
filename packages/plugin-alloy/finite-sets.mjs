export class FiniteExpressionUnsupported extends Error {}

const TRUE = "no none";
const FALSE = "some none";
const at = (span) => JSON.stringify([span.file,span.start.offset]);
const referenceAt = (span) => JSON.stringify([span.file,span.start.offset,span.end.offset]);
const ground = (wire) => ({kind:"ground",wire});
const set = (rows) => ({kind:"set",rows});
const truth = (formula) => ({kind:"truth",formula});
const choice = (rows) => ({kind:"choice",rows});
const record = (fields) => ({kind:"record",fields});
const list = (items) => ({kind:"list",items});

export function translateFiniteSets({model,scope,claim},host) {
  if (scope.kind !== "finite" || scope.bounds?.length || claim.arguments?.length ||
      !["truth","inhabitation","constructive"].includes(claim.kind)) {
    throw new FiniteExpressionUnsupported("The finite collection fragment requires a closed finite claim");
  }
  const declarations = new Map(model.declarations.map(node => [node.id,node]));
  const references = new Map(model.references.map(({span,targetId}) => [referenceAt(span),targetId]));
  const uses = new Map(model.lexicalReferences.map(({span,bindingId}) => [at(span),bindingId]));
  const binders = new Map(model.bindings.map(({span,id,name}) => [JSON.stringify([at(span),name]),id]));
  const bindingId = (name) => binders.get(JSON.stringify([at(name.span),name.name]));
  const active = new Set();
  const atoms = new Map();
  const aliases = [];
  const definitions = new Map();
  const explicit = scope.carrier?.values;
  const invalid = [];
  let context = TRUE;
  let computingDomain = false;
  let work = 0;
  const limit = Math.min(scope.workLimit ?? 100_000,100_000);

  function charge(count = 1) {
    if ((work += count) > limit) throw new FiniteExpressionUnsupported("The finite collection translation exceeded its work limit");
  }

  function predicate(operator, parts) {
    const identity = operator === "and" ? TRUE : FALSE;
    const absorbing = operator === "and" ? FALSE : TRUE;
    if (parts.includes(absorbing)) return absorbing;
    const distinct = new Set(parts.filter(value=>value !== identity));
    const values = [...distinct];
    if (values.some(value=>distinct.has(not(value)))) return absorbing;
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

  function recordFailure(condition) {
    const failure = and(context,condition);
    if (failure === FALSE) return;
    if (computingDomain) return unsupported("A finite domain depends on a potentially undefined or inadmissible expression");
    invalid.push(failure);
  }

  function unwrap(node) {
    while (node.kind === "group") node = node.expression;
    return node;
  }

  function linked(id,env,read,args = []) {
    const declaration = declarations.get(id);
    if (!declaration || declaration.parameters.length !== args.length || active.has(id)) {
      return unsupported(`Expected a nonrecursive call with a linked signature for ${declaration?.name.name ?? "the selected function"}`);
    }
    const actuals = args.map(argument=>expressionValue(argument,env));
    active.add(id);
    try {
      const locals = new Map();
      for (const [index,parameter] of declaration.parameters.entries()) {
        const id = bindingId(parameter.name);
        if (!id) return unsupported("Expected a linked parameter binding");
        const value = actuals[index];
        const accepted = includes(parameter.domain,value,locals);
        recordFailure(not(accepted));
        locals.set(id,value);
      }
      return read(declaration.body,locals);
    }
    finally { active.delete(id); }
  }

  function within(guard,read) {
    const previous = context;
    context = and(context,guard);
    try { return read(); }
    finally { context = previous; }
  }

  function add(rows,wire,formula) {
    if (formula === FALSE) return;
    rows.set(wire,or(rows.get(wire) ?? FALSE,formula));
  }

  function alternatives(value) {
    if (value.kind === "ground") return new Map([[value.wire,TRUE]]);
    if (value.kind === "choice") return value.rows;
    if (value.kind === "truth") return new Map([[unit,value.formula]]);
    if (value.kind === "list") {
      const rows = new Map();
      for (const [members,condition] of subsets(value.items)) {
        add(rows,host.encodeValue(host.listValue(members.map(host.decodeValue))),condition);
      }
      return rows;
    }
    if (value.kind === "record") {
      let products = [[{},TRUE]];
      for (const [label,field] of value.fields) {
        const candidates = alternatives(field);
        charge(products.length*candidates.size);
        products = products.flatMap(([fields,guard])=>[...candidates].map(([wire,condition])=>
          [{...fields,[label]:host.decodeValue(wire)},and(guard,condition)]));
      }
      const rows = new Map();
      for (const [fields,guard] of products) add(rows,host.encodeValue(host.recordValue(fields)),guard);
      return rows;
    }
    if (value.kind !== "set") return unsupported("Expected a canonical finite point");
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

  function entries(value) {
    return listEntries(value) ?? canonicalSetRows(setRows(value));
  }

  function canonicalSetRows(rows) {
    const points = host.setValue([...rows.keys()].map(host.decodeValue));
    return host.readSet(points).map(point=>{
      const wire = host.encodeValue(point);
      return [wire,rows.get(wire)];
    });
  }

  function listEntries(value) {
    if (value.kind === "list") return value.items;
    if (value.kind === "ground") {
      const points = host.readList(host.decodeValue(value.wire));
      if (points) return points.map(item=>[host.encodeValue(item),TRUE]);
    }
    return undefined;
  }

  function equal(left,right) {
    if (left.kind === "record" && right.kind === "record") {
      if (left.fields.size !== right.fields.size) return FALSE;
      return and(...[...left.fields].map(([label,field])=>right.fields.has(label) ? equal(field,right.fields.get(label)) : FALSE));
    }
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
    return inDomain(()=>readDomain(expression,env));
  }

  function inDomain(read) {
    const previous = computingDomain;
    computingDomain = true;
    try { return read(); }
    finally { computingDomain = previous; }
  }

  function readDomain(expression,env) {
    charge();
    const node = unwrap(expression);
    const ref = references.get(referenceAt(node.span));
    if (ref && node.kind !== "call") return linked(ref,env,domain);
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
      if (node.callee.name === "Restricted" && node.arguments[1]?.kind === "binder") {
        const base = domain(node.arguments[0],env);
        return {...base,admit:value=>inDomain(()=>includes(node,value,env))};
      }
      if (node.callee.name === "El" && node.arguments.length === 1) {
        const quoted = expressionValue(node.arguments[0],env);
        if (quoted.kind !== "quote") return unsupported("Expected a linked quotation");
        return domain(quoted.body,quoted.env);
      }
      if (node.callee.name === "Intersect") {
        const base = node.arguments.find(argument=>unwrap(argument).kind === "product");
        const labels = base && new Set(unwrap(base).fields.map(({label})=>label));
        if (labels && node.arguments.some(argument=>closesRecord(argument,env,labels))) {
          const value = record(new Map(unwrap(base).fields.map(({label,value})=>[label,choice(new Map(
            domainValues(domain(value,env)).map(wire=>[wire,TRUE])))])));
          const admitted = [];
          for (const wire of alternatives(value).keys()) {
            const guard = includes(node,ground(wire),env);
            if (guard !== TRUE && guard !== FALSE) return unsupported("The record domain requires a closed membership judgment");
            if (guard === TRUE) admitted.push(wire);
          }
          return {values:admitted};
        }
      }
    }
    const callee = node.kind === "call" && references.get(referenceAt(node.callee.span));
    if (callee) return linked(callee,env,domain,node.arguments);
    const points = alternatives(expressionValue(node,env));
    if (points.size !== 1 || [...points.values()][0] !== TRUE) return unsupported("Expected a fixed point or finite domain");
    return {values:[...points.keys()]};
  }

  function coreCall(node) {
    const callee = at(node.callee.span);
    return node.callee.kind === "identifier" && !references.has(referenceAt(node.callee.span)) && !uses.has(callee);
  }

  function fields(value) {
    if (value.kind === "record") return value.fields;
    if (value.kind !== "ground") return undefined;
    const names = host.readRecord(host.decodeValue(value.wire));
    return names && new Map(Object.entries(names).map(([name,value])=>[name,encode(value)]));
  }

  function closesRecord(expression,env,labels) {
    const node = unwrap(expression);
    const ref = node.kind === "call" && references.get(referenceAt(node.callee.span));
    if (ref) return linked(ref,env,(body,locals)=>closesRecord(body,locals,labels),node.arguments);
    if (node.kind !== "call" || !coreCall(node) || node.callee.name !== "Restricted") return false;
    const binder = node.arguments[1];
    const test = binder?.kind === "binder" && unwrap(binder.body);
    if (!test || test.kind !== "binary" || test.operator !== "=") return false;
    for (const [left,right] of [[unwrap(test.left),test.right],[unwrap(test.right),test.left]]) {
      if (left.kind === "call" && coreCall(left) && left.callee.name === "keys" && left.arguments.length === 1 &&
          uses.get(at(left.arguments[0].span)) === bindingId(binder.parameters[0])) {
        const rows = setRows(expressionValue(right,env));
        return rows.size === labels.size && [...rows].every(([wire,guard])=>guard === TRUE && labels.has(host.decodeValue(wire)));
      }
    }
    return false;
  }

  function rankZero(expression,env,visited = new Set()) {
    charge();
    const node = unwrap(expression);
    const id = references.get(referenceAt(node.span));
    if (id) {
      const declaration = declarations.get(id);
      if (!declaration || declaration.parameters.length || visited.has(id)) return false;
      return rankZero(declaration.body,new Map(),new Set(visited).add(id));
    }
    if (node.kind === "identifier") return !uses.has(at(node.span)) && ["Int","String","Bool","Unit","Null","Never"].includes(node.name);
    if (["integer","string","boolean","unit","null"].includes(node.kind)) return true;
    if (node.kind === "unary" && node.operator === "-") return rankZero(node.operand,env,visited);
    if (node.kind === "product" || node.kind === "record") return node.fields.every(({value})=>rankZero(value,env,visited));
    if (node.kind === "set" || node.kind === "list") return node.items.every(item=>rankZero(item,env,visited));
    if (node.kind === "call" && coreCall(node)) {
      if (node.callee.name === "El" && node.arguments[0]?.kind === "identifier") {
        return env.get(uses.get(at(node.arguments[0].span)))?.rankZero === true;
      }
      if (["Set","List","Union","Intersect","Difference"].includes(node.callee.name)) {
        return node.arguments.every(argument=>rankZero(argument,env,visited));
      }
    }
    return false;
  }

  function includes(expression,candidate,env) {
    const node = unwrap(expression);
    const ref = references.get(referenceAt(node.span));
    if (ref && node.kind !== "call") return linked(ref,env,(body,locals)=>includes(body,candidate,locals));
    if (node.kind === "product") {
      const record = fields(candidate);
      if (!record) return or(...[...alternatives(candidate)].flatMap(([wire,guard])=>fields(ground(wire))
        ? [and(guard,includes(node,ground(wire),env))] : []));
      return and(...node.fields.map(({label,value})=>record.has(label) ? includes(value,record.get(label),env) : FALSE));
    }
    if (node.kind === "identifier" && !uses.has(at(node.span))) {
      if (node.name === "U₀" && candidate.kind === "quote") {
        if (!candidate.rankZero) return unsupported("The quoted descriptor has no supported level-zero rank judgment");
        return TRUE;
      }
      if (["Int","String","Bool","Unit","Never"].includes(node.name)) {
        return or(...[...alternatives(candidate)].map(([wire,guard])=>{
          const expected = {Int:"bigint",String:"string",Bool:"boolean"}[node.name];
          return (node.name === "Unit" ? wire === unit : expected && typeof host.decodeValue(wire) === expected) ? guard : FALSE;
        }));
      }
    }
    if (node.kind === "call") {
      const ref = references.get(referenceAt(node.callee.span));
      if (ref) return linked(ref,env,(body,locals)=>includes(body,candidate,locals),node.arguments);
      if (coreCall(node)) {
        const [first,second] = node.arguments;
        switch (node.callee.name) {
          case "El": {
            const quoted = expressionValue(first,env);
            if (quoted.kind !== "quote") return unsupported("Expected a linked quotation");
            return includes(quoted.body,candidate,quoted.env);
          }
          case "Set": return and(...[...setRows(candidate)].map(([wire,guard])=>or(not(guard),includes(first,ground(wire),env))));
          case "List": {
            const items = listEntries(candidate);
            return items ? and(...items.map(([wire,guard])=>or(not(guard),includes(first,ground(wire),env)))) : FALSE;
          }
          case "Union": return or(...node.arguments.map(type=>includes(type,candidate,env)));
          case "Intersect": return and(...node.arguments.map(type=>includes(type,candidate,env)));
          case "Restricted": {
            if (second?.kind !== "binder" || second.parameters.length !== 1) return unsupported("Expected a restriction binder");
            const admitted = includes(first,candidate,env);
            if (admitted === FALSE) return FALSE;
            return and(admitted,within(admitted,()=>formula(second.body,new Map(env).set(bindingId(second.parameters[0]),candidate))));
          }
        }
      }
    }
    return equal(expressionValue(node,env),candidate);
  }

  function domainValues(domain) {
    const candidates = domain.values ?? powerSet(domain.elements);
    return domain.admit ? candidates.filter(wire=>{
      const admitted = domain.admit(ground(wire));
      if (admitted !== TRUE && admitted !== FALSE) return unsupported("A nested finite domain must be closed");
      return admitted === TRUE;
    }) : candidates;
  }

  function powerSet(elements) {
    let members = [[]];
    for (const wire of elements) {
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
    if (index === bindings.length) return within(guard,()=>leaf(env,guard));
    const binding = bindings[index];
    if (binding.kind === "pattern-binding") return unsupported("Pattern binders are outside the finite collection fragment");
    const id = bindingId(binding.name);
    if (!id) return unsupported("An unlinked quantifier cannot be translated");
    const rows = within(guard,()=>binding.kind === "collection-binding" ? entries(expressionValue(binding.source,env))
      : canonicalSetRows(new Map(domainValues(domain(binding.source,env))
          .filter(wire=>!explicit || explicit.includes(wire)).map(wire=>[wire,TRUE]))));
    for (const [wire,condition] of rows) visit(bindings,new Map(env).set(id,ground(wire)),and(guard,condition),leaf,index+1);
  }

  function expressionValue(expression,env) {
    charge();
    const node = unwrap(expression);
    const ref = references.get(referenceAt(node.span));
    if (ref && node.kind !== "call") {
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
      case "record": return record(new Map(node.fields.map(({label,value})=>[label,expressionValue(value,env)])));
      case "projection": {
        const base = expressionValue(node.base,env);
        const known = fields(base);
        if (known?.has(node.label)) return known.get(node.label);
        const rows = new Map();
        for (const [wire,condition] of alternatives(base)) {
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
      case "list": return list(node.items.flatMap(item=>[...alternatives(expressionValue(item,env))]));
      case "map": {
        const rows = new Map();
        for (const {key,value} of node.entries) {
          const keys = alternatives(expressionValue(key,env));
          const values = alternatives(expressionValue(value,env));
          for (const [wire,guard] of keys) {
            const previous = rows.get(wire);
            if (previous) recordFailure(and(guard,previous.present));
            const possible = previous?.values ?? new Map();
            for (const [entry,condition] of values) add(possible,entry,and(guard,condition));
            rows.set(wire,{present:or(guard,previous?.present ?? FALSE),values:possible});
          }
        }
        return {kind:"map",rows};
      }
      case "index": {
        const map = expressionValue(node.base,env);
        if (map.kind !== "map") return unsupported("Only finite map lookup is supported in this fragment");
        const rows = new Map();
        for (const [wire,guard] of alternatives(expressionValue(node.index,env))) {
          const item = map.rows.get(wire);
          recordFailure(and(guard,not(item?.present ?? FALSE)));
          if (item) for (const [wire,condition] of item.values) add(rows,wire,and(guard,condition));
        }
        return choice(rows);
      }
      case "collect": {
        if (node.yield.kind === "map") break;
        const rows = new Map(), ordered = [];
        visit(node.bindings,env,TRUE,(locals,guard)=>{
          const condition = node.where ? and(guard,formula(node.where,locals)) : guard;
          if (condition !== FALSE) within(condition,()=>{
            for (const [wire,entry] of alternatives(expressionValue(node.yield.value,locals))) {
              if (node.yield.kind === "list") ordered.push([wire,and(condition,entry)]);
              else add(rows,wire,and(condition,entry));
            }
          });
        });
        return node.yield.kind === "list" ? list(ordered) : set(rows);
      }
      case "forall": case "exists": return truth(quantified(node,env));
      case "call": {
        const callee = references.get(referenceAt(node.callee.span));
        if (callee) return linked(callee,env,expressionValue,node.arguments);
        if (coreCall(node) && node.callee.name === "Members" && node.arguments.length === 1) {
          if (!explicit) return unsupported("Members requires an explicit evaluation carrier");
          return set(new Map(domainValues(domain(node.arguments[0],env)).filter(wire=>explicit.includes(wire)).map(wire=>[wire,TRUE])));
        }
        if (!coreCall(node)) break;
        const [first,second,third] = node.arguments;
        if (node.callee.name === "Quote" && node.arguments.length === 1) {
          return {kind:"quote",body:first,env,rankZero:rankZero(first,env)};
        }
        if (node.callee.name === "keys" && node.arguments.length === 1) {
          const value = expressionValue(first,env);
          const known = fields(value);
          if (known) return set(new Map([...known.keys()].map(name=>[encode(name).wire,TRUE])));
          return unsupported("keys needs a fixed finite record shape");
        }
        if (node.callee.name === "cardinality" && node.arguments.length === 1) {
          const rows = entries(expressionValue(first,env));
          let counts = new Map([[0n,TRUE]]);
          for (const [,guard] of rows) {
            charge(counts.size);
            const next = new Map();
            for (const [count,condition] of counts) {
              add(next,count,and(condition,not(guard)));
              add(next,count+1n,and(condition,guard));
            }
            counts = next;
          }
          return choice(new Map([...counts].map(([count,condition])=>[encode(count).wire,condition]).filter(([,condition])=>condition !== FALSE)));
        }
        if (node.callee.name === "repeat" && third?.kind === "binder" && third.parameters.length === 2) {
          const [index,accumulator] = third.parameters.map(bindingId);
          const lengths = alternatives(expressionValue(first,env));
          let value = expressionValue(second,env);
          const limit = [...lengths.keys()].reduce((max,wire)=>{
            const count = host.decodeValue(wire);
            if (typeof count !== "bigint" || count < 0n || count > 128n) return unsupported("repeat requires a bounded nonnegative iteration count");
            return Math.max(max,Number(count));
          },0);
          for (let step=0; step<limit; step++) {
            charge();
            const guard = or(...[...lengths].filter(([wire])=>host.decodeValue(wire)>BigInt(step)).map(([,guard])=>guard));
            if (guard === FALSE) continue;
            const after = within(guard,()=>expressionValue(third.body,new Map(env).set(index,encode(BigInt(step))).set(accumulator,value)));
            if (guard === TRUE) value = after;
            else {
              const accumulated = new Map();
              for (const [wire,condition] of setRows(value)) add(accumulated,wire,and(not(guard),condition));
              for (const [wire,condition] of setRows(after)) add(accumulated,wire,and(guard,condition));
              value = set(accumulated);
            }
          }
          return value;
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
    const a = expressionValue(left,env);
    if (operator === "belongs to" || operator === "not belongs to") {
      const member = includes(right,a,env);
      return truth(operator === "belongs to" ? member : not(member));
    }
    const b = expressionValue(right,env);
    if (operator === "=" || operator === "!=") {
      const condition = equal(a,b);
      return truth(operator === "=" ? condition : not(condition));
    }
    if (["+","-","*","<","<=",">",">="].includes(operator)) {
      const rows = new Map();
      const predicates = [];
      const lhs = alternatives(a), rhs = alternatives(b);
      charge(lhs.size*rhs.size);
      for (const [p,g] of lhs) for (const [q,h] of rhs) {
        const x = host.decodeValue(p), y = host.decodeValue(q), condition = and(g,h);
        if (typeof x !== "bigint" || typeof y !== "bigint") return unsupported("Expected finite integer operands");
        if (["+","-","*"].includes(operator)) {
          const result = operator === "+" ? x+y : operator === "-" ? x-y : x*y;
          if ((result < 0n ? -result : result) >> 4096n) return unsupported("A finite integer exceeded its interpretation bound");
          add(rows,encode(result).wire,condition);
        } else if (operator === "<" ? x<y : operator === "<=" ? x<=y : operator === ">" ? x>y : x>=y) predicates.push(condition);
      }
      return ["+","-","*"].includes(operator) ? choice(rows) : truth(or(...predicates));
    }
    if (operator === "in" || operator === "not in") {
      const rows = new Map();
      for (const [wire,guard] of entries(b)) add(rows,wire,guard);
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
    const value = finite.elements ? set(rows) : choice(rows);
    return {value,condition:finite.admit ? and(condition,finite.admit(value)) : condition};
  }

  const target = declarations.get(claim.declaration);
  const constructing = claim.kind === "constructive";
  if (!target || (constructing ? target.result?.kind !== "point" : target.parameters.length || target.result)) {
    return unsupported("Expected a finite declaration of the selected claim kind");
  }
  const root = unwrap(target.body);
  let search;
  let coverage;
  if (constructing) {
    const env = new Map(), guards = [];
    for (const parameter of target.parameters) {
      const id = bindingId(parameter.name);
      if (!id) return unsupported("A symbolic construction requires a linked parameter binding");
      const {value,condition} = variable(id,domain(parameter.domain,env));
      env.set(id,value);
      guards.push(condition);
    }
    coverage = and(...guards);
    const accepted = includes(target.result.domain,expressionValue(root,env),env);
    search = and(coverage,or(not(accepted),...invalid));
  } else if (claim.kind === "inhabitation") search = variable(target.id,domain(root,new Map())).condition;
  else if (root.kind === "forall" && root.bindings.every(({kind})=>kind === "domain-binding")) {
    const env = new Map(), guards = [];
    for (const binder of root.bindings) {
      const id = bindingId(binder.name);
      if (!id) return unsupported("An unlinked quantifier cannot be translated");
      const {value,condition} = variable(id,domain(binder.source,env));
      env.set(id,value);
      guards.push(condition);
    }
    const conclusion = formula(root.body,env);
    search = and(...guards,or(not(conclusion),...invalid));
  } else {
    const conclusion = formula(root,new Map());
    search = or(not(conclusion),...invalid);
  }
  const reverse = new Map([...atoms].map(([wire,label])=>[label,wire]));
  const alloyScope = `for ${Math.max(1,atoms.size)} but 1 Int`;
  const source = ["abstract sig Atom {}",
    ...(atoms.size ? [`one sig ${[...atoms.values()].join(", ")} extends Atom {}`] : []),
    ...(aliases.length ? [`one sig Witness { ${aliases.map(({alias,set})=>`${alias}: ${set ? "set" : "one"} Atom`).join(", ")} }`] : []),
    ...[...definitions].map(([body,name])=>`pred ${name} { ${body} }`),
    `pred Search { ${search} }`, `run Search ${alloyScope}`,
    ...(coverage === undefined ? [] : [`pred Coverage { ${coverage} }`, `run Coverage ${alloyScope}`]), "",
  ].join("\n");
  return {source,construction:constructing,decodeAssignment(fields) {
    return Object.fromEntries(aliases.map(({id,alias,set})=>{
      const words = (fields?.[alias] ?? []).map(([label])=>reverse.get(String(label).replace(/\$0$/u,"")));
      if (words.some(wire=>wire === undefined) || !set && words.length !== 1) throw new TypeError("Invalid finite collection witness");
      return [id,set ? host.encodeValue(host.setValue(words.map(host.decodeValue))) : words[0]];
    }));
  }};
}
