import { createHash } from "node:crypto";
import { pointKey, recordPoint, compileDeclaration, decodePoint, encodePoint, setPoint,
  type EvaluationScope, type ResolvedModel } from "@archeonis/unvibe-language";
import type { ConstructionCase, ModelCheckHost, ModelCheckQuery, ModelCheckRequest, ModelCheckResult,
  ModelTrace, ModelWitness, VerificationPlugin } from "@archeonis/unvibe-plugin-api";
import { projectSimulation, contracted, fields, items, InvalidEvidence, ModelUnavailable } from "../model/simulation-projection.ts";
import { graph as projectGraph, ModelGraphBudgetError } from "../model/lts.ts";
import { loadConcreteModel } from "./concrete-model.ts";
import { resolveBehavior } from "./concrete-behavior.ts";
import { observationHost } from "./observation-host.ts";
import { encodeBehaviorGraph, portableModelTrace, projectModelTrace } from "./model-trace.ts";

type Assignment = Extract<ModelWitness,{kind:"assignment"}>;

function freezeSnapshot<T extends object>(snapshot: T): Readonly<T> {
  const pending: object[] = [snapshot];
  while (pending.length) {
    const current = pending.pop()!;
    if (Object.isFrozen(current)) continue;
    Object.freeze(current);
    for (const value of Object.values(current)) if (value && typeof value === "object") pending.push(value);
  }
  return snapshot;
}

export function modelCheckText(text: string, engineName: string | undefined) {
  if (!engineName) return text;
  const literal = engineName.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return text.replace(new RegExp(`\\b${literal}\\b`, "giu"), (_match, offset) =>
    offset === 0 ? "The model checker" : "the model checker");
}

/** Run a trusted model-checking plugin against a formed and linked Unvibe snapshot. */
export async function runModelCheck(
  source: ResolvedModel | Readonly<{ projectRoot: string; entry: string }>,
  query: ModelCheckQuery,
  plugin: VerificationPlugin,
  { capability = "model-check", signal, traceEvidence = false, portableReplay, assignmentReplay, checkedProofAuthority = false }: {
    capability?: string; signal?: AbortSignal; traceEvidence?: boolean; portableReplay?: ModelTrace; assignmentReplay?: Assignment; checkedProofAuthority?: boolean;
  } = {},
) {
  const model = "specification" in source ? source : (await loadConcreteModel(source.projectRoot, source.entry)).model;
  const { specification } = model;
  const declarations = specification.files.flatMap(({ ast }) => ast.modules.flatMap(({ declarations }) => declarations));
  const declarationIds = new Set(declarations.map(({ id }) => id));
  const bindings = specification.symbols.filter(({ kind }) => kind === "binding").map(({ id, name, span }) => ({ id, name, span }));
  const bindingIds = new Set(bindings.map(({ id }) => id));
  const request: ModelCheckRequest = freezeSnapshot({
    ...structuredClone(query),
    model: {
      digest: model.digest,
      semanticRevision: model.semanticRevision,
      declarations,
      bindings,
      references: specification.references.map(({ span, targetId }) => ({ span, targetId })),
      lexicalReferences: specification.lexicalReferences,
    },
  });
  const selected = request.claim;
  function summary(result: ModelCheckResult): ModelCheckResult {
    const text = (value: string) => modelCheckText(value, plugin.engine?.name);
    const {status,diagnostic} = result;
    const base = diagnostic === undefined ? {} : {diagnostic:text(diagnostic)};
    if (status === "verified") return {...base,status,
      ...(result.witness === undefined ? {} : {witness:result.witness}),
      ...(result.evidence === undefined ? {} : {evidence:text(result.evidence)}),
      ...(result.checkedProof === undefined ? {} : {checkedProof:result.checkedProof}),
    };
    if (status === "refuted") {
      const {counterexample} = result;
      return {...base,status,counterexample:counterexample.kind === "absence" && counterexample.evidence !== undefined
        ? {...counterexample,evidence:text(counterexample.evidence)} : counterexample};
    }
    if (status === "execution-fault") return {status,reason:"The model check could not complete"};
    return {...base,status,reason:text(result.reason),...(result.proofDraft ? {proofDraft:result.proofDraft} : {})};
  }
  const report = (result: ModelCheckResult, trace?: ModelTrace, assignment?: Assignment) => ({
    model:model.digest,query:{claim:selected,scope:request.scope},result:summary(result),
    ...(trace ? {trace} : {}),...(assignment ? {assignment} : {}),
    ...(result.solver && plugin.engine ? {solverEvidence:{
      conclusion:result.solver.conclusion,translationRevision:result.solver.translationRevision,
      backendFingerprint:createHash("sha256").update(JSON.stringify([plugin.engine.name,plugin.engine.version])).digest("hex"),
      backendVersion:plugin.engine.version,replayable:false,
    }} : {}),
  });
  const invalid = (reason: string) => report({ status: "invalid", reason });
  if (typeof plugin.engine?.name !== "string" || !plugin.engine.name.trim() ||
      typeof plugin.engine.version !== "string" || !plugin.engine.version.trim()) {
    return invalid("Model check requires a named and versioned engine");
  }
  if (!["finite","depth","unbounded"].includes(request.scope.kind)) return invalid("Unknown model scope");
  if (request.scope.workLimit !== undefined && (!Number.isSafeInteger(request.scope.workLimit) || request.scope.workLimit < 1)) {
    return invalid("Expected a positive model work limit");
  }
  if (request.scope.kind === "depth" && (!Number.isSafeInteger(request.scope.maxSteps) || request.scope.maxSteps < 0)) {
    return invalid("Expected a nonnegative model trace depth");
  }
  if ([request.witness,request.replay,portableReplay,assignmentReplay].filter(value => value !== undefined).length > 1) {
    return invalid("Specify either an authored witness or saved model evidence");
  }
  const bounded = new Set<string>();
  const decimal = /^(0|-?[1-9][0-9]*)$/u;
  for (const { binding, minimum, maximum } of request.scope.bounds ?? []) {
    if (!bindingIds.has(binding) || bounded.has(binding) || typeof minimum !== "string" || typeof maximum !== "string" ||
        !decimal.test(minimum) || !decimal.test(maximum) || BigInt(minimum) > BigInt(maximum)) {
      return invalid("Expected unique model bindings with ordered, exact integer bounds");
    }
    bounded.add(binding);
  }
  const induction = request.scope.kind === "unbounded" && selected.kind === "behavior" && selected.system.kind === "symbolic" &&
    selected.property.kind === "invariant" && selected.system.terminal === undefined && !selected.fairness?.length && selected.stuttering === undefined;
  if (request.scope.kind === "unbounded" &&
      (["carrier","bounds","maxSteps"].some(key=>Object.hasOwn(request.scope,key)) ||
        selected.kind === "behavior" && !induction || selected.kind === "simulation" ||
        selected.kind === "constructive" && selected.cases)) {
    return invalid("An unbounded check cannot select a finite carrier, bounds, cases, graph, or depth limit");
  }
  if (selected.kind === "constructive" && (request.scope.kind === "depth" || bounded.size)) {
    return invalid("Constructivity requires a scalar scope without per-binding bounds");
  }
  if (selected.kind === "inclusion" && (request.scope.kind === "depth" || bounded.size)) {
    return invalid("Inclusion requires a scalar scope without per-binding bounds");
  }
  const required: string[] = [];
  if (selected.kind !== "behavior") required.push(selected.declaration);
  else {
    const { system, property } = selected;
    if (system.kind !== "symbolic") required.push(system.declaration);
    else {
      required.push(system.state, system.initial, system.next);
      if (system.terminal !== undefined) required.push(system.terminal);
    }
    if (property.kind === "invariant") required.push(property.predicate);
    if (property.kind === "reachability") required.push(property.target);
    if (property.kind === "precedence" || property.kind === "never-after" || property.kind === "at-most-once") {
      required.push(property.first,property.key);
      if ("second" in property) required.push(property.second);
    }
    if (property.kind === "leads-to") required.push(property.trigger, property.response);
    required.push(...(selected.fairness ?? []).map(({ action }) => action));
  }
  if (required.some((id) => !declarationIds.has(id))) return invalid("A selected model declaration is not linked");

  const decode = (value: string) => decodePoint(value, { models: [model] });
  let scope: EvaluationScope | undefined;
  try {
    const { carrier } = request.scope;
    if (carrier) {
      if (!carrier.provenance.trim()) return invalid("An evaluation carrier requires provenance");
      scope = { carrier: setPoint(carrier.values.map(decode)), provenance: carrier.provenance, completeness: "complete" };
    }
    if (selected.kind === "truth" || selected.kind === "inhabitation") selected.arguments?.forEach(decode);
    if (request.witness !== undefined) decode(request.witness);
    if (selected.kind === "constructive" && selected.cases) {
      if (!selected.cases.provenance.trim()) return invalid("An argument carrier requires provenance");
      selected.cases.values.forEach(decode);
    }
  } catch {
    return invalid("Invalid encoded value in the selected model scope, arguments or witness");
  }

  const compiled = new Map<string,ReturnType<typeof compileDeclaration>>();
  function form(id:string) {
    const previous = compiled.get(id);
    if (previous) return previous;
    const declaration = compileDeclaration(specification,id,undefined,scope);
    compiled.set(id,declaration);
    return declaration;
  }

  if (selected.kind !== "behavior" && (selected.kind === "inclusion" || request.scope.kind === "unbounded")) {
    const formed = form(selected.declaration);
    if (formed.kind !== "formed") return invalid(formed.reason);
    if (selected.kind === "inclusion" && (formed.annotationKind !== "inclusion" || formed.parameters.length)) {
      return invalid("Inclusion requires a parameterless inclusion contract");
    }
    if (selected.kind === "truth" && (formed.parameters.length || !formed.truthDomain || selected.arguments?.length)) {
      return invalid("Unbounded truth requires a closed truth declaration");
    }
    if (selected.kind === "inhabitation" && (formed.parameters.length || formed.annotationKind || selected.arguments?.length)) {
      return invalid("Unbounded inhabitation requires a parameterless domain");
    }
    if (selected.kind === "constructive" && formed.annotationKind !== "point") {
      return invalid("Unbounded constructivity requires a point contract");
    }
  }

  const graphCache = new Map<string,ReturnType<ModelCheckHost["readBehavior"]>>();
  const projectBehavior: ModelCheckHost["readBehavior"] = (id, side) => {
    const formed = compileDeclaration(specification, id, undefined, scope);
    if (formed.kind !== "formed") return { status: "inconclusive", reason: formed.reason };
    try {
      const graph = side === "simulation-concrete"
        ? projectGraph(fields(contracted(formed)).concrete) : resolveBehavior(model, formed, scope);
      if ("reason" in graph) return { status: "inconclusive", reason: graph.reason };
      return { status: "available", value: freezeSnapshot(encodeBehaviorGraph(graph)) };
    } catch (error) {
      return { status: error instanceof ModelGraphBudgetError ? "inconclusive" : "invalid",
        reason: error instanceof Error ? error.message : String(error) };
    }
  };
  const host: ModelCheckHost = Object.freeze<ModelCheckHost>({
    ...observationHost(model),
    readBehavior(id, side) {
      const key = JSON.stringify([id,side]);
      const graph = graphCache.get(key) ?? projectBehavior(id,side);
      graphCache.set(key,graph);
      return graph;
    },
    readConstruction(id, cases) {
      const formed = compileDeclaration(specification,id,undefined,scope);
      const target = declarations.find(({id:declaration})=>declaration === id);
      if (formed.kind !== "formed") return {status:"inconclusive",reason:formed.reason};
      if (!target || formed.annotationKind !== "point") return {status:"invalid",reason:"Expected a point contract"};
      if (cases.length > (request.scope.workLimit ?? 1024) || cases.length > 1024) {
        return {status:"inconclusive",reason:"Argument carrier exceeds the construction projection limit"};
      }
      const names = target.parameters.map(({name})=>name.name);
      const results: ConstructionCase[] = [];
      for (const wire of cases) {
        let args;
        try {
          const values = fields(decode(wire));
          if (Object.keys(values).length !== names.length || names.some(name=>!Object.hasOwn(values,name))) {
            return {status:"invalid",reason:"Argument carrier records must name every parameter exactly once"};
          }
          args = names.map(name=>values[name]);
        } catch { return {status:"invalid",reason:"Argument carrier values must be records"}; }
        const admission = formed.admits(args);
        if (admission.kind !== "admission") return {status:"inconclusive",reason:admission.reason};
        if (!admission.admitted) continue;
        const outcome = formed.verifyAnnotation(args);
        const encoded = args.map(encodePoint);
        if (outcome.kind === "evaluation-error" || outcome.kind === "undefined") results.push({args:encoded,failure:"undefined-result"});
        else if (outcome.kind !== "contract") return {status:"inconclusive",reason:outcome.reason};
        else if (outcome.observation === undefined) results.push({args:encoded,failure:"undefined-result"});
        else results.push({args:encoded,...(outcome.satisfied ? {} : {failure:"inadmissible-result" as const,outcome:encodePoint(outcome.observation)})});
      }
      return {status:"available",value:freezeSnapshot(results)};
    },
    readSimulation(id, witness) {
      const formed = compileDeclaration(specification, id, undefined, scope);
      if (formed.kind !== "formed") return { status:"inconclusive",reason:formed.reason };
      let work = 0;
      const charge = () => {
        if (++work > (request.scope.workLimit ?? 500_000)) throw new ModelUnavailable("Simulation projection exceeded its work limit");
      };
      try {
        const {concrete,abstract,pairs,coverage} = projectSimulation(model,formed,scope,charge);
        const indices = new Map(pairs.map(({concrete:c,abstract:a},index) =>
          [pointKey(recordPoint({first:concrete.nodes[c],second:abstract.nodes[a]})),index]));
        const proposed = witness === undefined ? undefined : items(decode(witness)).map(value => {
          const index = indices.get(pointKey(value));
          if (index === undefined) throw new TypeError("Simulation pair is outside the declared gluing or reachable states");
          return index;
        });
        return { status:"available",value:freezeSnapshot({
          concrete:concrete.nodes.map(encodePoint),abstract:abstract.nodes.map(encodePoint),pairs,coverage,proposed,
        }) };
      } catch (error) {
        return { status:error instanceof ModelUnavailable || error instanceof ModelGraphBudgetError ? "inconclusive" : "invalid",
          reason:error instanceof Error ? error.message : String(error) };
      }
    },
    evaluateTruth(id, args) {
      const formed = form(id);
      if (formed.kind !== "formed") return { status: "inconclusive", reason: formed.reason };
      const result = formed.truth(args.map(decode));
      return result.kind === "truth" ? { status: "available", value: result.value }
        : { status: "inconclusive", reason: result.reason };
    },
    evaluateMembership(id,args,value) {
      const formed = form(id);
      if (formed.kind !== "formed") return {status:"inconclusive",reason:formed.reason};
      const result = formed.member(args.map(decode),decode(value));
      return result.kind === "membership" ? {status:"available",value:result.member}
        : {status:"inconclusive",reason:result.reason};
    },
    evaluatePoint(id,args) {
      const formed = compileDeclaration(specification,id,undefined,scope);
      if (formed.kind !== "formed") return {status:"inconclusive",reason:formed.reason};
      const result = formed.verifyAnnotation(args.map(decode));
      if (result.kind !== "contract") return {status:"inconclusive",reason:result.reason};
      if (!result.satisfied || result.observation === undefined) return {status:"invalid",reason:"The point contract did not produce an admitted value"};
      return {status:"available",value:encodePoint(result.observation)};
    },
  });

  function traceGraph() {
    if (selected.kind !== "behavior" || selected.system.kind === "symbolic") {
      throw new InvalidEvidence("The selected check does not supply a graph for this model path");
    }
    const graph = host.readBehavior(selected.system.declaration,
      selected.system.kind === "simulation-concrete" ? selected.system.kind : undefined);
    if (graph.status === "inconclusive") throw new ModelUnavailable(graph.reason);
    if (graph.status === "invalid") throw new InvalidEvidence(graph.reason);
    if (graph.status !== "available") throw new InvalidEvidence("Missing model path graph");
    return graph.value;
  }

  function validateWitness(evidence: ModelWitness) {
    if (evidence.kind === "closed" || evidence.kind === "reachable") {
      const natural = (id: number) => Number.isSafeInteger(id) && id >= 0;
      if (!Array.isArray(evidence.states) || (evidence.kind === "closed" ? !evidence.states.every(natural)
        : !evidence.states.every(({state,depth,parent}) => natural(state) && natural(depth) &&
          (parent === undefined || natural(parent))))) throw new TypeError("Invalid reachable-state evidence");
      return;
    }
    if (evidence.kind === "assignment") {
      Object.values(evidence.values).forEach(decode);
      return;
    }
    if (evidence.kind === "relation") {
      decode(evidence.pairs);
      return;
    }
    if (evidence.kind !== "trace" || !Array.isArray(evidence.states) || !evidence.states.length ||
        (evidence.loopStart !== undefined && (!Number.isSafeInteger(evidence.loopStart) ||
          evidence.loopStart < 0 || evidence.loopStart >= evidence.states.length)) ||
        (evidence.transitions !== undefined && (!Array.isArray(evidence.transitions) ||
          evidence.transitions.length !== evidence.states.length - Number(evidence.loopStart === undefined) ||
          Array.from(evidence.transitions).some((id) => id !== null && (!Number.isSafeInteger(id) || id < 0))))) {
      throw new InvalidEvidence("Invalid model trace evidence");
    }
    Array.from(evidence.states).forEach(decode);
  }

  function verifyAssignment(assignment: Assignment) {
    if (selected.kind !== "truth" && selected.kind !== "inhabitation" && selected.kind !== "inclusion") return undefined;
    if (request.scope.kind === "depth") throw new InvalidEvidence("A scalar assignment cannot use a transition depth");
    if (selected.kind === "inclusion") {
      const wire = assignment.values[selected.declaration];
      if (wire === undefined || Object.keys(assignment.values).length !== 1) {
        throw new InvalidEvidence("Expected one inclusion counterexample");
      }
      const value = decode(wire);
      const formed = form(selected.declaration);
      if (formed.kind !== "formed") throw new ModelUnavailable(formed.reason);
      const checked = formed.checkInclusionAssignment([],value);
      if (checked.kind !== "inclusion-assignment") throw new ModelUnavailable(checked.reason);
      if (!checked.refuted) throw new InvalidEvidence("The assignment does not refute inclusion");
      return false;
    }
    const args = selected.arguments?.map(decode) ?? [];
    const formed = compileDeclaration(specification,selected.declaration,undefined,scope);
    if (formed.kind !== "formed") throw new ModelUnavailable(formed.reason);
    if (selected.kind === "inhabitation") {
      if (bounded.size) throw new InvalidEvidence("Integer bounds do not apply to this inhabitation witness");
      const wire = assignment.values[selected.declaration];
      if (wire === undefined || Object.keys(assignment.values).length !== 1) throw new InvalidEvidence("Expected one inhabitation witness");
      const value = decode(wire);
      if (scope && !scope.carrier.items.some(candidate=>pointKey(candidate) === pointKey(value))) {
        throw new InvalidEvidence("The witness lies outside the selected carrier");
      }
      const check = formed.member(args,value);
      if (check.kind !== "membership") throw new ModelUnavailable(check.reason);
      if (!check.member) throw new InvalidEvidence("The witness does not belong to the selected domain");
      return true;
    }
    let body = declarations.find(({id})=>id === selected.declaration)!.body;
    while (body.kind === "group") body = body.expression;
    if (body.kind !== "forall" || body.bindings.some(({kind})=>kind !== "domain-binding")) {
      if (bounded.size) throw new InvalidEvidence("Integer bounds do not apply to this truth assignment");
      if (Object.keys(assignment.values).length) throw new InvalidEvidence("Unexpected variables in the model assignment");
      const truth = formed.truth(args);
      if (truth.kind !== "truth") throw new ModelUnavailable(truth.reason);
      if (truth.value) throw new InvalidEvidence("The model assignment does not refute the claim");
      return false;
    }
    const assigned = new Set<string>();
    const values = body.bindings.map((binding) => {
      if (binding.kind !== "domain-binding") throw new ModelUnavailable("Expected a typed universal domain");
      const {file,start} = binding.name.span;
      const binder = bindings.find(({span,name})=>span.file === file && span.start.offset === start.offset && name === binding.name.name);
      if (!binder || !Object.hasOwn(assignment.values,binder.id)) throw new InvalidEvidence("An assignment is missing a bound variable");
      const wire = assignment.values[binder.id];
      assigned.add(binder.id);
      const value = decode(wire);
      const bound = request.scope.bounds?.find(({binding})=>binding === binder?.id);
      if (bound && (typeof value !== "bigint" || value < BigInt(bound.minimum) || value > BigInt(bound.maximum))) {
        throw new InvalidEvidence("An assigned value lies outside its selected bounds");
      }
      return value;
    });
    if ([...bounded].some(id=>!assigned.has(id))) throw new InvalidEvidence("The assignment cannot recheck bounds on nested variables");
    if (Object.keys(assignment.values).length !== values.length) throw new InvalidEvidence("Unexpected variables in the model assignment");
    const check = formed.checkUniversalAssignment(values);
    if (check.kind !== "universal-assignment") throw new ModelUnavailable(check.reason);
    if (!check.admitted || !check.refuted) throw new InvalidEvidence("The model assignment does not refute the claim within its domain");
    return false;
  }

  function verifyConstruction(assignment: Assignment) {
    if (selected.kind !== "constructive") return undefined;
    if (request.scope.kind === "depth" || bounded.size) throw new InvalidEvidence("A construction assignment requires a scalar scope");
    const declaration = declarations.find(({id})=>id === selected.declaration)!;
    const formed = form(selected.declaration);
    if (formed.kind !== "formed") throw new ModelUnavailable(formed.reason);
    if (formed.annotationKind !== "point") throw new InvalidEvidence("An assignment requires a point contract");
    const names = declaration.parameters.map(({name})=>name.name);
    const keys = declaration.parameters.map(({name},index)=>{
      if (selected.cases) return String(index);
      const {file,start} = name.span;
      return bindings.find(binding=>binding.span.file === file && binding.span.start.offset === start.offset && binding.name === name.name)?.id;
    });
    const args = keys.map(key=>{
      if (key === undefined || !Object.hasOwn(assignment.values,key)) throw new InvalidEvidence("The construction omits an argument");
      return decode(assignment.values[key]);
    });
    if (Object.keys(assignment.values).some(key=>key !== "outcome" && !keys.includes(key))) {
      throw new InvalidEvidence("Unexpected variables in the construction assignment");
    }
    const admitted = formed.admits(args);
    if (admitted.kind !== "admission") throw new ModelUnavailable(admitted.reason);
    if (!admitted.admitted) throw new InvalidEvidence("The construction arguments are inadmissible");
    if (selected.cases) {
      const expected = encodePoint(recordPoint(Object.fromEntries(names.map((name,index)=>[name,args[index]]))));
      if (!selected.cases.values.includes(expected)) throw new InvalidEvidence("The construction does not use a selected argument tuple");
    } else if (scope) {
      const values = new Set(scope.carrier.items.map(pointKey));
      if (args.some(value=>!values.has(pointKey(value)))) throw new InvalidEvidence("The construction arguments are outside the selected carrier");
    }
    const outcome = formed.verifyAnnotation(args);
    const supplied = assignment.values.outcome;
    if (outcome.kind === "undefined" || request.scope.kind === "finite" && outcome.kind === "evaluation-error" || outcome.kind === "contract" && outcome.observation === undefined) {
      if (supplied !== undefined) throw new InvalidEvidence("The undefined construction cannot have a supplied result");
      return "undefined-result";
    }
    if (outcome.kind !== "contract") throw new ModelUnavailable(outcome.reason);
    if (outcome.satisfied || outcome.observation === undefined || supplied !== undefined && supplied !== encodePoint(outcome.observation)) {
      throw new InvalidEvidence("The assignment does not show a construction failure");
    }
    return "inadmissible-result";
  }

  const symbolic = selected.kind === "behavior" && selected.system.kind === "symbolic" ? selected : undefined;
  if (symbolic && symbolic.system.kind === "symbolic") {
    const {system,property} = symbolic;
    const temporal = property.kind === "leads-to";
    if (!scope && !induction || request.scope.bounds?.length || temporal && request.scope.kind !== "finite" ||
        !temporal && (symbolic.fairness?.length || symbolic.stuttering) ||
        !["invariant","reachability","deadlock-free","leads-to"].includes(property.kind)) {
      return report({status:"unsupported",reason:"The symbolic fragment requires an explicit state carrier and a supported scope for the selected property"});
    }
    const state = form(system.state);
    if (state.kind !== "formed") return report({status:"inconclusive",reason:state.reason});
    if (state.parameters.length || state.annotationKind) return invalid("A symbolic state domain must be a parameterless declaration");
    const predicates = [[system.initial,1],[system.next,2],[system.terminal,1],
      [property.kind === "reachability" ? property.target : property.kind === "invariant" ? property.predicate : undefined,1],
      ...(property.kind === "leads-to" ? [[property.trigger,1],[property.response,1]] as const : []),
      ...(symbolic.fairness ?? []).map(({action})=>[action,2] as const)] as const;
    for (const [id,arity] of predicates) {
      if (!id) continue;
      const predicate = form(id);
      if (predicate.kind !== "formed") return report({status:"inconclusive",reason:predicate.reason});
      if (!predicate.truthDomain || predicate.annotationKind || predicate.parameters.length !== arity) {
        return invalid("A symbolic model requires unannotated state predicates of the expected arity");
      }
      const declaration = declarations.find(node=>node.id === id)!;
      if (declaration.parameters.some(({domain})=>{
        while (domain.kind === "group") domain = domain.expression;
        return !request.model.references.some(({span,targetId})=>targetId === system.state &&
          span.file === domain.span.file && span.start.offset === domain.span.start.offset && span.end.offset === domain.span.end.offset);
      })) return invalid("Every symbolic predicate parameter must use the selected state domain");
    }
  }
  type SymbolicPath = Extract<ModelWitness,{kind:"trace"}>;
  function verifySymbolicPath(path: SymbolicPath | ModelTrace, portable: boolean): ModelTrace {
    if (!symbolic || symbolic.system.kind !== "symbolic") throw new InvalidEvidence("Expected a symbolic model path");
    const {system,property} = symbolic;
    const temporal = property.kind === "leads-to";
    const {states,transitions,loopStart} = path;
    if (!Array.isArray(states) || !states.length || !Array.isArray(transitions) || temporal !== (loopStart !== undefined) ||
        loopStart !== undefined && (!Number.isSafeInteger(loopStart) || loopStart < 0 || loopStart >= states.length) ||
        transitions.length !== states.length - Number(!temporal) ||
        request.scope.kind === "depth" && transitions.length > request.scope.maxSteps) {
      throw new InvalidEvidence("The symbolic path shape does not match the selected property or scope");
    }
    if (!scope) throw new InvalidEvidence("A symbolic path requires a finite carrier");
    const allowed = new Set(scope.carrier.items.map(encodePoint));
    let remaining = request.scope.workLimit ?? 500_000;
    function charge() {
      if (--remaining < 0) throw new ModelUnavailable("Symbolic path exceeded its work limit");
    }
    function observe(result: ReturnType<ModelCheckHost["evaluateTruth"]>) {
      if (result.status !== "available") throw new ModelUnavailable(result.reason);
      return result.value;
    }
    for (const state of states) {
      charge();
      if (!allowed.has(state) || !observe(host.evaluateMembership(system.state,[],state))) {
        throw new InvalidEvidence("A path state is outside the admitted carrier");
      }
    }
    if (!observe(host.evaluateTruth(system.initial,[states[0]]))) throw new InvalidEvidence("The path has an invalid initial state");
    function target(index:number) { return states[index+1] ?? states[loopStart!]; }
    const ids = Array.from(transitions,(id,index)=>{
      charge();
      const step = [states[index],target(index)];
      if (temporal && id === null && step[0] === step[1]) return null;
      const identity = createHash("sha256").update(JSON.stringify(["symbolic",...step])).digest("hex");
      if (id !== (portable ? identity : 0) || !observe(host.evaluateTruth(system.next,step))) {
        throw new InvalidEvidence("The path has a step outside the declared next-state relation");
      }
      return identity;
    });
    const last = states.at(-1)!;
    let confirms;
    if (property.kind === "reachability") confirms = observe(host.evaluateTruth(property.target,[last]));
    else if (property.kind === "invariant") confirms = !observe(host.evaluateTruth(property.predicate,[last]));
    else if (property.kind === "deadlock-free") {
      confirms = !(system.terminal && observe(host.evaluateTruth(system.terminal,[last]))) && ![...allowed].some(state=>{
        charge();
        return observe(host.evaluateMembership(system.state,[],state)) && observe(host.evaluateTruth(system.next,[last,state]));
      });
    } else if (property.kind === "leads-to" && loopStart !== undefined) {
      const cycle = states.slice(loopStart);
      const lastResponse = states.map(state=>{
        charge();
        return observe(host.evaluateTruth(property.response,[state]));
      }).lastIndexOf(true);
      confirms = lastResponse < loopStart && states.slice(lastResponse+1).some(state=>{
        charge();
        return observe(host.evaluateTruth(property.trigger,[state]));
      });
      const terminal = system.terminal;
      const selectedActions = (symbolic.fairness ?? []).map(({kind,action})=>(
        {kind,holds:(before:string,after:string)=>observe(host.evaluateTruth(action,[before,after]))}
      ));
      if ((symbolic.stuttering ?? "terminal") === "terminal") {
        selectedActions.push({kind:"weak",holds:(state:string)=>!terminal || !observe(host.evaluateTruth(terminal,[state]))});
      }
      for (const {kind,holds} of selectedActions) {
        const taken = cycle.some((state,index)=>ids[loopStart+index] !== null && holds(state,target(loopStart+index)));
        if (taken) continue;
        const enabled = (state:string)=>[...allowed].some(next=>{
          charge();
          return observe(host.evaluateMembership(system.state,[],next)) && observe(host.evaluateTruth(system.next,[state,next])) && holds(state,next);
        });
        if (kind === "weak" ? cycle.every(enabled) : cycle.some(enabled)) throw new InvalidEvidence("The symbolic path violates a fairness assumption");
      }
    } else throw new InvalidEvidence("The selected symbolic property cannot be checked by this path");
    if (!confirms) throw new InvalidEvidence("The path does not establish the reported result");
    return {kind:"trace",states,transitions:ids,...(loopStart === undefined ? {} : {loopStart})};
  }

  if (signal?.aborted) return report({ status: "inconclusive", reason: "Model check was cancelled" });
  try {
    if (assignmentReplay) {
      const diagnostic = verifyConstruction(assignmentReplay);
      if (diagnostic) return report({status:"refuted",diagnostic,counterexample:assignmentReplay},undefined,assignmentReplay);
      const inhabitation = verifyAssignment(assignmentReplay);
      if (inhabitation === undefined) return invalid("This claim does not support a saved variable assignment");
      return report(inhabitation ? {status:"verified",witness:assignmentReplay}
        : {status:"refuted",counterexample:assignmentReplay},undefined,assignmentReplay);
    }
    if (portableReplay && symbolic) {
      const trace = verifySymbolicPath(portableReplay,true);
      const witness = {...trace,transitions:trace.transitions.map(id=>id === null ? null : 0)} as const;
      return report(symbolic.property.kind === "reachability" ? {status:"verified",witness}
        : {status:"refuted",counterexample:witness},trace);
    }
    const replay = portableReplay && projectModelTrace(traceGraph(),portableReplay,query.scope.workLimit);
    const invocation = replay ? freezeSnapshot({...request,replay}) : request;
    const response = await plugin.run({ kind: "model-check", capability, request:invocation, host, signal });
    if (signal?.aborted) return report({ status: "inconclusive", reason: "Model check was cancelled" });
    if (response?.kind !== "model-check") throw new TypeError("Expected a model-check response from the plugin");
    const { result } = response;
    const proofReport = result?.checkedProof !== undefined || result?.proofDraft !== undefined || result?.diagnostic?.startsWith("proof-");
    if (proofReport && (!induction || !checkedProofAuthority)) {
      return invalid("This verifier is not authorized to report checked proof evidence");
    }
    if (induction && selected.kind === "behavior" && selected.system.kind === "symbolic" && selected.property.kind === "invariant" &&
        (result?.status === "verified" || result?.status === "refuted")) {
      const artifact = result.checkedProof;
      const id = /^[a-f0-9]{64}$/u;
      if (result.status !== "verified" || result.witness || result.solver || !artifact ||
          !checkedProofAuthority || artifact.version !== 1 || artifact.scope !== "unbounded" || artifact.model !== model.digest ||
          artifact.semanticRevision !== model.semanticRevision || artifact.claim?.state !== selected.system.state ||
          artifact.claim?.initial !== selected.system.initial || artifact.claim?.next !== selected.system.next ||
          artifact.claim?.invariant !== selected.property.predicate ||
          !id.test(artifact.statement) || !id.test(artifact.proof) || !id.test(artifact.toolchain?.binary) || !id.test(artifact.toolchain?.runtime)) {
        return invalid("Unbounded safety requires authorized, checked proof evidence");
      }
    }
    const reachability = selected.kind === "behavior" && selected.property.kind === "reachability" ? selected.property : undefined;
    if (reachability && result.status === "refuted" &&
        (request.scope.kind === "depth" || result.counterexample.kind !== "absence")) {
      return invalid("Reachability requires complete finite coverage to report absence");
    }
    if (reachability && result.status === "verified") {
      const {witness} = result;
      const depth = request.scope.kind === "depth" ? request.scope.maxSteps : Infinity;
      if (witness?.kind !== "trace" || !witness.transitions || witness.loopStart !== undefined ||
          witness.transitions.some(id => id === null) || witness.transitions.length > depth) {
        return invalid("Reachability requires a path within the selected scope");
      }
      const target = witness.states.at(-1);
      if (!target) return invalid("Reachability requires a target state");
      const reached = host.evaluateTruth(reachability.target,[target]);
      if (reached.status !== "available") return report({status:reached.status,reason:reached.reason});
      if (!reached.value) return invalid("The path does not reach a target state");
    }
    if (result?.status === "refuted") {
      if (result.counterexample.kind === "absence") {
        if (selected.kind !== "inhabitation" && selected.kind !== "simulation" && selected.kind !== "constructive" &&
            !(selected.kind === "behavior" && selected.property.kind === "reachability")) {
          throw new TypeError("Absence evidence does not apply to the selected claim");
        }
      } else validateWitness(result.counterexample);
    } else if (result?.status === "verified") {
      if (result.witness) validateWitness(result.witness);
    } else if (!(["unsupported", "inconclusive", "invalid", "execution-fault"].includes(result?.status) &&
        typeof result.reason === "string" && result.reason.trim())) {
      throw new TypeError("Invalid model check result");
    }
    const unsat = result.status === "verified" && !result.witness &&
      (selected.kind === "truth" || selected.kind === "constructive" || selected.kind === "inclusion") ||
      result.status === "refuted" && result.counterexample.kind === "absence" && selected.kind === "inhabitation";
    if (result.solver !== undefined &&
        (!unsat || !result.solver || typeof result.solver !== "object" || result.solver.conclusion !== "unsat" ||
          typeof result.solver.translationRevision !== "string" ||
          !/^[a-zA-Z0-9][a-zA-Z0-9.:-]{0,80}$/u.test(result.solver.translationRevision))) {
      return invalid("Invalid trusted solver conclusion");
    }
    if ((selected.kind === "inclusion" || request.scope.kind === "unbounded" && selected.kind !== "inhabitation") &&
        result.status === "verified" && result.witness !== undefined) {
      return invalid("A universal scalar result requires a trusted UNSAT conclusion");
    }
    if ((request.scope.kind === "unbounded" || selected.kind === "inclusion") && unsat && !result.solver) {
      return invalid("This UNSAT result requires solver and translation provenance");
    }
    const proof = result.status === "refuted" ? result.counterexample : result.status === "verified" ? result.witness : undefined;
    if ((selected.kind === "truth" || selected.kind === "inclusion") && result.status === "refuted" && proof?.kind !== "assignment") {
      return invalid("A truth counterexample requires a checked assignment");
    }
    if (selected.kind === "inhabitation" && (result.status === "verified" && proof?.kind !== "assignment" ||
        result.status === "refuted" && (proof?.kind !== "absence" || request.scope.kind === "depth"))) {
      return invalid("Inhabitation requires a checked member or a supported absence result");
    }
    if (selected.kind === "constructive" && result.status === "refuted" && proof?.kind !== "assignment" &&
        (request.scope.kind !== "finite" || proof?.kind !== "absence")) {
      return invalid("A construction failure requires an assignment or a finite absence result");
    }
    let assignment: Assignment | undefined;
    if (proof?.kind === "assignment") {
      const diagnostic = verifyConstruction(proof);
      if (diagnostic) {
        if (result.status !== "refuted" || result.diagnostic && result.diagnostic !== diagnostic) {
          return invalid("The construction assignment contradicts the reported verdict");
        }
        return report({...result,diagnostic},undefined,proof);
      }
      const inhabitation = verifyAssignment(proof);
      if (inhabitation !== undefined) {
        if (inhabitation !== (result.status === "verified")) return invalid("The assignment contradicts the reported verdict");
        assignment = proof;
      }
    }
    if (symbolic && (result.status === "verified" || result.status === "refuted")) {
      if (result.status === "verified" && proof && symbolic.property.kind !== "reachability" ||
          result.status === "refuted" && symbolic.property.kind !== "reachability" && proof?.kind !== "trace") {
        return invalid("Unexpected evidence for the selected symbolic property");
      }
    }
    const trace = proof?.kind === "trace" && selected.kind === "behavior"
      ? symbolic ? verifySymbolicPath(proof,false)
        : traceEvidence || portableReplay || reachability ? portableModelTrace(traceGraph(),proof,query.scope.workLimit) : undefined
      : undefined;
    if (portableReplay && (result.status === "refuted" || result.status === "verified") && (!trace || trace.loopStart !== portableReplay.loopStart ||
        JSON.stringify(trace.states) !== JSON.stringify(portableReplay.states) ||
        JSON.stringify(trace.transitions) !== JSON.stringify(portableReplay.transitions))) {
      return invalid("The model check did not confirm the supplied path");
    }
    return report(result,trace,assignment);
  } catch (error) {
    if (error instanceof InvalidEvidence) return invalid(error.message);
    if (error instanceof ModelUnavailable) return report({status:"inconclusive",reason:error.message});
    return report({ status: signal?.aborted ? "inconclusive" : "execution-fault",
      reason: signal?.aborted ? "Model check was cancelled" : error instanceof Error ? error.message : String(error) });
  }
}
