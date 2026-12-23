import { readFile, stat } from "node:fs/promises";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CollectionPoint, compileDeclaration, decodePoint, encodePoint, loadModel, RecordPoint, selectDeclaration, setPoint } from "@archeonis/unvibe-language";
import { collectObservation, type ObservationBatch } from "@archeonis/unvibe-plugin-api";
import { OracleError, pointOracleFromSpecification } from "../specification/point-oracle.ts";
import { expandSubjectFiles, type PlannedObligation } from "./binding-plan.ts";
import { confinedPath, digest, qualifiedName, readPluginRegistry, relativePath } from "./plugin-registry.ts";
import { isUnavailablePath } from "./file-availability.ts";
import type { Verifier } from "./verifier-kernel.ts";

const standardModules = new Map(Object.entries({
  StaticRules: "static-rules", Ast: "ast", Dependency: "dependency", Metrics: "metrics", Call: "call",
}).map(([name, file]) => [name, {
  id: `.unvibe-observation-modules/${name}.uv`,
  path: fileURLToPath(import.meta.resolve(`@archeonis/unvibe-language/stdlib/${file}.uv`)),
}]));

async function exists(root: string, path: string): Promise<boolean> {
  try { return (await stat(await confinedPath(root, path))).isFile(); }
  catch (error) { if (isUnavailablePath(error)) return false; throw error; }
}

export async function buildStaticObligations(root: string, explicit?: string): Promise<readonly PlannedObligation[]> {
  const entry = explicit ?? "spec/static.uv";
  if (explicit === undefined && !await exists(root, entry)) return [];
  const file = await confinedPath(root, entry);
  const registry = await readPluginRegistry(root);
  const externalSources: Record<string, string> = Object.create(null);
  const localSources: Record<string, string> = Object.create(null);
  async function snapshot(id: string) {
    if (id.startsWith(".unvibe-observation-modules/")) throw new TypeError("Reserved observation module namespace");
    const path = await confinedPath(root, id);
    localSources[id] = path;
    return { id, text: await readFile(path, "utf8") };
  }
  const initial = await snapshot(entry);
  const loaded = await loadModel({
    roots: [initial],
    resolver: {
      byPath: (from, path) => snapshot(posix.normalize(posix.join(dirname(from).split("\\").join("/"), path))),
      async byModule(name) {
        const standard = standardModules.get(name);
        const plugin = registry.modules.get(name);
        if (standard && plugin) throw new TypeError(`Plugin shadows standard observation module ${name}`);
        const selected = standard ?? plugin;
        if (!selected) return [];
        externalSources[selected.id] = selected.path;
        return [{ id: selected.id, text: await readFile(selected.path, "utf8") }];
      },
    },
  });
  if (loaded.status !== "loaded") throw new Error(loaded.diagnostics.map(({ reason, span }) => `${span.file}:${span.start.line}: ${reason}`).join("; "));
  const { model } = loaded;
  const { specification } = model;
  const rules = pointOracleFromSpecification(specification, { entry, declaration: "StaticChecks.rules" }).expected([]);
  const pattern = pointOracleFromSpecification(specification, { entry, declaration: "StaticChecks.sources" }).expected([]);
  if (!relativePath(pattern) || !(rules instanceof CollectionPoint) || rules.sort !== "Set") throw new TypeError("Expected a source glob and a set of static rules");
  const tracked = ["unvibe.plugins.json"];
  for (const path of ["tsconfig.json", "package.json", "package-lock.json"]) if (await exists(root, path)) tracked.push(path);
  const ids = new Set<string>();
  const selections = new Map<string, ReturnType<typeof expandSubjectFiles>>();
  const runs = new Map<string, object>();
  const findingOrder = (file: string, line: bigint, column: bigint, message: string) =>
    JSON.stringify([file, line.toString(), column.toString(), message]);
  const observed = new Map<string, Promise<ObservationBatch>>();
  const obligations = await Promise.all(rules.items.map(async (rule) => {
    if (!(rule instanceof RecordPoint)) throw new TypeError("Expected a static rule record");
    const { id, observation, predicate, mode, argument, sources, expect, message } = rule.fields;
    if (typeof id !== "string" || !id || ids.has(id) || typeof observation !== "string" || typeof predicate !== "string" ||
        !qualifiedName.test(predicate) || mode !== "each" && mode !== "dataset") throw new TypeError("Invalid or duplicate static rule");
    ids.add(id);
    const path = sources ?? pattern;
    if (!relativePath(path) || message !== undefined && (typeof message !== "string" || !message.trim())) {
      throw new TypeError(`Invalid sources or message for ${id}`);
    }
    let pendingSelection = selections.get(path);
    if (!pendingSelection) {
      pendingSelection = expandSubjectFiles(root, path);
      selections.set(path, pendingSelection);
      runs.set(path, Object.freeze({}));
    }
    const selection = await pendingSelection;
    const run = runs.get(path);
    const files = new Set(selection.files);
    const subject = { kind: "source" as const, path, files: selection.files, lookups: selection.lookups };
    let expectedFindings: string[] | undefined;
    if (expect !== undefined) {
      if (mode !== "each" || typeof expect !== "string" || !qualifiedName.test(expect)) {
        throw new TypeError(`Rule ${id} must name its expected findings in a parameterless .uv declaration`);
      }
      const expected = pointOracleFromSpecification(specification, { entry, declaration: expect }).expected([]);
      if (!(expected instanceof CollectionPoint) || expected.sort !== "List") throw new TypeError(`Expected a list of findings for ${id}`);
      expectedFindings = expected.items.map((item) => {
        if (!(item instanceof RecordPoint)) throw new TypeError(`Expected a finding record for ${id}`);
        const { file, line, column, message } = item.fields;
        if (typeof file !== "string" || !files.has(file) || typeof line !== "bigint" || line < 1n ||
            typeof column !== "bigint" || column < 1n || typeof message !== "string") {
          throw new TypeError(`Invalid expected finding for ${id}`);
        }
        return findingOrder(file, line, column, message);
      }).sort();
    }
    const capability = registry.capabilities.get(observation);
    if (!capability) throw new Error(`Unknown observation ${observation} for ${id}`);
    if (argument !== undefined && (typeof argument !== "string" || !qualifiedName.test(argument)) ||
        (argument === undefined) !== (capability.argumentType === undefined)) {
      throw new TypeError(`Rule ${id} must match the observation's declared argument type`);
    }
    let input: string | undefined;
    if (typeof argument === "string" && capability.argumentType) {
      const value = pointOracleFromSpecification(specification, { entry, declaration: argument }).expected([]);
      const type = compileDeclaration(specification, selectDeclaration(specification, capability.argumentType, entry).target.id);
      if (type.kind !== "formed" || type.parameters.length) throw new TypeError(`Invalid observation argument type ${capability.argumentType}`);
      const membership = type.member([], value);
      if (membership.kind !== "membership" || !membership.member) {
        throw new TypeError(`Rule ${id} argument does not belong to ${capability.argumentType}`);
      }
      input = encodePoint(value);
    }
    const cacheKey = JSON.stringify([path, observation, input]);
    const declarationId = selectDeclaration(specification, predicate, entry).target.id;
    const ruleType = compileDeclaration(specification, declarationId);
    if (ruleType.kind !== "formed" || ruleType.parameters.length !== 1 ||
        !ruleType.truthDomain && (ruleType.annotationKind !== "point" || ruleType.resultSort !== "Bool")) {
      throw new TypeError(`Rule ${id} must be a one-argument proposition or point Bool`);
    }
    const oracle = ruleType.truthDomain ? undefined : pointOracleFromSpecification(specification, { entry, declaration: predicate });
    const observationType = compileDeclaration(specification, selectDeclaration(specification, capability.type, entry).target.id);
    if (observationType.kind !== "formed" || observationType.parameters.length) throw new TypeError(`Invalid observation type ${capability.type}`);
    const key = `static:${id}`;
    const obligationId = JSON.stringify([entry, key, declarationId]);
    const verifier: Verifier = {
      descriptor: { id: "unvibe-static-observation", version: "1", capabilities: [{ target: "source", bases: [capability.basis] }],
        inputs: [...new Set([...tracked, ...capability.inputs])], settings: { identity: capability.identity, config: registry.configDigest, rule: key, observation, mode, argument: input ?? null } },
      async verify({ sourceDigests, reportInputDrift }) {
        if (!selection.files.length) return { verdict: "inconclusive", basis: "none", reason: "The static source selection is empty" };
        try {
          let pending = observed.get(cacheKey);
          if (!pending) {
            pending = capability.load().then((plugin) => collectObservation(plugin, {
              capability: observation, root, files: selection.files, run, argument: input, sourceDigests,
            }));
            observed.set(cacheKey, pending);
          }
          const batch = await pending;
          if (batch.status === "input-drift") reportInputDrift?.();
          if (batch.status !== "complete") return { verdict: batch.status === "incomplete" ? "inconclusive" : "invalid", basis: "none", reason: batch.reason };
          const rows = batch.rows.map(({ point, location }) => {
            if (location && !files.has(location.file)) throw new TypeError(`Observation location is outside the selected source set: ${location.file}`);
            const value = decodePoint(point, { models: [model] });
            const membership = observationType.member([], value);
            if (membership.kind !== "membership") throw new OracleError(membership.reason);
            if (!membership.member) throw new TypeError(`Observation does not belong to ${capability.type}`);
            return { point, value, location };
          });
          const cases = mode === "dataset" ? [{ value: setPoint(rows.map(({ value }) => value)), point: null, location: undefined }] : rows;
          const findings = [];
          for (const item of cases) {
            const args = [item.value];
            const admitted = ruleType.admits(args);
            if (admitted.kind !== "admission") throw new OracleError(admitted.reason);
            if (!admitted.admitted) throw new TypeError(`Rule ${id} does not admit its observation`);
            let accepted;
            if (oracle) accepted = oracle.expected(args);
            else {
              const result = ruleType.truth(args);
              if (result.kind !== "truth") throw new OracleError(result.reason);
              accepted = result.value;
            }
            if (accepted === false) findings.push({ rule: id, point: item.point, ...(item.location ? { location: item.location } : {}),
              ...(typeof message === "string" ? { message } : {}) });
          }
          const actual = expectedFindings && findings.map(({ location, message }) => {
            if (!location) throw new TypeError(`Finding for ${id} has no source location`);
            return findingOrder(location.file, BigInt(location.line), BigInt(location.column), message ?? "");
          }).sort();
          const accepted = expectedFindings ? JSON.stringify(actual) === JSON.stringify(expectedFindings) : !findings.length;
          return { verdict: accepted ? "passed" : "refuted", basis: capability.basis,
            ...(expectedFindings && !accepted ? { reason: "Observed findings differ from the .uv fixture" } : {}),
            detail: { rule: id, observation, observed: rows.length, checked: cases.length, findings,
              ...(capability.basis === "qualitative" ? { evidence: rows.map(({point}) => point) } : {}) } };
        } catch (error) {
          if (error instanceof OracleError) return { verdict: "inconclusive", basis: "none", reason: error.message };
          throw error;
        }
      },
    };
    return { id: obligationId, file: entry, bindingDigest: digest(initial.text), key, kind: "implementation" as const,
      claim: { model, entry, declarationId, externalSources, sourceOrigins: localSources }, subject, trackObservedSources: true as const, subjectByteLimit: capability.subjectByteLimit,
      verifiers: [{ id: JSON.stringify([entry, key, declarationId, "observe"]), key: "observe", required: true, verifier }] };
  }));
  return obligations.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}
