import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export const fragment = "integer-transition-induction-v1";
export const imports = Object.freeze(["Lean.Elab.Tactic.Omega"]);
export const digest = value=>createHash("sha256").update(value).digest("hex");
export class UnsupportedProof extends Error {}

const start = ({file,start})=>JSON.stringify([file,start.offset]);
const position = span=>JSON.stringify([start(span),span.end.offset]);
function ungroup(expression) {
  while (expression.kind === "group") expression = expression.expression;
  return expression;
}
const arithmetic = new Set(["+","-"]);
const relations = new Map([["=","="],["!=","≠"],["<","<"],["<=","≤"],[">",">"],[">=","≥"]]);
const logic = new Map([["and","∧"],["or","∨"],["implies","→"],["iff","↔"]]);

export async function generateStatement({model,claim,scope}) {
  const fail = reason=>{ throw new UnsupportedProof(reason); };
  if (scope.kind !== "unbounded" || scope.carrier || scope.bounds || scope.maxSteps !== undefined || claim.kind !== "behavior" ||
      claim.system.kind !== "symbolic" || claim.property.kind !== "invariant" || claim.system.terminal || claim.fairness?.length || claim.stuttering) {
    fail("Induction requires an unbounded symbolic invariant without temporal or carrier settings");
  }
  const {system,property} = claim;
  const declarations = new Map(model.declarations.map(row=>[row.id,row]));
  const references = new Map(model.references.map(row=>[position(row.span),row.targetId]));
  const lexical = new Map(model.lexicalReferences.map(row=>[start(row.span),row.bindingId]));
  const binders = new Map(model.bindings.map(row=>[JSON.stringify([start(row.span),row.name]),row.id]));
  const linked = node=>references.get(position(node.span));
  const underlying = declarations.get(system.state);
  const domain = underlying && ungroup(underlying.body);
  if (!domain || underlying.result || underlying.parameters.length || domain.kind !== "identifier" ||
      domain.name !== "Int" || linked(domain) || lexical.has(start(domain.span))) fail("Induction requires a direct mathematical Int state alias");
  let remaining = Math.min(256,scope.workLimit ?? 256);
  function checked(node) {
    if (--remaining < 0) fail("The induction translation exceeded the syntax work limit");
    return ungroup(node);
  }
  function term(expression,locals) {
    const node = checked(expression);
    if (node.kind === "integer" && /^[0-9]{1,60}$/u.test(node.digits)) return BigInt(node.digits).toString();
    if (node.kind === "identifier" && locals.has(lexical.get(start(node.span)))) return locals.get(lexical.get(start(node.span)));
    if (node.kind === "unary" && node.operator === "-") return `(-(${term(node.operand,locals)}))`;
    if (node.kind === "binary" && arithmetic.has(node.operator)) return `(${term(node.left,locals)} ${node.operator} ${term(node.right,locals)})`;
    return fail("Induction supports only local integer variables, literals, addition and subtraction");
  }
  function truth(expression,locals) {
    const node = checked(expression);
    if (node.kind === "boolean") return node.value ? "True" : "False";
    if (node.kind === "unary" && node.operator === "not") return `(¬ ${truth(node.operand,locals)})`;
    if (node.kind === "binary" && relations.has(node.operator)) {
      return `((${term(node.left,locals)} : Int) ${relations.get(node.operator)} ${term(node.right,locals)})`;
    }
    if (node.kind === "binary" && logic.has(node.operator)) {
      return `(${truth(node.left,locals)} ${logic.get(node.operator)} ${truth(node.right,locals)})`;
    }
    return fail("Induction supports only total integer comparisons and truth connectives");
  }
  function predicate(id,args) {
    const row = declarations.get(id);
    if (!row || row.result || row.parameters.length !== args.length) fail("Expected an unannotated linked predicate with the required arity");
    const locals = new Map();
    for (const [index,{name,domain}] of row.parameters.entries()) {
      if (linked(ungroup(domain)) !== system.state) fail("Every predicate parameter must use the linked state alias");
      const id = binders.get(JSON.stringify([start(name.span),name.name]));
      if (id === undefined) fail("Missing linked predicate parameter");
      locals.set(id,args[index]);
    }
    return truth(row.body,locals);
  }
  const reference = await readFile(new URL("reference.lean",import.meta.url),"utf8");
  const source = `import ${imports.join("\nimport ")}
set_option autoImplicit false
set_option maxHeartbeats 200000
`+reference+`
def Initial (state : Int) : Prop := ${predicate(system.initial,["state"])}
def Next (state after : Int) : Prop := ${predicate(system.next,["state","after"])}
def Invariant (state : Int) : Prop := ${predicate(property.predicate,["state"])}

theorem checkedCorrespondence (state : Int) :
    UnvibeReference.member (fun value => UnvibeReference.truth (decide (${predicate(property.predicate,["value"])})))
      (some state) = .yes ↔ Invariant state := by
  simp [UnvibeReference.member, UnvibeReference.truth, Invariant]

theorem checkedInvariant : ∀ state, UnvibeReference.Reachable Initial Next state → Invariant state := by
  apply UnvibeReference.safety Initial Invariant Next
  · intro s initialized
    unfold Initial Invariant at *
    %%BASE%%
  · intro s t preserved advanced
    unfold Invariant Next at *
    %%PRESERVATION%%
`;
  return Object.freeze({source,model:model.digest,semanticRevision:model.semanticRevision,statement:digest(source),
    scope:"unbounded",fragment,claim:{state:system.state,initial:system.initial,next:system.next,invariant:property.predicate}});
}
