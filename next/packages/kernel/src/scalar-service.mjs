import { createHash } from "node:crypto";

export const scalarTranslation = "unvibe-linked-scalar-v1";
export const scalarUnit = Symbol("Unvibe scalar unit");

const primitive = new Map([
    ["Int","int"], ["Bool","bool"], ["String","string"], ["Unit","unit"], ["Null","null"],
]);
const binaryOperators = new Set([
    "+","-","*","++","=","!=","<","<=",">",">=","belongs to","not belongs to","and","or","implies","iff",
]);

class UnsupportedScalar extends Error {}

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

function lowering(snapshot) {
    const {specification} = snapshot;
    const declarations = new Map(specification.files.flatMap(({ast}) =>
        ast.modules.flatMap(({declarations}) => declarations.map(row => [row.id,row]))));
    const references = new Map(specification.references.map(({span,targetId}) => [at(span),targetId]));
    let remaining = 2048;

    function declaration(id, ancestors) {
        const row = declarations.get(id);
        if (!row || row.parameters.length || row.result || ancestors.has(id)) {
            throw new UnsupportedScalar("The first Lean route supports unannotated, acyclic, nullary declarations");
        }
        return expression(row.body,new Set([...ancestors,id]));
    }

    function expression(node, ancestors) {
        if (--remaining < 0) throw new UnsupportedScalar("Scalar lowering exceeded its work limit");
        const lower = value => expression(value,ancestors);
        switch (node.kind) {
        case "integer": case "boolean": case "string": case "unit": case "null":
            return ["literal",literal(node)];
        case "group":
            return lower(node.expression);
        case "identifier": case "projection": {
            const position = at(node.span);
            const target = references.get(position);
            if (target) return declaration(target,ancestors);
            if (node.kind === "identifier" && primitive.has(node.name)) return ["primitive",primitive.get(node.name)];
            if (node.kind === "identifier" && node.name === "Never") return ["empty"];
            break;
        }
        case "unary":
            return ["unary",node.operator,lower(node.operand)];
        case "binary":
            if (binaryOperators.has(node.operator)) return ["binary",node.operator,lower(node.left),lower(node.right)];
            break;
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

    return id => declaration(id,new Set());
}

function candidate(snapshot, query) {
    const expression = lowering(snapshot)(query.symbol.symbol);
    if (query.kind === "member") {
        const point = atom(query.point);
        return {judgment:"truth",expression:["binary","belongs to",["literal",point],expression]};
    }
    return {judgment:query.kind,expression};
}

function keyOf(model, identity, query, prepared) {
    return createHash("sha256").update(JSON.stringify([
        model.snapshot,model.semanticsVersion,identity,scalarTranslation,query.symbol.symbol,prepared,
    ])).digest("hex");
}

/** Execute linked scalar requests through the configured semantic capability. */
export function createScalarService(worker) {
    return {
        async evaluate(snapshot,query,options) {
            const model = snapshot.view.model;
            if (query.symbol?.snapshot !== model.snapshot || !snapshot.view.declarations.some(({id}) => id === query.symbol.symbol)
                || !["point","truth","member"].includes(query.kind)) {
                return {model,result:{kind:"invalid",diagnostic:"invalid-judgment"}};
            }
            if (options?.signal?.aborted) return {model,result:{kind:"unknown",diagnostic:"cancelled"}};
            let prepared;
            try { prepared = candidate(snapshot,query); }
            catch (error) {
                if (error instanceof UnsupportedScalar) {
                    return {model,result:{kind:"unknown",diagnostic:"unsupported-fragment"}};
                }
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
