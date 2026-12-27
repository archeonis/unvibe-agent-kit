const at = ({file,start,end}) => JSON.stringify([file,start.offset,end.offset]);
const units = value => Array.from({length:value.length},(_,i) => value.charCodeAt(i));
const maxDepth = 256;
const maxTerms = 4096;

export class LinkedJudgmentBudget extends Error {}

function pointTuple(value,length) {
    if (!Array.isArray(value) || (length !== undefined && value.length !== length)) {
        throw new TypeError("Invalid tagged point tuple");
    }
    return value;
}

function pointText(value) {
    if (typeof value !== "string") throw new TypeError("Expected text in point transport");
    return units(value);
}

function pointInteger(value) {
    if (typeof value !== "string" || !/^(?:0|-?[1-9][0-9]*)$/u.test(value)) throw new TypeError("Invalid exact Int");
    return value;
}

/** Lower exact points supplied through the released point transport or the candidate value wire. */
export function lowerQueryPoints(args,memberPoint,isMember,encodeAtom) {
    let remaining = maxTerms;

    function charge(depth) {
        if (depth >= 96 || remaining-- === 0) throw new LinkedJudgmentBudget();
    }

    function encodeCode(value,depth) {
        const [tag,data] = pointTuple(value);
        if (["unit","null","int","bool","string"].includes(tag)) return encode(value,depth);
        charge(depth);
        switch (tag) {
        case "empty": return [pointTuple(value,1)[0]];
        case "primitive":
            pointTuple(value,2);
            if (!["int","bool","string"].includes(data)) throw new TypeError("Invalid primitive descriptor");
            return [tag,data];
        case "universe":
            pointTuple(value,2);
            if (typeof data !== "string" || !/^(?:0|[1-9][0-9]*)$/u.test(data)) throw new TypeError("Invalid universe level");
            return [tag,data];
        case "int-interval":
            return [tag,...pointTuple(value,3).slice(1).map(bound => bound === null ? null : pointInteger(bound))];
        case "quote":
            return [tag,encodeCode(pointTuple(value,2)[1],depth+1)];
        default: throw new TypeError("Unknown quotation descriptor");
        }
    }

    function encode(value,depth) {
        charge(depth);
        if (!Array.isArray(value)) return encodeAtom(value);
        const child = point => encode(point,depth+1);
        const [tag,data] = value;
        switch (tag) {
        case "unvibe-point-v1":
            return child(pointTuple(value,2)[1]);
        case "unit": case "null":
            return [pointTuple(value,1)[0]];
        case "int": return [tag,pointInteger(pointTuple(value,2)[1])];
        case "code": return [tag,encodeCode(pointTuple(value,2)[1],depth+1)];
        case "bool":
            pointTuple(value,2);
            if (typeof data !== "boolean") throw new TypeError("Invalid exact Bool");
            return [tag,data];
        case "string":
            pointTuple(value,2);
            if (typeof data === "string") return [tag,pointText(data)];
            return [tag,Array.from(pointTuple(data),unit => {
                if (!Number.isInteger(unit) || unit < 0 || unit > 65535) throw new TypeError("Invalid UTF-16 code unit");
                return unit;
            })];
        case "list": case "set":
            return [tag,Array.from(pointTuple(pointTuple(value,2)[1]),child)];
        case "record": {
            const labels = new Set();
            return [tag,Array.from(pointTuple(pointTuple(value,2)[1]),field => {
                const [label,point] = pointTuple(field,2);
                const encoded = pointText(label);
                if (labels.has(label)) throw new TypeError("Duplicate record field");
                labels.add(label);
                return [encoded,child(point)];
            })];
        }
        case "map":
            return [tag,Array.from(pointTuple(pointTuple(value,2)[1]),pair => Array.from(pointTuple(pair,2),child))];
        case "variant":
            pointTuple(value,3);
            return [tag,pointText(data),child(value[2])];
        case "quote": {
            const [,via,model,module,member,entry,arguments_,level,identity] = pointTuple(value,9);
            if (via !== "point" && via !== "quote") throw new TypeError("Invalid quotation reference mode");
            if (typeof level !== "string" || !/^(?:0|[1-9][0-9]*)$/u.test(level)) throw new TypeError("Invalid quotation rank");
            return [tag,via,pointText(model),pointText(module),pointText(member),entry === null ? null : pointText(entry),
                Array.from(pointTuple(arguments_),child),level,pointText(identity)];
        }
        default: throw new TypeError("Unknown tagged point");
        }
    }

    return {args:Array.from(args,value => encode(value,0)),point:isMember ? encode(memberPoint,0) : null};
}

/** Lower a declaration closure with postorder terms and de Bruijn-local references. */
export function lowerGeneralJudgment(specification,indexes,symbol,kind,args,point) {
    const {declarations,references,lexical,binders} = indexes;
    const constructors = new Map((specification.contextualCalls ?? [])
        .filter(call => call.unresolved).map(call => [at(call.span),call.tag]));
    const slots = new Map();
    const pending = [];
    const definitions = [];
    const terms = [];
    let depth = 0;

    function term(tag,...fields) {
        if (terms.length === maxTerms) throw new LinkedJudgmentBudget();
        terms.push([tag,...fields]);
        return terms.length-1;
    }

    function node(tag,children,labels = []) {
        return term("node",tag,labels.map(units),children);
    }

    function scope(count,body) {
        return term("bind",count,body);
    }

    function extend(locals,names) {
        const bindings = names.map(({span}) => {
            const id = binders.get(at(span));
            if (id === undefined) throw new TypeError("Missing linked binder");
            return id;
        });
        return [...locals,...bindings];
    }

    function declarationSlot(id) {
        if (!slots.has(id)) {
            if (!declarations.has(id)) throw new TypeError("Missing linked definition");
            slots.set(id,pending.length);
            pending.push(id);
        }
        return slots.get(id);
    }

    function iterations(bindings,body,locals) {
        const lowered = [];
        for (const binding of bindings) {
            const source = expression(binding.source,locals);
            const names = binding.kind === "pattern-binding"
                ? [binding.pattern.payload].filter(Boolean) : [binding.name];
            const labels = binding.kind === "pattern-binding" ? [binding.pattern.tag] : [];
            lowered.push({kind:binding.kind,source,arity:names.length,labels});
            locals = extend(locals,names);
        }
        return lowered.reduceRight((child,{kind,source,arity,labels}) =>
            node(kind,[source,scope(arity,child)],labels),body(locals));
    }

    function expression(value,locals) {
        if (depth === maxDepth) throw new LinkedJudgmentBudget();
        depth++;
        try { return lowerExpression(value,locals); }
        finally { depth--; }
    }

    function lowerExpression(value,locals) {
        const lower = child => expression(child,locals);
        const position = at(value.span);
        const definition = references.get(position);
        if (definition !== undefined) return term("definition",declarationSlot(definition));
        switch (value.kind) {
        case "identifier": {
            const binding = lexical.get(position);
            if (binding !== undefined) {
                const index = locals.lastIndexOf(binding);
                if (index < 0) throw new TypeError("Linked binder is outside its scope");
                return term("local",locals.length-index-1);
            }
            const tag = constructors.get(position);
            return tag === undefined ? term("builtin",value.name) : node("constructor-name",[],[tag]);
        }
        case "integer": return term("atom",["int",value.digits]);
        case "boolean": return term("atom",["bool",value.value]);
        case "string": return term("atom",["string",units(value.value)]);
        case "unit": case "null": return term("atom",[value.kind]);
        case "group": return lower(value.expression);
        case "call": return node("call",[lower(value.callee),...value.arguments.map(lower)]);
        case "projection": return node("projection",[lower(value.base)],[value.label]);
        case "index": return node("index",[lower(value.base),lower(value.index)]);
        case "unary": return node("unary",[lower(value.operand)],[value.operator]);
        case "binary": return node("binary",[lower(value.left),lower(value.right)],[value.operator]);
        case "if": return node("if",[lower(value.condition),lower(value.consequent),lower(value.alternative)]);
        case "binder": return node("binder",[scope(value.parameters.length,
            expression(value.body,extend(locals,value.parameters)))]);
        case "let": return node("let",[lower(value.value),scope(1,expression(value.body,extend(locals,[value.name])))]);
        case "recursive": return node("recursive",[scope(1,expression(value.body,extend(locals,[value.name])))]);
        case "list": case "set": return node(value.kind,value.items.map(lower));
        case "map": return node("map",value.entries.map(entry => node("entry",[lower(entry.key),lower(entry.value)])));
        case "record": case "sum":
            return node(value.kind,value.fields.map(field => lower(field.value)),value.fields.map(field => field.label));
        case "product": {
            const fields = value.fields.map(field => ({span:field.labelSpan}));
            const nested = extend(locals,fields);
            return scope(fields.length,node("product",value.fields.map(field => expression(field.value,nested)),
                value.fields.map(field => field.label)));
        }
        case "match":
            return node("match",[lower(value.subject),...value.cases.map(branch => {
                const names = [branch.pattern.payload].filter(Boolean);
                return node("case",[scope(names.length,expression(branch.body,extend(locals,names)))],[branch.pattern.tag]);
            })]);
        case "forall": case "exists":
            return node(value.kind,[iterations(value.bindings,nested => expression(value.body,nested),locals)]);
        case "collect":
            return node("collect",[iterations(value.bindings,nested => {
                const result = value.yield;
                const outputs = result.kind === "map" ? [expression(result.key,nested),expression(result.value,nested)]
                    : [expression(result.value,nested)];
                const yielding = node("yield-"+result.kind,outputs);
                return value.where ? node("where",[expression(value.where,nested),yielding]) : yielding;
            },locals)]);
        default: throw new TypeError("Unknown linked term");
        }
    }

    const target = declarationSlot(symbol);
    for (let cursor=0; cursor<pending.length; cursor++) {
        const row = declarations.get(pending[cursor]);
        const parts = [];
        let locals = [];
        for (const {name,domain} of row.parameters) {
            parts.push(scope(locals.length,expression(domain,locals)));
            locals = extend(locals,[name]);
        }
        if (row.result) parts.push(scope(locals.length,expression(row.result.domain,locals)));
        parts.push(scope(locals.length,expression(row.body,locals)));
        definitions.push({arity:locals.length,root:node("declaration",parts,[row.result?.kind ?? "inferred"])});
    }

    return {target,kind,args,point,definitions,terms};
}
