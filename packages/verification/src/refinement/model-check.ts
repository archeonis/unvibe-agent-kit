import { compileDeclaration, decodePoint, encodePoint, setPoint,
  type EvaluationScope, type ResolvedModel } from "@archeonis/unvibe-language";
import { type ModelCheckHost, type ModelCheckQuery, type ModelCheckRequest, type ModelCheckResult,
  type ModelWitness, type VerificationPlugin } from "@archeonis/unvibe-plugin-api";
import { ModelGraphBudgetError } from "../model/lts.ts";
import { loadConcreteModel } from "./concrete-model.ts";
import { resolveBehavior } from "./concrete-behavior.ts";
import { observationHost } from "./observation-host.ts";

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

/** Run a trusted model-checking plugin against a formed and linked Unvibe snapshot. */
export async function runModelCheck(
  source: ResolvedModel | Readonly<{ projectRoot: string; entry: string }>,
  query: ModelCheckQuery,
  plugin: VerificationPlugin,
  { capability = "model-check", signal }: { capability?: string; signal?: AbortSignal } = {},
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
  const report = (result: ModelCheckResult) => ({ model: model.digest, query: { claim: selected, scope: request.scope }, engine: plugin.engine, result });
  const invalid = (reason: string) => report({ status: "invalid", reason });
  if (!plugin.engine?.name.trim() || !plugin.engine?.version.trim()) return invalid("Model check requires a named and versioned engine");
  if (request.scope.workLimit !== undefined && (!Number.isSafeInteger(request.scope.workLimit) || request.scope.workLimit < 1)) {
    return invalid("Expected a positive model work limit");
  }
  if (request.scope.kind === "depth" && (!Number.isSafeInteger(request.scope.maxSteps) || request.scope.maxSteps < 0)) {
    return invalid("Expected a nonnegative model trace depth");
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
  const required: string[] = [];
  if (selected.kind !== "behavior") required.push(selected.declaration);
  else {
    const { system, property } = selected;
    if (system.kind === "behavior") required.push(system.declaration);
    else {
      required.push(system.state, system.initial, system.next);
      if (system.terminal !== undefined) required.push(system.terminal);
    }
    if (property.kind === "invariant") required.push(property.predicate);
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
  } catch {
    return invalid("Invalid encoded value in the selected model scope or arguments");
  }

  const host: ModelCheckHost = Object.freeze<ModelCheckHost>({
    ...observationHost(model),
    readBehavior(id) {
      const formed = compileDeclaration(specification, id, undefined, scope);
      if (formed.kind !== "formed") return { status: "inconclusive", reason: formed.reason };
      try {
        const graph = resolveBehavior(model, formed, scope);
        if (graph.kind === "open") return { status: "inconclusive", reason: graph.reason };
        let nextId = 0;
        return { status: "available", value: freezeSnapshot({
          states: graph.nodes.map(encodePoint),
          initial: graph.starting,
          terminal: [...graph.terminal],
          transitions: graph.outgoing.flatMap((edges, from) => edges.map(({ target, input, visible }) => ({
            id: nextId++, from, to: target,
            event: visible ? { kind: "visible" as const, direction: input ? "input" as const : "output" as const,
              label: encodePoint(visible.label), input: encodePoint(visible.input), output: encodePoint(visible.output) }
              : { kind: "silent" as const },
          }))),
        }) };
      } catch (error) {
        return { status: error instanceof ModelGraphBudgetError ? "inconclusive" : "invalid",
          reason: error instanceof Error ? error.message : String(error) };
      }
    },
    evaluateTruth(id, args) {
      const formed = compileDeclaration(specification, id, undefined, scope);
      if (formed.kind !== "formed") return { status: "inconclusive", reason: formed.reason };
      const result = formed.truth(args.map(decode));
      return result.kind === "truth" ? { status: "available", value: result.value }
        : { status: "inconclusive", reason: result.reason };
    },
  });

  function validateWitness(evidence: ModelWitness) {
    if (evidence.kind === "assignment") {
      Object.values(evidence.values).forEach(decode);
      return;
    }
    if (evidence.kind === "relation") {
      decode(evidence.pairs);
      return;
    }
    if (evidence.kind !== "trace" || !evidence.states.length ||
        (evidence.loopStart !== undefined && (!Number.isSafeInteger(evidence.loopStart) ||
          evidence.loopStart < 0 || evidence.loopStart >= evidence.states.length)) ||
        (evidence.transitions !== undefined && (evidence.transitions.length !== evidence.states.length - Number(evidence.loopStart === undefined) ||
          evidence.transitions.some((id) => !Number.isSafeInteger(id) || id < 0)))) {
      throw new TypeError("Invalid model trace evidence");
    }
    evidence.states.forEach(decode);
  }

  if (signal?.aborted) return report({ status: "inconclusive", reason: "Model check was cancelled" });
  try {
    const response = await plugin.run({ kind: "model-check", capability, request, host, signal });
    if (signal?.aborted) return report({ status: "inconclusive", reason: "Model check was cancelled" });
    if (response?.kind !== "model-check") throw new TypeError("Expected a model-check response from the plugin");
    const { result } = response;
    if (result?.status === "refuted") {
      if (result.counterexample.kind === "absence") {
        if (selected.kind !== "inhabitation") throw new TypeError("Absence evidence requires an inhabitation claim");
      } else validateWitness(result.counterexample);
    } else if (result?.status === "verified") {
      if (result.witness) validateWitness(result.witness);
    } else if (!(["unsupported", "inconclusive", "invalid", "execution-fault"].includes(result?.status) &&
        typeof result.reason === "string" && result.reason.trim())) {
      throw new TypeError("Invalid model check result");
    }
    return report(result);
  } catch (error) {
    return report({ status: signal?.aborted ? "inconclusive" : "execution-fault",
      reason: signal?.aborted ? "Model check was cancelled" : error instanceof Error ? error.message : String(error) });
  }
}
