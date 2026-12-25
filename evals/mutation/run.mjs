import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { runMutationExperiment } from "./experiment.mjs";
import { runImplementationTrials } from "./implementation.mjs";
import { summarizeMutationExperiment } from "./report.mjs";
import { specificationAttempt } from "./specification.mjs";

const repository = fileURLToPath(new URL("../../",import.meta.url));
const options = parseArgs({options:{
  state:{type:"string"},case:{type:"string"},"stop-after":{type:"string"},
}}).values;
if (!options.state) throw new TypeError("Usage: node evals/mutation/run.mjs --state DIRECTORY [--case ID] [--stop-after N]");
const stopAfter = options["stop-after"] === undefined ? Infinity : Number(options["stop-after"]);
if (options["stop-after"] !== undefined && !/^(?:0|[1-9][0-9]*)$/u.test(options["stop-after"])) {
  throw new TypeError("Expected a nonnegative --stop-after count");
}
const load = name=>readFile(new URL(name,import.meta.url),"utf8").then(JSON.parse);
const [specification,implementation,known] = await Promise.all([
  load("specification-cases.json"),load("implementation-cases.json"),load("reviewed-equivalence.json"),
]);
const cases = [...specification,...implementation].filter(item=>!options.case || item.id === options.case);
if (!cases.length) throw new TypeError(`Unknown mutation case: ${options.case}`);
const definition = {version:1,profile:"verification-calibration",seed:83143,cases};
const sourceRevision = execFileSync("git",["rev-parse","--verify","HEAD"],{cwd:repository,encoding:"utf8"}).trim();
const run = await runMutationExperiment({
  fixtures:repository,definition,sourceRevision,state:resolve(options.state),stopAfter,
  execute: async context=>{
    const {item,withProject} = context;
    if (item.scope.kind !== "specification") return runImplementationTrials(context);
    const attempt = mutated=>withProject(mutated,root=>specificationAttempt(root,item));
    const baseline = await attempt(false), baselineRepeat = await attempt(false);
    const mutant = await attempt(true), repeat = await attempt(true);
    return {baseline,baselineRepeat,mutant,repeat};
  },
});
const selectedEquivalence = Object.fromEntries(Object.entries(known).filter(([id])=>cases.some(item=>item.id === id)));
const report = summarizeMutationExperiment(run,cases,selectedEquivalence);
console.log(JSON.stringify(report,null,2));
if (report.after.counts.unresolved) process.exitCode = 1;
