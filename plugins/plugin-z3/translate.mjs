export const translationRevision = "scalar-linear-v1";

export class Unsupported extends Error {}
export class WorkLimit extends Error {}

const start = ({file,start}) => JSON.stringify([file,start.offset]);
const position = ({file,start,end}) => JSON.stringify([file,start.offset,end.offset]);
const at = (name) => JSON.stringify([start(name.span),name.name]);

function ungroup(node) {
  while (node.kind === "group") node = node.expression;
  return node;
}

export function translate(ctx,{model,claim,scope},host,limit) {
  const {And,Or,Not,If,Int,Bool} = ctx;
  const T = Bool.val(true), F = Bool.val(false);
  const known = formula => ({yes:formula,no:Not(formula)});
  const negate = value => ({yes:value.no,no:value.yes});
  const all = items => ({yes:And(...items.map(item=>item.yes)),no:Or(...items.map(item=>item.no))});
  const any = items => ({yes:Or(...items.map(item=>item.yes)),no:And(...items.map(item=>item.no))});
  const uncertain = ({yes,no}) => Not(Or(yes,no));
  const thenAnd = (first,next) => ({yes:And(first.yes,next.yes),
    no:Or(first.no,And(first.yes,next.no))});
  const guarded = (defined,value) => ({yes:And(defined,value.yes),no:And(defined,value.no)});
  const declarations = new Map(model.declarations.map(item=>[item.id,item]));
  const references = new Map(model.references.map(({span,targetId})=>[position(span),targetId]));
  const referencesInScope = new Map(model.lexicalReferences.map(({span,bindingId})=>[start(span),bindingId]));
  const binders = new Map(model.bindings.map(({span,name,id})=>[at({span,name}),id]));
  const active = new Set();
  const picks = [];
  const hardUnknown = [];
  const pointAliases = new Set();
  let work = 0;
  let index = 0;

  function charge(count=1) {
    work += count;
    if (work > limit) throw new WorkLimit("The scalar translation exhausted its work limit");
  }

  function literal(value) {
    if (typeof value !== "boolean" && typeof value !== "bigint") {
      throw new Unsupported("The scalar fragment supports integer and Boolean values");
    }
    const sort = typeof value === "bigint" ? "int" : "bool";
    return {sort,value:sort === "int" ? Int.val(value) : Bool.val(value),defined:T,constant:value};
  }

  function builtin(node,name) {
    return node.kind === "identifier" && node.name === name &&
      !referencesInScope.has(start(node.span)) && !references.has(position(node.span));
  }

  function linked(node) {
    return references.get(position(node.span));
  }

  function alias(id,visit) {
    const target = declarations.get(id);
    if (!target || target.parameters.length || target.result?.kind === "inclusion" || active.has(id) || active.size >= 48) {
      throw new Unsupported("The scalar fragment requires a nonrecursive scalar declaration alias");
    }
    if (target.result?.kind === "point" && !pointAliases.has(id)) {
      if (host.evaluatePoint(id,[]).status !== "available") {
        throw new Unsupported("A scalar alias does not have a checked point value");
      }
      pointAliases.add(id);
    }
    active.add(id);
    try { return visit(target.body); }
    finally { active.delete(id); }
  }

  function bind(env,name,point) {
    const id = binders.get(at(name));
    if (!id) throw new Unsupported("A scalar binding is missing its linked identity");
    return new Map(env).set(id,point);
  }

  function definedPoint(sort,value,defined,constant) {
    return {sort,value,defined,...(constant === undefined ? {} : {constant})};
  }

  function equals(left,right) {
    if (left.sort !== right.sort) throw new Unsupported("The scalar equality operands have different sorts");
    const same = left.value.eq(right.value);
    const defined = And(left.defined,right.defined);
    return {yes:And(defined,same),no:And(defined,Not(same))};
  }

  function term(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>term(body,env));
    if (node.kind === "integer") return literal(BigInt(node.digits));
    if (node.kind === "boolean") return literal(node.value);
    if (node.kind === "identifier" && env.has(referencesInScope.get(start(node.span)))) {
      return env.get(referencesInScope.get(start(node.span)));
    }
    if (node.kind === "unary" && node.operator === "-") {
      const value = term(node.operand,env);
      if (value.sort !== "int") throw new Unsupported("Expected an integer operand");
      return definedPoint("int",value.value.neg(),value.defined,
        typeof value.constant === "bigint" ? -value.constant : undefined);
    }
    if (node.kind === "binary" && ["+","-","*"].includes(node.operator)) {
      const left = term(node.left,env), right = term(node.right,env);
      if (left.sort !== "int" || right.sort !== "int") throw new Unsupported("Expected integer arithmetic");
      const staticLeft = typeof left.constant === "bigint", staticRight = typeof right.constant === "bigint";
      if (node.operator === "*" && !staticLeft && !staticRight) {
        throw new Unsupported("Nonlinear integer multiplication is outside the scalar fragment");
      }
      const op = node.operator === "+" ? "add" : node.operator === "-" ? "sub" : "mul";
      const constant = staticLeft && staticRight ? node.operator === "+" ? left.constant+right.constant :
        node.operator === "-" ? left.constant-right.constant : left.constant*right.constant : undefined;
      return definedPoint("int",left.value[op](right.value),And(left.defined,right.defined),constant);
    }
    if (node.kind === "if") {
      const condition = truth(node.condition,env);
      const yes = term(node.consequent,env), no = term(node.alternative,env);
      if (yes.sort !== no.sort) throw new Unsupported("Conditional result arms need the same scalar sort");
      return definedPoint(yes.sort,If(condition.yes,yes.value,no.value),
        Or(And(condition.yes,yes.defined),And(condition.no,no.defined)));
    }
    if (node.kind === "let") {
      const initializer = term(node.value,env);
      const body = term(node.body,bind(env,node.name,initializer));
      return definedPoint(body.sort,body.value,And(initializer.defined,body.defined),body.constant);
    }
    if (node.kind === "index" && ungroup(node.base).kind === "list") {
      const values = ungroup(node.base).items.map(item=>term(item,env));
      const key = term(node.index,env);
      if (typeof key.constant !== "bigint" || !values.length) {
        throw new Unsupported("List access requires a literal integer index and a known element sort");
      }
      if (!values.every(item=>item.sort === values[0].sort)) throw new Unsupported("Expected a uniform scalar list");
      const actual = key.constant >= 0n && key.constant < BigInt(values.length) ? values[Number(key.constant)] : undefined;
      return definedPoint(values[0].sort,(actual ?? values[0]).value,actual ? And(key.defined,...values.map(item=>item.defined)) : F);
    }
    throw new Unsupported(`Unsupported scalar term: ${node.kind}`);
  }

  function related(left,right,operator) {
    if (operator === "=" || operator === "!=") {
      const equal = equals(left,right);
      return operator === "=" ? equal : negate(equal);
    }
    if (left.sort !== "int" || right.sort !== "int") throw new Unsupported("Ordered comparison requires integers");
    const operation = {"<":"lt","<=":"le",">":"gt",">=":"ge"}[operator];
    const value = left.value[operation](right.value);
    const defined = And(left.defined,right.defined);
    return {yes:And(defined,value),no:And(defined,Not(value))};
  }

  function collection(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>collection(body,env));
    if (node.kind === "set" || node.kind === "list") return node.items.map(item=>term(item,env));
    throw new Unsupported("Finite expansion requires an authored literal scalar set or list");
  }

  function collectionTest(expression,point,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>collectionTest(body,point,env));
    if (node.kind === "binary" && ["union","intersection","difference"].includes(node.operator)) {
      const lhs = collectionTest(node.left,point,env), rhs = collectionTest(node.right,point,env);
      const matches = node.operator === "union" ? Or(lhs.matches,rhs.matches) :
        And(lhs.matches,node.operator === "difference" ? Not(rhs.matches) : rhs.matches);
      return {defined:And(lhs.defined,rhs.defined),matches};
    }
    const values = collection(node,env);
    return {defined:And(...values.map(item=>item.defined)),
      matches:Or(...values.filter(item=>item.sort === point.sort).map(item=>point.value.eq(item.value)))};
  }

  function restricted(node) {
    return node.kind === "call" && builtin(node.callee,"Restricted") &&
      node.arguments.length === 2 && node.arguments[0].kind !== "binder" &&
      node.arguments[1].kind === "binder" && node.arguments[1].parameters.length === 1;
  }

  function membership(expression,point,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>membership(body,point,env));
    if (builtin(node,"Int") || builtin(node,"Bool") || builtin(node,"Never")) {
      const matches = builtin(node,"Int") && point.sort === "int" || builtin(node,"Bool") && point.sort === "bool";
      return {yes:matches ? point.defined : F,no:matches ? F : point.defined};
    }
    if (restricted(node)) {
      const [base,predicate] = node.arguments;
      return thenAnd(membership(base,point,env),truth(predicate.body,bind(env,predicate.parameters[0],point)));
    }
    const value = term(node,env);
    if (value.sort !== point.sort) return {yes:F,no:And(value.defined,point.defined)};
    return equals(value,point);
  }

  function domainSort(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>domainSort(body,env));
    if (builtin(node,"Int")) return "int";
    if (builtin(node,"Bool")) return "bool";
    if (builtin(node,"Never")) return undefined;
    if (restricted(node)) return domainSort(node.arguments[0],env);
    return term(node,env).sort;
  }

  function domainDefined(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>domainDefined(body,env));
    if (builtin(node,"Int") || builtin(node,"Bool") || builtin(node,"Never")) return T;
    if (restricted(node)) return domainDefined(node.arguments[0],env);
    return term(node,env).defined;
  }

  function exactDomain(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>exactDomain(body,env));
    if (builtin(node,"Int") || builtin(node,"Bool") || builtin(node,"Never") || restricted(node)) return false;
    term(node,env);
    return true;
  }

  const carrier = scope.carrier?.values.map(value=>literal(host.decodeValue(value)));

  function reduceQuantifier(node,index,env) {
    if (index === node.bindings.length) return truth(node.body,env);
    const item = node.bindings[index];
    if (item.kind === "pattern-binding") throw new Unsupported("Pattern quantifiers are outside the scalar fragment");
    const domain = item.kind === "domain-binding";
    const values = domain ? carrier : collection(item.source,env);
    if (!values) throw new Unsupported("Inner typed quantifiers require an explicit finite evaluator carrier");
    if (domain) hardUnknown.push(Not(domainDefined(item.source,env)));
    const alternatives = [];
    for (const point of values) {
      charge();
      if (domain && domainSort(item.source,env) !== point.sort) continue;
      const guard = domain ? membership(item.source,point,env) : known(point.defined);
      const before = hardUnknown.length;
      const body = reduceQuantifier(node,index+1,bind(env,item.name,point));
      for (let nested = before; nested < hardUnknown.length; nested++) {
        hardUnknown[nested] = And(guard.yes,hardUnknown[nested]);
      }
      if (domain) hardUnknown.push(uncertain(guard));
      alternatives.push(node.kind === "forall" ? any([negate(guard),body]) : all([guard,body]));
    }
    const result = node.kind === "forall" ? all(alternatives) : any(alternatives);
    if (domain) return result;
    const defined = And(...values.map(point=>point.defined));
    return {yes:And(defined,result.yes),no:And(defined,result.no)};
  }

  function truth(expression,env) {
    charge();
    const node = ungroup(expression);
    const id = linked(node);
    if (id) return alias(id,body=>truth(body,env));
    if (node.kind === "unit" || builtin(node,"Unit")) return known(T);
    if (builtin(node,"Never")) return known(F);
    if (node.kind === "unary" && node.operator === "not") return negate(truth(node.operand,env));
    if (node.kind === "if") {
      const condition = truth(node.condition,env);
      const yes = truth(node.consequent,env), no = truth(node.alternative,env);
      return {yes:Or(And(condition.yes,yes.yes),And(condition.no,no.yes)),
        no:Or(And(condition.yes,yes.no),And(condition.no,no.no))};
    }
    if (node.kind === "let") {
      const initializer = term(node.value,env);
      return guarded(initializer.defined,truth(node.body,bind(env,node.name,initializer)));
    }
    if (node.kind === "forall" || node.kind === "exists") return reduceQuantifier(node,0,env);
    if (node.kind !== "binary") throw new Unsupported(`Unsupported Unit truth expression: ${node.kind}`);
    const {operator,left,right} = node;
    if (["=","!=","<","<=",">",">="].includes(operator)) return related(term(left,env),term(right,env),operator);
    if (["in","not in","belongs to","not belongs to"].includes(operator)) {
      const point = term(left,env);
      let checked;
      if (operator.endsWith("in")) {
        const {defined,matches} = collectionTest(right,point,env);
        checked = guarded(And(point.defined,defined),known(matches));
      } else {
        checked = membership(right,point,env);
      }
      return operator.startsWith("not") ? negate(checked) : checked;
    }
    if (["and","or","implies","iff"].includes(operator)) {
      const a = truth(left,env), b = truth(right,env);
      if (operator === "and") return all([a,b]);
      if (operator === "or") return any([a,b]);
      if (operator === "implies") return any([negate(a),b]);
      return all([any([negate(a),b]),any([negate(b),a])]);
    }
    throw new Unsupported(`Unsupported scalar operator: ${operator}`);
  }

  function variable(id,sort) {
    const name = `point${index++}`;
    const value = sort === "int" ? Int.const(name) : Bool.const(name);
    picks.push({id,sort,value});
    return definedPoint(sort,value,T);
  }

  function finiteGuard(point) {
    if (!carrier) throw new Unsupported("A finite scalar quantifier requires an explicit evaluator carrier");
    return known(Or(...carrier.filter(item=>item.sort === point.sort).map(item=>point.value.eq(item.value))));
  }

  function argumentsFor(parameters,{cases,restrict,quantifier=false}) {
    let env = new Map();
    const population = [], values = [];
    let admission = known(T);
    for (const [index,parameter] of parameters.entries()) {
      charge();
      const id = cases ? String(index) : binders.get(at(parameter.name));
      if (!id) throw new Unsupported("A contract parameter is missing its linked identity");
      const point = variable(id,domainSort(parameter.domain,env) ?? "int");
      const membershipResult = membership(parameter.domain,point,env);
      const currentPopulation = restrict ? finiteGuard(point) : known(T);
      if (quantifier) {
        const previous = And(...population.map(item=>item.yes),admission.yes);
        hardUnknown.push(And(previous,Not(domainDefined(parameter.domain,env))));
        if (restrict) hardUnknown.push(And(previous,currentPopulation.yes,uncertain(membershipResult)));
      }
      admission = thenAnd(admission,membershipResult);
      if (restrict) population.push(currentPopulation);
      values.push(point);
      env = bind(env,parameter.name,point);
    }
    if (cases) {
      charge(cases.values.length);
      const rows = cases.values.map(wire=>{
        const row = host.readRecord(host.decodeValue(wire));
        if (!row || Object.keys(row).length !== parameters.length ||
          parameters.some(({name})=>!Object.hasOwn(row,name.name))) {
          throw new Unsupported("A finite argument case must name all its contract parameters");
        }
        return And(...values.map((point,index)=>{
          const authored = literal(row[parameters[index].name.name]);
          if (point.sort !== authored.sort) throw new Unsupported("A named case has a value outside the translated parameter sort");
          return point.value.eq(authored.value);
        }));
      });
      population.push(known(Or(...rows)));
    }
    return {env,population:all(population),admission};
  }

  function prepare() {
    const target = declarations.get(claim.declaration);
    if (!target || claim.arguments?.length || scope.kind === "depth" || scope.bounds?.length) {
      throw new Unsupported("The scalar backend requires a linked scalar scope without per-binding bounds");
    }
    if (claim.kind === "inhabitation" || claim.kind === "inclusion") {
      const env = new Map();
      const point = variable(target.id,domainSort(target.body,env) ?? "int");
      let source = membership(target.body,point,env);
      const defined = domainDefined(target.body,env);
      if (scope.kind === "finite" && (claim.kind === "inhabitation" || !exactDomain(target.body,env))) {
        source = thenAnd(finiteGuard(point),source);
      }
      source = guarded(defined,source);
      if (claim.kind === "inhabitation") return {search:source.yes,open:uncertain(source)};
      if (target.result?.kind !== "inclusion") throw new Unsupported("Expected an inclusion contract");
      const allowed = membership(target.result.domain,point,env);
      const result = guarded(And(defined,domainDefined(target.result.domain,env)),negate(thenAnd(source,negate(allowed))));
      return {search:result.no,open:uncertain(result)};
    }
    if (claim.kind === "constructive") {
      if (target.result?.kind !== "point") throw new Unsupported("Constructivity requires a point contract");
      const {env,admission,population} = argumentsFor(target.parameters,{cases:claim.cases,restrict:scope.kind === "finite" && !claim.cases});
      const result = term(target.body,env);
      const allowed = membership(target.result.domain,{...result,defined:T},env);
      const fails = Or(Not(result.defined),allowed.no);
      return {search:And(population.yes,admission.yes,fails),
        open:And(population.yes,Or(uncertain(admission),And(admission.yes,result.defined,uncertain(allowed))))};
    }
    if (claim.kind === "truth") {
      const root = ungroup(target.body);
      if (root.kind === "forall" && root.bindings.every(item=>item.kind === "domain-binding")) {
        const parameters = root.bindings.map(item=>({name:item.name,domain:item.source}));
        const {env,admission,population} = argumentsFor(parameters,{restrict:scope.kind === "finite",quantifier:true});
        const result = negate(thenAnd(admission,negate(truth(root.body,env))));
        return {search:And(population.yes,result.no),open:And(population.yes,uncertain(result))};
      }
      const result = truth(root,new Map());
      return {search:result.no,open:uncertain(result)};
    }
    throw new Unsupported("The scalar backend accepts truth, inhabitation, inclusion and point construction");
  }

  const {search,open} = prepare();
  const blocked = Or(...hardUnknown);
  return {search:And(search,Not(blocked)),open:Or(open,blocked),picks};
}
