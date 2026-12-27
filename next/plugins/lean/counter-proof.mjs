import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pinnedToolchain, runLean } from "./toolchain.mjs";

const comparisons = new Map([["=","="],["!=","≠"],["<","<"],["<=","≤"],[">",">"],[">=","≥"]]);
const connectives = new Map([["and","∧"],["or","∨"]]);
const arithmetic = new Set(["+","-"]);

function integer([kind,a,b,c],variables) {
    if (kind === "argument" && variables[a]) return variables[a];
    if (kind === "literal" && a[0] === "int" && /^\d{1,1234}$/u.test(a[1])) return `(${BigInt(a[1])} : Int)`;
    if (kind === "unary" && a === "-") return `(-(${integer(b,variables)}))`;
    if (kind === "binary" && arithmetic.has(a)) return `(${integer(b,variables)} ${a} ${integer(c,variables)})`;
    if (kind === "if") {
        return `(if ${proposition(a,variables)} then ${integer(b,variables)} else ${integer(c,variables)})`;
    }
    throw new TypeError("Expected a supported total integer proof expression");
}

function proposition([kind,a,b,c],variables) {
    if (kind === "binary" && comparisons.has(a)) {
        return `(${integer(b,variables)} ${comparisons.get(a)} ${integer(c,variables)})`;
    }
    if (kind === "binary" && connectives.has(a)) {
        return `(${proposition(b,variables)} ${connectives.get(a)} ${proposition(c,variables)})`;
    }
    throw new TypeError("Expected a supported total integer proof predicate");
}

export async function proveCounterInvariant({toolchainRoot,initial,advance,invariant}) {
    let source;
    try {
        source = `import Lean.Elab.Tactic.Omega
set_option autoImplicit false
set_option maxHeartbeats 200000
def initial : Int := ${integer(initial,[])}
def advance (state : Int) : Int := ${integer(advance,["state"])}
def invariant (state : Int) : Prop := ${proposition(invariant,["state"])}
theorem initialSafe : invariant initial := by
  unfold invariant initial
  omega
theorem advanceSafe (state : Int) (prior : invariant state) : invariant (advance state) := by
  unfold invariant advance at *
  first | omega | split <;> omega
#print axioms initialSafe
#print axioms advanceSafe
`;
    } catch (error) {
        if (error instanceof TypeError) return {kind:"open",reason:"unsupported-proof-fragment"};
        throw error;
    }
    const proof = createHash("sha256").update(source).digest("hex");
    const configured = await pinnedToolchain(toolchainRoot);
    if (!configured) return {kind:"open",reason:"tool-unavailable"};
    const scratch = await mkdtemp(join(tmpdir(),"unvibe-counter-proof-"));
    try {
        const path = join(scratch,"Counter.lean");
        await writeFile(path,source);
        try {
            const {stdout} = await runLean(configured,[path],scratch);
            const audit = stdout.trim().split("\n");
            if (audit.length !== 2 || !audit[0].startsWith("'initialSafe'") || !audit[1].startsWith("'advanceSafe'")
                || audit.some(line => /sorryAx|warning|error/u.test(line))) {
                return {kind:"open",reason:"unverified-proof-audit"};
            }
            return {kind:"checked-proof",proof,scope:"inductive-invariant",audit};
        } catch (error) {
            if (error.killed) return {kind:"open",reason:"timeout"};
            return {kind:"open",reason:error.code === 1 ? "proof-not-established" : "tool-failure"};
        }
    } finally {
        await rm(scratch,{force:true,recursive:true});
    }
}

function location({file,start,end}) {
    return JSON.stringify([file,start.offset,end.offset]);
}

function universeSource(snapshot,symbol) {
    const {specification} = snapshot;
    const declarations = specification.files.flatMap(({ast}) => ast.modules.flatMap(module => module.declarations));
    const references = new Map(specification.references.map(({span,targetId}) => [location(span),targetId]));
    const lexical = new Map(specification.lexicalReferences.map(({span,bindingId}) => [location(span),bindingId]));
    const binders = new Map(specification.symbols.filter(({kind}) => kind === "binding").map(({id,span}) => [location(span),id]));
    const witness = declarations.find(({id}) => id === symbol);
    const call = witness?.body;
    if (call?.kind !== "call" || call.arguments.length !== 2) throw new TypeError("Expected the dependent witness call");
    const definition = declarations.find(({id}) => id === references.get(location(call.callee.span)));
    const [type,point] = definition?.parameters ?? [];
    const core = (node,name) => node?.kind === "identifier" && node.name === name
        && !references.has(location(node.span)) && !lexical.has(location(node.span));
    if (definition?.parameters.length !== 2 || !core(type?.domain,"U₀") || !point) {
        throw new TypeError("Expected a dependent binder at universe zero");
    }
    const typeId = binders.get(location(type.name.span));
    const pointId = binders.get(location(point.name.span));
    const eliminates = node => node?.kind === "call" && core(node.callee,"El") && node.arguments.length === 1
        && lexical.get(location(node.arguments[0].span)) === typeId;
    if (!typeId || !pointId || !eliminates(point.domain) || definition.result?.kind !== "point"
        || !eliminates(definition.result.domain) || lexical.get(location(definition.body.span)) !== pointId) {
        throw new TypeError("The dependent point and result must share the linked quote binder");
    }

    const [quote,value] = call.arguments;
    if (quote.kind !== "call" || !core(quote.callee,"Quote") || quote.arguments.length !== 1
        || value.kind !== "integer" || !/^\d{1,1234}$/u.test(value.digits)) {
        throw new TypeError("Expected a closed quote and exact integer");
    }
    const code = quote.arguments[0];
    const typeTerm = core(code,"Int") ? "Int" : core(code,"U₀") ? "Type" : undefined;
    if (!typeTerm) throw new TypeError("The experiment admits only an Int code or an incompatible universe code");
    const integerValue = BigInt(value.digits).toString();
    return {
        higher:typeTerm === "Type",
        text:`set_option autoImplicit false
def dependent (T : Type) (point : T) : T := point
example : dependent ${typeTerm} (${integerValue} : Int) = ${integerValue} := rfl
#eval dependent ${typeTerm} (${integerValue} : Int)
`,
    };
}

export async function checkDependentQuote({toolchainRoot,snapshot,symbol}) {
    let source;
    try { source = universeSource(snapshot,symbol); }
    catch (error) {
        if (error instanceof TypeError) return {kind:"invalid",reason:"invalid-binder"};
        throw error;
    }
    const configured = await pinnedToolchain(toolchainRoot);
    if (!configured) return {kind:"open",reason:"tool-unavailable"};
    const scratch = await mkdtemp(join(tmpdir(),"unvibe-universe-"));
    try {
        const path = join(scratch,"DependentQuote.lean");
        await writeFile(path,source.text);
        try {
            const {stdout} = await runLean(configured,[path],scratch);
            return {kind:"formed",value:stdout.trim(),
                correspondence:createHash("sha256").update(source.text).digest("hex")};
        } catch (error) {
            if (source.higher && /application type mismatch|type mismatch|universe/u.test(error.stdout ?? "")) {
                return {kind:"invalid",reason:"invalid-universe-level"};
            }
            return {kind:"open",reason:error.killed ? "timeout" : "tool-failure"};
        }
    } finally {
        await rm(scratch,{force:true,recursive:true});
    }
}
