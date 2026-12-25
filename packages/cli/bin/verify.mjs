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
          for (const {key,freshness,result} of checks) {
            console.log(`  ${key}: ${freshness}${result ? ` ${result.verdict}/${result.basis}` : ""}`);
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
  if (values.list || values.binding || values.obligation || values.seed !== undefined || values.path !== undefined || values.traceCoverage !== undefined || values.modelReplay !== undefined || values.modelCaseFrom !== undefined || values.coverageReplay !== undefined) {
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
  const { assessObligation, buildVerificationPlan, executeVerificationPlan, readVerificationState } = await import("@archeonis/unvibe-verification");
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
  function select(plan) {
    if (!values.obligation) return plan.obligations;
    const selected = new Set();
    for (const selector of values.obligation) {
      const matches = plan.obligations.filter(({id}) => id === selector);
      if (!matches.length) matches.push(...plan.obligations.filter(({key}) => key === selector));
      if (matches.length !== 1) throw new Error(`${matches.length ? "Ambiguous" : "Unknown"} obligation: ${selector}`);
      selected.add(matches[0].id);
    }
    return plan.obligations.filter(({id})=>selected.has(id));
  }
  const planVerification = async () => buildVerificationPlan(coverage === undefined ? options : {
    ...options,requireTraceCoverage:true,traceCoverage:await readTraceCoverage(values.root,coverage),
  });
  const initial = await planVerification();
  const selection = select(initial);
  const ids = (obligations) => JSON.stringify(obligations.map(({id,verifiers})=>[id,verifiers.map(({id,required,requireBasis})=>[id,required,requireBasis])]));
  const selectedIds = ids(selection);
  let reportPlan = selection, preparedPlan = initial;
  const rows = values.list ? await readVerificationState({...initial,obligations:selection},{snapshots:false}) : await executeVerificationPlan({
    persist:coverageReplay === undefined,
    checkIds:selection.flatMap(({verifiers})=>verifiers.map(({id})=>id)),
    async plan() {
      const next = preparedPlan ?? await planVerification();
      preparedPlan = undefined;
      const selected = select(next);
      if (ids(selected) !== selectedIds) throw new Error("Obligation selection changed during verification");
      reportPlan = selected;
      return {...next,obligations:selected};
    },
  });
  const byId = new Map(rows.map((row)=>[row.id,row]));
  const current = new Map(rows.filter(({freshness,result})=>freshness === "current" && result).map(({id,result})=>[id,result]));
  const obligations = reportPlan.map((obligation)=>{
    const {id,key,file,kind,claim,subject,verifiers} = obligation;
    return {id,key,file,kind,claim:{entry:claim.entry,declarationId:claim.declarationId,modelDigest:claim.model.digest},...(subject ? {subject} : {}),
      assessment:assessObligation(obligation,current),checks:verifiers.map(({id,key,required,requireBasis,selection})=>({
        key,required,requireBasis,...(selection ? {selection} : {}),...byId.get(id)}))};
  });
  const status = obligations.length && obligations.every(({assessment})=>assessment === "accepted") ? "accepted" : "unmet";
  return {mode:"bindings",status,obligations};
}
