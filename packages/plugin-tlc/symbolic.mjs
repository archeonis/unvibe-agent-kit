export class SymbolicUnsupported extends Error {}

export function symbolicEvidence(output,states) {
  const path = [...output.matchAll(/^(?:\/\\ )?s = (\d+)\r?$/gm)].map(([,id])=>states[Number(id)-1]);
  if (!path.length || path.some(value=>value === undefined)) throw new TypeError("Invalid symbolic state trace");
  return {kind:"trace",states:path,transitions:path.slice(1).map(()=>0)};
}

const location = ({file,start:{offset}}) => JSON.stringify([file,offset]);
const referenceAt = ({file,start,end}) => JSON.stringify([file,start.offset,end.offset]);
const and = " /\\ ";
const or = " \\/ ";
const comparison = new Map([["=","="],["!=","#"],["<","<"],["<=","<="],[">",">"],[">=",">="],["in","\\in"],["not in","\\notin"]]);
const arithmetic = new Map([["+","+"],["-","-"],["*","*"],["union","\\cup"],["intersection","\\cap"],["difference","\\"]]);
const logic = new Map([["and",and],["or",or],["implies"," => "],["iff"," <=> "]]);

export function translateSymbolic({model,scope,claim},host) {
  const {system,property} = claim;
  if (!scope.carrier || scope.bounds?.length || claim.fairness?.length || !["invariant","reachability","deadlock-free"].includes(property.kind)) {
    throw new SymbolicUnsupported("The symbolic fragment requires an explicit state carrier and a safety, reachability or deadlock claim");
  }
  const declarations = new Map(model.declarations.map(node => [node.id,node]));
  const references = new Map(model.references.map(({span,targetId}) => [referenceAt(span),targetId]));
  const uses = new Map(model.lexicalReferences.map(({span,bindingId}) => [location(span),bindingId]));
  const binders = new Map(model.bindings.map(({span,id,name}) => [JSON.stringify([location(span),name]),id]));
  const bindingId = ({span,name}) => binders.get(JSON.stringify([location(span),name]));
  let work = 0;
  let stateBits = 1;
  function charge(count = 1) {
    work += count;
    if (work > (scope.workLimit ?? 500_000)) throw new SymbolicUnsupported("The symbolic model exceeded its translation work limit");
  }

  function unwrap(node) {
    while (node.kind === "group") node = node.expression;
    return node;
  }

  function string(value) {
    if (!/^[\t\n\r\x20-\x7e]*$/u.test(value)) throw new SymbolicUnsupported("The symbolic text fragment requires ASCII state text");
    return JSON.stringify(value);
  }

  function record(entries) {
    if (!entries.length) return "[key \\in {} |-> FALSE]";
    return "[" + entries.map(([name,value])=>{
      if (!/^[A-Za-z][A-Za-z0-9_]*$/u.test(name)) throw new SymbolicUnsupported("Unsupported symbolic record label");
      return `${name} |-> ${value}`;
    }).join(", ") + "]";
  }

  function point(value) {
    charge();
    if (typeof value === "bigint") {
      stateBits = Math.max(stateBits,integerBits(value));
      return `(${value})`;
    }
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    if (typeof value === "string") return string(value);
    if (value === null) return '<<"Null">>';
    const fields = host.readRecord(value);
    if (fields) return record(Object.entries(fields).map(([name,field])=>[name,point(field)]));
    const members = host.readSet(value);
    if (members) return "{" + members.map(point).join(", ") + "}";
    throw new SymbolicUnsupported("A state carrier value is outside the symbolic scalar, record and set fragment");
  }

  function bounded(bits) {
    if (bits > 30) throw new SymbolicUnsupported("The symbolic integer fragment requires all intermediate magnitudes to fit within 30 bits");
    return bits;
  }

  const integerBits = value => bounded((value < 0n ? -value : value).toString(2).length);
  const value = (source,bits = 0) => ({category:"value",source,bits});
  const truth = source => ({category:"truth",source});
  const unit = {category:"unit",source:"TRUE"};
  function asTruth(term) {
    if (term.category === "value") throw new SymbolicUnsupported("Expected a symbolic truth descriptor");
    return term.source;
  }
  function asValue(term) {
    if (term.category !== "value") throw new SymbolicUnsupported("Expected a symbolic point value");
    return term.source;
  }

  const active = new Set();
  function expression(input,env) {
    charge();
    const node = unwrap(input);
    const target = references.get(referenceAt(node.span));
    if (target) {
      const declaration = declarations.get(target);
      if (!declaration || declaration.parameters.length || active.has(target)) {
        throw new SymbolicUnsupported("Only nonrecursive closed aliases can occur inside a symbolic expression");
      }
      active.add(target);
      try { return expression(declaration.body,env); }
      finally { active.delete(target); }
    }
    switch (node.kind) {
      case "identifier": {
        const local = env.get(uses.get(location(node.span)));
        if (local) return local;
        if (node.name === "Never") return truth("FALSE");
        if (node.name === "Unit") return unit;
        break;
      }
      case "integer": return value(`(${BigInt(node.digits)})`,integerBits(BigInt(node.digits)));
      case "boolean": return value(node.value ? "TRUE" : "FALSE");
      case "string": return value(string(node.value));
      case "null": return value('<<"Null">>');
      case "unit": return unit;
      case "record": {
        const fields = node.fields.map(({label,value})=>[label,expression(value,env)]);
        return value(record(fields.map(([label,term])=>[label,asValue(term)])),Math.max(0,...fields.map(([,term])=>term.bits)));
      }
      case "projection": {
        const base = expression(node.base,env);
        return value(`(${asValue(base)})[${string(node.label)}]`,base.bits);
      }
      case "set": {
        const terms = node.items.map(item=>expression(item,env));
        return value("{" + terms.map(asValue).join(", ") + "}",Math.max(0,...terms.map(term=>term.bits)));
      }
      case "if": {
        const condition = asTruth(expression(node.condition,env));
        const one = expression(node.consequent,env), other = expression(node.alternative,env);
        if (one.category === "value" && other.category === "value") {
          return value(`(IF ${condition} THEN ${one.source} ELSE ${other.source})`,Math.max(one.bits,other.bits));
        }
        return truth(`(IF ${condition} THEN ${asTruth(one)} ELSE ${asTruth(other)})`);
      }
      case "let": {
        const id = bindingId(node.name);
        if (!id) throw new SymbolicUnsupported("A symbolic let requires a linked binder");
        return expression(node.body,new Map(env).set(id,expression(node.value,env)));
      }
      case "unary": {
        const term = expression(node.operand,env);
        return node.operator === "not" ? truth(`(~${asTruth(term)})`) : value(`(-${asValue(term)})`,term.bits);
      }
      case "binary": {
        const {operator,left,right} = node;
        const a = expression(left,env), b = expression(right,env);
        const boolean = logic.get(operator);
        if (boolean) return truth(`(${asTruth(a)}${boolean}${asTruth(b)})`);
        const relation = comparison.get(operator);
        if (operator === "=" || operator === "!=") {
          if ((a.category === "value") !== (b.category === "value")) return truth(operator === "=" ? "FALSE" : "TRUE");
          return truth(`(${a.source} ${relation} ${b.source})`);
        }
        if (relation) return truth(`(${asValue(a)} ${relation} ${asValue(b)})`);
        const operation = arithmetic.get(operator);
        if (operation) {
          const largest = Math.max(a.bits ?? 0,b.bits ?? 0);
          const bits = operator === "*" ? a.bits + b.bits : operator === "+" || operator === "-" ? largest+1 : largest;
          return value(`(${asValue(a)} ${operation} ${asValue(b)})`,bounded(bits));
        }
        break;
      }
    }
    throw new SymbolicUnsupported("Unsupported symbolic expression: " + node.kind);
  }

  function predicate(id,args) {
    const declaration = declarations.get(id);
    if (!declaration || declaration.parameters.length !== args.length || declaration.result) {
      throw new SymbolicUnsupported("The symbolic claim requires unannotated state predicates of the expected arity");
    }
    const env = new Map();
    for (const [index,{name,domain}] of declaration.parameters.entries()) {
      const key = bindingId(name);
      if (!key || references.get(referenceAt(unwrap(domain).span)) !== system.state) {
        throw new SymbolicUnsupported("A symbolic predicate parameter must use the selected state domain");
      }
      env.set(key,value(`States[${args[index]}]`,stateBits));
    }
    return asTruth(expression(declaration.body,env));
  }

  const states = [];
  const encodings = [];
  for (const member of new Set(scope.carrier.values)) {
    const admission = host.evaluateMembership(system.state,[],member);
    if (admission.status !== "available") throw new SymbolicUnsupported(admission.reason);
    if (!admission.value) continue;
    states.push(member);
    encodings.push(point(host.decodeValue(member)));
  }
  const depth = scope.kind === "depth";
  const reachability = property.kind === "reachability";
  const deadlock = property.kind === "deadlock-free";
  const module = [
    "---- MODULE UnvibeModel ----",
    "EXTENDS Integers, Sequences",
    "VARIABLE " + (depth ? "s, depth" : "s"),
    "States == <<" + encodings.join(", ") + ">>",
    "Candidates == 1 .. Len(States)",
    "Start(state) == " + predicate(system.initial,["state"]),
    "Step(before, after) == " + predicate(system.next,["before","after"]),
    ...(system.terminal ? ["Terminal(state) == " + predicate(system.terminal,["state"])] : ["Terminal(state) == FALSE"]),
    "Init == s \\in {state \\in Candidates : Start(state)}" + (depth ? and + "depth = 0" : ""),
    "Next == \\E candidate \\in Candidates : Step(s, candidate)" + and + "s' = candidate" +
      (depth ? and + "depth < " + scope.maxSteps + and + "depth' = depth + 1" : ""),
    "Claim == (s \\in Candidates)" + and + "(" +
      (deadlock ? "Terminal(s)" + or + "(\\E candidate \\in Candidates : Step(s, candidate))"
        : reachability ? "~(" + predicate(property.target,["s"]) + ")" : predicate(property.predicate,["s"])) + ")",
    ...(depth ? ["StateView == s"] : []),
    "====",
  ].join("\n");
  const config = ["CHECK_DEADLOCK FALSE","INIT Init","NEXT Next","INVARIANT Claim",...(depth ? ["VIEW StateView"] : []),""].join("\n");
  return {module,config,states,reachability};
}
