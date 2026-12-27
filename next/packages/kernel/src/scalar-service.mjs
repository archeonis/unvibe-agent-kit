import { createHash } from "node:crypto";
import { LinkedJudgmentBudget, lowerGeneralJudgment, lowerQueryPoints } from "./general-judgment.mjs";

export const scalarTranslation = "unvibe-linked-scalar-v12";
export const scalarUnit = Symbol("Unvibe scalar unit");

const primitive = new Map([
    ["Int","int"], ["Bool","bool"], ["String","string"], ["Unit","unit"], ["Null","null"],
]);
const binaryOperators = new Set([
    "+","-","*","++","=","!=","<","<=",">",">=","belongs to","not belongs to","and","or","implies","iff",
]);
const finiteOperations = new Set(["union","intersection","difference"]);
const loweringIndexes = new WeakMap();

class UnsupportedScalar extends Error {}
class NondecreasingRecursion extends Error {}

function at({file,start,end}) {
    return JSON.stringify([file,start.offset,end.offset]);
}

function atom(value) {
    if (value === null) return ["null"];
    if (value === scalarUnit) return ["unit"];
    switch (typeof value) {
    case "bigint": return ["int",value.toString()];
    case "boolean": return ["bool",value];
    case "string": return ["string",Array.from({length:value.length},(_,i) => value.charCodeAt(i))];
    default: throw new TypeError("Expected an exact scalar point");
    }
}

function literal(node) {
    switch (node.kind) {
    case "integer": return ["int",node.digits];
    case "boolean": case "string": return atom(node.value);
    case "unit": return ["unit"];
    case "null": return ["null"];
    default: throw new UnsupportedScalar("Expected an exact scalar literal in the list");
    }
}

function indexSpecification(specification) {
    const cached = loweringIndexes.get(specification);
    if (cached) return cached;
    const declarations = new Map(specification.files.flatMap(({ast}) =>
        ast.modules.flatMap(({declarations}) => declarations.map(row => [row.id,row]))));
    const references = new Map(specification.references.map(({span,targetId}) => [at(span),targetId]));
    const lexical = new Map(specification.lexicalReferences.map(({span,bindingId}) => [at(span),bindingId]));
    const binders = new Map(specification.symbols.filter(({kind}) => kind === "binding").map(({id,span}) => [at(span),id]));
    const indexes = {declarations,references,lexical,binders};
    if (Object.isFrozen(specification)) loweringIndexes.set(specification,indexes);
    return indexes;
}

function lowering(snapshot) {
    const {declarations,references,lexical,binders} = indexSpecification(snapshot.specification);
    let remaining = 2048;

    function integerParameters(row, arguments_) {
        if (row.parameters.some(({domain}) => !core(domain,"Int"))) {
            throw new UnsupportedScalar("Parameterized scalar declarations require direct Int arguments");
        }
        if (row.parameters.length !== arguments_.length) throw new TypeError("Scalar argument count does not match the declaration");
        const bindings = new Map(row.parameters.map(({name},index) => [binders.get(at(name.span)),arguments_[index]]));
        if (bindings.has(undefined)) throw new TypeError("Missing linked scalar parameter");
        return bindings;
    }

    function declaration(id, arguments_, ancestors) {
        const row = declarations.get(id);
        if (!row || row.result || ancestors.has(id)) {
            throw new UnsupportedScalar("The Lean route supports unannotated, acyclic scalar declarations");
        }
        const bindings = integerParameters(row,arguments_);
        return expression(row.body,bindings,new Set([...ancestors,id]));
    }

    function core(node,name) {
        return node?.kind === "identifier" && node.name === name
            && !references.has(at(node.span)) && !lexical.has(at(node.span));
    }

    function universeLevel(node) {
        if (node?.kind !== "identifier" || !core(node,node.name) || !/^U[₀-₉]+$/u.test(node.name)) return;
        return node.name.slice(1).replace(/[₀-₉]/gu,digit => String(digit.charCodeAt(0)-0x2080));
    }

    function integerRestriction(id,arity) {
        const row = declarations.get(id);
        let body = row?.body;
        while (body?.kind === "group") body = body.expression;
        if (body?.kind !== "call" || !core(body.callee,"Restricted")) return;
        const [domain,predicate] = body.arguments;
        if (row.result || body.arguments.length !== 2 || !core(domain,"Int")
            || predicate?.kind !== "binder" || predicate.parameters.length !== 1) {
            throw new UnsupportedScalar("Dependent membership requires a direct Restricted(Int, x=>...) declaration");
        }
        const locals = integerParameters(row,Array.from({length:arity},(_,slot)=>["bound",slot]));
        const point = binders.get(at(predicate.parameters[0].span));
        if (!point || locals.has(point)) throw new TypeError("Missing distinct linked restriction binder");
        locals.set(point,["bound",arity]);
        return expression(predicate.body,locals,new Set([id]));
    }

    function expression(node, locals, ancestors, recursion) {
        if (--remaining < 0) throw new UnsupportedScalar("Scalar lowering exceeded its work limit");
        const lower = value => expression(value,locals,ancestors,recursion);
        switch (node.kind) {
        case "integer": case "boolean": case "string": case "unit": case "null":
            return ["literal",literal(node)];
        case "group":
            return lower(node.expression);
        case "identifier": case "projection": {
            const position = at(node.span);
            const binding = lexical.get(position);
            if (locals.has(binding)) return locals.get(binding);
            const target = references.get(position);
            if (target) return declaration(target,[],ancestors);
            if (primitive.has(node.name) && core(node,node.name)) return ["primitive",primitive.get(node.name)];
            if (core(node,"Never")) return ["empty"];
            const level = universeLevel(node);
            if (level !== undefined) return ["universe",level];
            break;
        }
        case "call": {
            if (node.arguments.length !== 1 || node.arguments[0].kind === "binder") break;
            const [argument] = node.arguments;
            if (core(node.callee,"Quote")) return ["quote",lower(argument)];
            if (core(node.callee,"El")) return ["el",lower(argument)];
            const target = references.get(at(node.callee.span));
            if (recursion && target === recursion.target) {
                const binding = lexical.get(at(ungroup(argument).span));
                if (binding === recursion.original) throw new NondecreasingRecursion();
                if (recursion.smaller && binding === recursion.smaller) return ["bound",0];
                throw new UnsupportedScalar("Recursive call does not use a directly matched subpoint");
            }
            const row = declarations.get(target);
            if (!row || row.result || ancestors.has(target) || row.parameters.length !== 1) break;
            const [parameter] = row.parameters;
            const level = universeLevel(parameter.domain);
            if (level === undefined) break;
            const binding = binders.get(at(parameter.name.span));
            if (!binding) throw new TypeError("Missing linked universe parameter");
            const input = lower(argument);
            const body = expression(row.body,new Map([[binding,input]]),new Set([...ancestors,target]));
            return ["require-universe",level,input,body];
        }
        case "unary":
            return ["unary",node.operator,lower(node.operand)];
        case "binary":
            if (binaryOperators.has(node.operator)) return ["binary",node.operator,lower(node.left),lower(node.right)];
            break;
        case "forall": case "exists": {
            const [binding] = node.bindings;
            if (node.bindings.length !== 1 || binding.kind !== "collection-binding") break;
            const source = ungroup(binding.source);
            if (source.kind !== "list" || !source.items.length || source.items.length > 32
                || source.items.some(item => ungroup(item).kind !== "integer")) break;
            const slot = binders.get(at(binding.name.span));
            if (!slot || locals.has(slot)) throw new TypeError("Missing distinct linked quantifier binder");
            const connective = node.kind === "forall" ? "and" : "or";
            const identity = node.kind === "forall" ? ["literal",["unit"]] : ["empty"];
            let terms = [identity,...source.items.map(item => expression(node.body,
                new Map([...locals,[slot,lower(item)]]),ancestors,recursion))];
            while (terms.length > 1) {
                const paired = [];
                for (let i=0; i<terms.length; i+=2) {
                    paired.push(i+1 < terms.length ? ["binary",connective,terms[i],terms[i+1]] : terms[i]);
                }
                terms = paired;
            }
            return terms[0];
        }
        case "if":
            return ["if",lower(node.condition),lower(node.consequent),lower(node.alternative)];
        case "index":
            if (node.base.kind === "list" && node.base.items.length <= 2048) {
                return ["lookup",node.base.items.map(literal),lower(node.index)];
            }
            break;
        }
        throw new UnsupportedScalar("Expression is outside the checked scalar fragment: " + node.kind);
    }

    function finiteBody(id, ancestors, lower) {
        const row = declarations.get(id);
        if (!row || row.result || row.parameters.length || ancestors.has(id)) {
            throw new UnsupportedScalar("Finite declarations require unannotated, acyclic, closed definitions");
        }
        return lower(row.body,new Set([...ancestors,id]));
    }

    function ungroup(node) {
        while (node?.kind === "group") node = node.expression;
        return node;
    }

    function recursiveChain(domain) {
        const target = references.get(at(ungroup(domain).span));
        const row = declarations.get(target);
        const recursive = ungroup(row?.body);
        if (!row || row.parameters.length || row.result || recursive?.kind !== "recursive") return;
        const carrier = ungroup(recursive.body);
        const name = binders.get(at(recursive.name.span));
        if (!name || carrier.kind !== "sum" || carrier.fields.length !== 2) return;
        const base = carrier.fields.find(field => core(ungroup(field.value),"Unit"));
        const next = carrier.fields.find(field => lexical.get(at(ungroup(field.value).span)) === name);
        if (base && next) return {base:base.label,next:next.label};
    }

    function chainInput(node, tags, ancestors) {
        let depth = 0;
        const aliases = new Set(ancestors);
        while (--remaining >= 0) {
            node = ungroup(node);
            if (node.kind === "identifier" || node.kind === "projection") {
                const target = references.get(at(node.span));
                const row = declarations.get(target);
                if (!row || row.result || row.parameters.length || aliases.has(target)) break;
                aliases.add(target);
                node = row.body;
                continue;
            }
            if (node.kind !== "call" || !core(node.callee,"Variant") || node.arguments.length !== 2) break;
            const tag = ungroup(node.arguments[0]);
            if (tag.kind !== "string") break;
            const payload = node.arguments[1];
            if (tag.value === tags.base) return {depth,payload:expression(payload,new Map(),aliases)};
            if (tag.value !== tags.next) return;
            depth++;
            node = payload;
        }
        throw new UnsupportedScalar("Expected a closed chain constructor or alias");
    }

    function strictStep([tag,op,left,right]) {
        if (tag === "bound") return true;
        if (tag === "unary" && op === "-") return strictStep(left);
        if (tag === "binary" && ["+","-","*"].includes(op)) return strictStep(left) || strictStep(right);
        return tag === "lookup" && strictStep(left);
    }

    function recursivePoint(node, ancestors) {
        if (--remaining < 0) throw new UnsupportedScalar("Recursive lowering exceeded its work limit");
        node = ungroup(node);
        if (node.kind === "identifier" || node.kind === "projection") {
            return finiteBody(references.get(at(node.span)),ancestors,recursivePoint);
        }
        const unsupported = "Expected a closed call to a structural Int fold";
        if (node.kind !== "call" || node.arguments.length !== 1) throw new UnsupportedScalar(unsupported);
        const target = references.get(at(node.callee.span));
        const row = declarations.get(target);
        if (!row || ancestors.has(target) || row.parameters.length !== 1
            || row.result?.kind !== "point" || !core(ungroup(row.result.domain),"Int")) throw new UnsupportedScalar(unsupported);
        const [parameter] = row.parameters;
        const tags = recursiveChain(parameter.domain);
        const original = binders.get(at(parameter.name.span));
        const body = ungroup(row.body);
        if (!tags || !original) throw new UnsupportedScalar(unsupported);
        if (body.kind === "call" && references.get(at(body.callee.span)) === target && body.arguments.length === 1
            && lexical.get(at(ungroup(body.arguments[0]).span)) === original) return ["nondecreasing"];
        if (body.kind !== "match" || body.cases.length !== 2 || lexical.get(at(ungroup(body.subject).span)) !== original) {
            throw new UnsupportedScalar(unsupported);
        }
        const base = body.cases.find(branch => branch.pattern.tag === tags.base);
        const step = body.cases.find(branch => branch.pattern.tag === tags.next);
        const smaller = step?.pattern.payload && binders.get(at(step.pattern.payload.span));
        if (!base || base.pattern.payload || !smaller) throw new UnsupportedScalar(unsupported);
        const context = new Set([...ancestors,target]);
        try {
            const initial = expression(base.body,new Map(),context,{target,original});
            const next = expression(step.body,new Map(),context,{target,original,smaller});
            if (!strictStep(next)) throw new UnsupportedScalar("Expected a strict structural recursive step");
            const input = chainInput(node.arguments[0],tags,ancestors);
            return input ? ["fold",initial,next,input.payload,String(input.depth)] : ["bad-constructor"];
        } catch (error) {
            if (error instanceof NondecreasingRecursion) return ["nondecreasing"];
            throw error;
        }
    }

    function pairFields(node) {
        if (node.kind !== "record" || node.fields.length !== 2) return;
        const first = node.fields.find(field => field.label === "first");
        const second = node.fields.find(field => field.label === "second");
        if (first && second) return [first.value,second.value];
    }

    function finiteItem(node, ancestors) {
        if (node.kind === "group") return finiteItem(node.expression,ancestors);
        const fields = pairFields(node);
        const scalar = value => expression(value,new Map(),ancestors);
        return fields ? ["pair",...fields.map(scalar)] : ["scalar",scalar(node)];
    }

    function projectionOf(node,label,binding) {
        return node?.kind === "projection" && node.label === label
            && lexical.get(at(node.base.span)) === binding;
    }

    // Recognize the released composition comprehension by linked occurrences.
    // The local names and the source order of the record fields are immaterial.
    function composition(node) {
        if (node.bindings.length !== 2 || node.yield.kind !== "set"
            || node.where?.kind !== "binary" || node.where.operator !== "=") return;
        const [left,right] = node.bindings;
        if (left.kind !== "collection-binding" || right.kind !== "collection-binding") return;
        const first = binders.get(at(left.name.span));
        const second = binders.get(at(right.name.span));
        const fields = pairFields(node.yield.value);
        if (!first || !second || !fields) return;
        if (projectionOf(node.where.left,"second",first) && projectionOf(node.where.right,"first",second)
            && projectionOf(fields[0],"first",first) && projectionOf(fields[1],"second",second)) {
            return [left.source,right.source];
        }
    }

    function relationView(node) {
        if (node.bindings.length !== 1 || node.yield.kind !== "set" || node.where) return;
        const [source] = node.bindings;
        if (source.kind !== "collection-binding") return;
        const binding = binders.get(at(source.name.span));
        if (!binding) return;
        const value = node.yield.value;
        if (projectionOf(value,"first",binding)) return "domain";
        if (projectionOf(value,"second",binding)) return "range";
        const fields = pairFields(value);
        if (fields && projectionOf(fields[0],"second",binding) && projectionOf(fields[1],"first",binding)) {
            return "converse";
        }
    }

    function finiteSet(node, ancestors) {
        if (--remaining < 0) throw new UnsupportedScalar("Finite lowering exceeded its work limit");
        const lower = value => finiteSet(value,ancestors);
        switch (node.kind) {
        case "group":
            return lower(node.expression);
        case "identifier": case "projection":
            return finiteBody(references.get(at(node.span)),ancestors,finiteSet);
        case "set":
            if (node.items.length <= 2048) return ["set",node.items.map(item => finiteItem(item,ancestors))];
            break;
        case "binary":
            if (finiteOperations.has(node.operator)) return [node.operator,lower(node.left),lower(node.right)];
            break;
        case "collect": {
            const sources = composition(node);
            if (sources) return ["compose",...sources.map(lower)];
            const view = relationView(node);
            if (view) return [view,lower(node.bindings[0].source)];
            break;
        }
        }
        throw new UnsupportedScalar("Expression is outside the checked finite-set fragment");
    }

    function finiteTruth(node, ancestors) {
        if (--remaining < 0) throw new UnsupportedScalar("Finite lowering exceeded its work limit");
        if (node.kind === "group") return finiteTruth(node.expression,ancestors);
        if (node.kind === "identifier" || node.kind === "projection") {
            return finiteBody(references.get(at(node.span)),ancestors,finiteTruth);
        }
        if (node.kind === "binary") {
            const {operator,left,right} = node;
            if (operator === "=" || operator === "!=") {
                return ["equal",finiteSet(left,ancestors),finiteSet(right,ancestors),operator === "!="];
            }
            if (operator === "in" || operator === "not in") {
                return ["contains",finiteItem(left,ancestors),finiteSet(right,ancestors),operator === "not in"];
            }
        }
        throw new UnsupportedScalar("Judgment is outside the checked finite-set fragment");
    }

    return {
        declaration:(id,arguments_) => declaration(id,arguments_,new Set()),
        integerRestriction,
        finite(id,kind) {
            const ancestors = new Set();
            return kind === "point" ? ["point",finiteBody(id,ancestors,finiteSet)] : finiteBody(id,ancestors,finiteTruth);
        },
        recursive:id => finiteBody(id,new Set(),recursivePoint),
    };
}

/** Lower a declaration with symbolic Int inputs for the scoped counter proof. */
export function lowerIntegerDeclaration(snapshot,symbol,arity) {
    if (!Number.isSafeInteger(arity) || arity < 0 || arity > 4) throw new TypeError("Unsupported proof arity");
    return lowering(snapshot).declaration(symbol,Array.from({length:arity},(_,index) => ["argument",index]));
}

function candidate(snapshot, query) {
    const args = query.args ?? [];
    if (!Array.isArray(args)) throw new TypeError("Expected positional arguments");
    if (query.kind === "contract") throw new UnsupportedScalar("Result contracts use the general route");
    if (args.some(value => typeof value !== "bigint")) throw new UnsupportedScalar("The quick route expects Int arguments");
    const lower = lowering(snapshot);
    const symbol = query.symbol.symbol;
    if (query.kind === "member") {
        if (Array.isArray(query.point)) throw new UnsupportedScalar("Tagged membership inputs use the general route");
        const point = atom(query.point);
        const predicate = lower.integerRestriction(symbol,args.length);
        if (predicate) return {judgment:"int-restriction",expression:predicate,captured:args.map(value=>value.toString()),point};
        const expression = lower.declaration(symbol,args.map(value=>["literal",atom(value)]));
        return {judgment:"truth",expression:["binary","belongs to",["literal",point],expression]};
    }
    try {
        return {judgment:query.kind,expression:lower.declaration(symbol,args.map(value=>["literal",atom(value)]))};
    } catch (error) {
        if (!(error instanceof UnsupportedScalar) || args.length !== 0) throw error;
        try {
            return {judgment:"finite",expression:lower.finite(symbol,query.kind)};
        } catch (finiteError) {
            if (!(finiteError instanceof UnsupportedScalar) || query.kind !== "point") throw finiteError;
            return {judgment:"recursive",expression:lower.recursive(symbol)};
        }
    }
}

function keyOf(model, identity, query, prepared) {
    return createHash("sha256").update(JSON.stringify([
        model.snapshot,model.semanticsVersion,identity,scalarTranslation,query.symbol.symbol,prepared,
    ])).digest("hex");
}

// Reserve room for the request envelope, including its cache key and id.
const quickWireBytes = 130048;
const quickWireDepth = 96;

function quickPayloadFits(payload) {
    const pending = Object.values(payload).map(value => [value,0]);
    let remaining = quickWireBytes;
    while (pending.length) {
        const [value,depth] = pending.pop();
        if (--remaining < 0) return false;
        if (Array.isArray(value)) {
            if (depth >= quickWireDepth || value.length > remaining) return false;
            remaining -= 2;
            for (const child of value) pending.push([child,depth+1]);
        } else if (typeof value === "string") {
            if (value.length > remaining) return false;
            remaining -= Buffer.byteLength(JSON.stringify(value));
        } else if (typeof value === "number" || typeof value === "boolean") {
            remaining -= String(value).length;
        } else {
            return false;
        }
        if (remaining < 0) return false;
    }
    return true;
}

function prepare(snapshot,query) {
    try {
        const prepared = candidate(snapshot,query);
        if (quickPayloadFits(prepared)) return prepared;
    } catch (error) {
        if (!(error instanceof UnsupportedScalar)) throw error;
    }
    const {specification} = snapshot;
    try {
        const {args,point} = lowerQueryPoints(query.args ?? [],query.point,query.kind === "member",atom);
        return {judgment:"general",expression:lowerGeneralJudgment(specification,indexSpecification(specification),
            query.symbol.symbol,query.kind,args,point)};
    } catch (budget) {
        if (!(budget instanceof LinkedJudgmentBudget)) throw budget;
        return {judgment:"general",expression:null};
    }
}

/** Execute linked scalar requests through the configured semantic capability. */
export function createScalarService(worker) {
    return {
        async evaluate(snapshot,query,options) {
            const model = snapshot.view.model;
            if (query.symbol?.snapshot !== model.snapshot || !snapshot.view.declarations.some(({id}) => id === query.symbol.symbol)
                || !["point","truth","member","contract"].includes(query.kind)) {
                return {model,result:{kind:"invalid",diagnostic:"invalid-judgment"}};
            }
            if (options?.signal?.aborted) return {model,result:{kind:"unknown",diagnostic:"cancelled"}};
            let prepared;
            try { prepared = prepare(snapshot,query); }
            catch (error) {
                if (error instanceof TypeError) return {model,result:{kind:"invalid",diagnostic:"invalid-judgment"}};
                throw error;
            }
            const input = keyOf(model,worker.identity,query,prepared);
            const response = await worker.evaluate({key:input,...prepared},options);
            return {model,result:response.result,provenance:worker.identity && {
                ...worker.identity,translation:scalarTranslation,input,...response.trace,
            }};
        },
        close:worker.close,
    };
}
