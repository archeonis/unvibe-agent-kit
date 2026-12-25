import { readFile } from "node:fs/promises";
import { parseModuleSources } from "./project-options.mjs";
import { readTraceCoverage } from "./trace-coverage.mjs";
import { decodePoint, loadModel, setPoint, verifySelection } from "@archeonis/unvibe-language";

export async function verify(values) {
  if (values.entry === undefined && values.request === undefined) {
    const write = process.stdout.write;
    const output = (report) => write.call(process.stdout,JSON.stringify(report)+"\n");
    if (values.json) process.stdout.write = process.stderr.write.bind(process.stderr);
    try {
      if (values.moduleSource) throw new Error("--module-source requires explicit semantic verification mode");
      const report = await bindingReport(values);
      if (values.json) output(report);
      else {
        if (!report.obligations.length) console.log("No verification obligations found.");
        for (const {key,id,kind,assessment,checks} of report.obligations) {
          console.log(`${key}: ${assessment} (${kind}) ${id}`);
          for (const {key,freshness,result,execution,executionReason} of checks) {
            const evidence = result?.detail?.result;
            const proof = evidence?.checkedProof?.scope === "unbounded" ? " · checked proof (unbounded)"
              : evidence?.diagnostic === "proof-stale" ? " · stale proof" : "";
            console.log(`  ${key}: ${freshness}${execution ? ` (${execution}: ${executionReason})` : ""}${result ? ` ${result.verdict}/${result.basis}` : ""}${proof}`);
            const coverage = result?.detail?.samplingCoverage;
            if (coverage) console.log(`    coverage ${coverage.declaration}: ${coverage.status} (${coverage.observed} distinct observations)`);
          }
        }
      }
      if (!values.list && report.status !== "accepted") process.exitCode = 1;
    } catch (error) {
      if (!values.json) throw error;
      output({mode:"bindings",status:"error",reason:error instanceof Error ? error.message : String(error)});
      process.exitCode = 1;
    } finally { if (values.json) process.stdout.write = write; }
    return;
  }
  if (values.list || values.changed || values.scopeProof || values.binding || values.obligation || values.seed !== undefined || values.path !== undefined || values.traceCoverage !== undefined || values.modelReplay !== undefined || values.modelCaseFrom !== undefined || values.coverageReplay !== undefined) {
    throw new Error("Binding workflow options cannot be combined with --entry or --request");
  }
  if (!values.entry || !values.request) throw new Error("verify requires --entry FILE.uv and --request FILE.json");
  const request = JSON.parse(await readFile(values.request, "utf8"));
  if (!request || typeof request.target !== "string" || !["truth", "inhabitation", "point-contract", "inclusion-contract"].includes(request.judgment)) {
    throw new Error("A verification request needs a declaration target and a supported judgment");
  }
  const moduleSources = parseModuleSources(values.moduleSource, "Invalid module source");
  const loaded = await loadModel({ projectRoot: values.root ?? process.cwd(), specification: values.entry, moduleSources });
  if (loaded.status !== "loaded") {
    console.log(JSON.stringify(loaded));
    process.exitCode = 1;
    return;
  }
  const spec = loaded.model.specification;
  const point = (raw) => decodePoint(JSON.stringify(raw), { models: [loaded.model] });
  if (request.args !== undefined && !Array.isArray(request.args)) throw new Error("Verification arguments must be an array");
  let scope;
  if (request.scope !== undefined) {
    const { carrier, provenance, completeness } = request.scope ?? {};
    if (!Array.isArray(carrier) || typeof provenance !== "string" || !provenance.trim() ||
      ![undefined, "complete", "incomplete"].includes(completeness)) throw new Error("Expected an explicit carrier and nonempty scope provenance");
    scope = { carrier: setPoint(carrier.map((value) => point(value))), provenance, completeness };
  }
  const result = verifySelection(spec, { target: request.target, judgment: request.judgment, args: request.args?.map((value) => point(value)), scope });
  console.log(JSON.stringify(result));
  if (result.status !== "verified") process.exitCode = 1;
}

export function listVerification(projectRoot) {
  return bindingReport({root: projectRoot, list: true});
}

async function bindingReport(values) {
  const { verify: verifyProject } = await import("@archeonis/unvibe-kernel");
  const seed = values.seed === undefined ? undefined : Number(values.seed);
  if (values.seed !== undefined && (!/^-?\d+$/u.test(values.seed) || !Number.isSafeInteger(seed) || (seed | 0) !== seed) ||
      values.path !== undefined && (seed === undefined || !/^(?:custom:|pbt:)?\d+(?::\d+)*$/u.test(values.path))) {
    throw new Error("Sampling replay needs a signed 32-bit --seed and optionally a replay --path");
  }
  const coverage = values.traceCoverage;
  if (coverage !== undefined && seed !== undefined) throw new Error("Exhaustive trace checking does not use a sampling seed or replay path");
  const replay = values.modelReplay;
  if (replay !== undefined && (values.obligation?.length !== 1 || seed !== undefined || coverage !== undefined || values.list)) {
    throw new Error("--model-replay requires one scoped --obligation and no other replay or trace settings");
  }
  if (values.modelCaseFrom !== undefined && replay === undefined) {
    throw new Error("--model-case-from requires --model-replay and one concrete --obligation");
  }
  const coverageReplay = values.coverageReplay;
  if (coverageReplay !== undefined && (values.obligation?.length !== 1 || seed !== undefined || coverage !== undefined || replay !== undefined || values.list)) {
    throw new Error("--coverage-replay requires one concrete --obligation and no other replay or trace settings");
  }
  const options = {projectRoot:values.root,bindingFiles:values.binding,
    ...(coverageReplay === undefined ? {} : {coverageReplay:{path:coverageReplay,obligation:values.obligation[0]}}),
    ...(replay === undefined ? {} : {modelReplay:{path:replay,obligation:values.modelCaseFrom ?? values.obligation[0]}}),
    ...(values.modelCaseFrom === undefined ? {} : {modelCaseTarget:values.obligation[0]}),
    ...(seed === undefined ? {} : {traceSampling:{seed,path:values.path}})};
  const abort = new AbortController();
  const interrupt = () => abort.abort(new Error("Verification interrupted"));
  process.once("SIGINT",interrupt);
  process.once("SIGTERM",interrupt);
  try {
    return await verifyProject({
      ...options,
      obligations: values.obligation,
      list: values.list,
      changed: values.changed,
      scopeProofs: values.scopeProof,
      signal: abort.signal,
      persist: coverageReplay === undefined,
      ...(coverage === undefined ? {} : { requireTraceCoverage: true, traceCoverage: await readTraceCoverage(values.root, coverage) }),
    });
  } finally {
    process.off("SIGINT",interrupt);
    process.off("SIGTERM",interrupt);
  }
}
