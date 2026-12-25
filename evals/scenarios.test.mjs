import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { allocate, allocateWithoutAvailability } from "./fixtures/checkout/allocation.mjs";
import { Checkout, IgnoreReleaseCheckout, Inventory } from "./fixtures/checkout/checkout.mjs";
import { Wallet, OverdraftWallet } from "./fixtures/wallet/wallet.mjs";
import { compileDeclaration, findAstDeclaration, loadSpecification, selectDeclaration } from "@archeonis/unvibe-language";

const root = fileURLToPath(new URL("./fixtures/architecture/", import.meta.url));
async function loadFixture(path) {
  const projectRoot = fileURLToPath(new URL("./fixtures/", import.meta.url));
  return loadSpecification({ projectRoot, specification: path });
}
function oracle(spec, module, name) {
  const { target } = selectDeclaration(spec, [module, name]);
  const ready = compileDeclaration(spec, target.id);
  assert.equal(ready.kind, "formed", ready.reason);
  return ready;
}
function observedEdges(label) {
  const entry = resolve(root, "src/web", label + ".ts");
  const cli = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "--noEmit", "--traceResolution", "--module", "nodenext", entry], { encoding: "utf8", cwd: root });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const edges = [];
  let reference;
  for (const line of result.stdout.split("\n")) {
    const request = line.match(/^======== Resolving module '([^']+)' from '([^']+)'/);
    if (request) reference = { request: request[1], importer: request[2] };
    const resolution = line.match(/^======== Module name '([^']+)' was successfully resolved to '([^']+)'/);
    if (resolution && reference?.importer === entry && reference.request === resolution[1]) {
      edges.push({ importer: entry, target: resolution[2] });
    }
  }
  assert.ok(edges.length, `No direct resolved edges observed in ${entry}`);
  return edges;
}
function respectsOrdersBoundary(edges) {
  const orders = resolve(root, "src/orders");
  const publicEntry = resolve(orders, "index.ts");
  for (const { importer, target } of edges) {
    if (target.startsWith(orders + sep)) assert.equal(target, publicEntry, `Forbidden dependency: ${importer} -> ${target}`);
  }
}

test("nested architecture: public Orders entry passes, direct internal import fails with both paths", () => {
  const allowed = observedEdges("shop");
  assert.deepEqual(allowed, [{ importer: resolve(root, "src/web/shop.ts"), target: resolve(root, "src/orders/index.ts") }]);
  respectsOrdersBoundary(allowed);
  const forbidden = observedEdges("shop-bypass");
  assert.throws(() => respectsOrdersBoundary(forbidden), /src\/web\/shop-bypass\.ts -> .*src\/orders\/internal\/reservations\/store\.ts/);
});

async function observeCancel(checkout, inventory, id) {
  const before = checkout.status(id);
  const count = inventory.attempts.length;
  const outcome = await checkout.cancel(id);
  const after = checkout.status(id);
  const attempts = inventory.attempts.slice(count);
  assert.ok(attempts.length <= 1, "one operation may attempt at most one release");
  if (attempts.length) assert.equal(attempts[0].id, id);
  return { before, after, outcome, release: attempts[0]?.outcome ?? "none" };
}

function checkCancellation(spec, { before, after, outcome, release }, message) {
  assert.deepEqual(oracle(spec, "Checkout", "ComposedCancel").truth([before, release, outcome, after]),
    { kind: "truth", value: true }, message);
  assert.deepEqual(oracle(spec, "Checkout", "Cancellation").truth([before, outcome, after]),
    { kind: "truth", value: true });
}

function checkDispatch(spec, order, id, requiredOutcome) {
  const before = order.status(id);
  const outcome = order.dispatch(id);
  assert.equal(outcome, requiredOutcome);
  assert.deepEqual(oracle(spec, "Checkout", "Dispatch").truth([before, outcome, order.status(id)]),
    { kind: "truth", value: true });
}

test("stateful checkout: cancellation and dispatch reach their allowed terminal states", async () => {
  const spec = await loadFixture("checkout/spec/checkout.uv");
  const inventory = new Inventory();
  const order = new Checkout(inventory);
  order.reserve("a");
  order.reserve("b");
  for (const [id, expected] of [["a", "cancelled"], ["a", "cancelled"]]) {
    const observation = await observeCancel(order, inventory, id);
    assert.equal(observation.outcome, expected);
    checkCancellation(spec, observation);
  }
  checkDispatch(spec, order, "a", "denied");
  checkDispatch(spec, order, "b", "dispatched");
  const denied = await observeCancel(order, inventory, "b");
  assert.equal(denied.outcome, "denied");
  checkCancellation(spec, denied);
  assert.deepEqual(inventory.attempts, [{ id: "a", outcome: "released" }]);
});

async function checkFailureAndRecovery(spec, Implementation) {
  const inventory = new Inventory();
  const checkout = new Implementation(inventory);
  checkout.reserve("a");
  inventory.available = false;
  const limited = await observeCancel(checkout, inventory, "a");
  checkCancellation(spec, limited, "unavailable Inventory must not be reported as completed cancellation");
  assert.equal(limited.outcome, "retry");
  inventory.available = true;
  const recovered = await observeCancel(checkout, inventory, "a");
  checkCancellation(spec, recovered);
  assert.equal(recovered.outcome, "cancelled");
  assert.deepEqual(inventory.attempts, [{ id: "a", outcome: "unavailable" }, { id: "a", outcome: "released" }]);
}

test("checkout composition: unavailable Inventory preserves reservation until acknowledged release", async () => {
  const spec = await loadFixture("checkout/spec/checkout.uv");
  await checkFailureAndRecovery(spec, Checkout);
  await assert.rejects(checkFailureAndRecovery(spec, IgnoreReleaseCheckout), /unavailable Inventory must not be reported/);
});

test("allocation: observe two permitted implementations without picking an arbitrary expected ID", () => {
  const entries = [{ id: "offline", available: false }, { id: "north", available: true }, { id: "south", available: true }];
  const permitted = new Set(["north", "south"]);
  const assertPermitted = (id) => assert.ok(permitted.has(id), `Forbidden allocated ID ${id}`);
  const first = allocate(entries, "first");
  const last = allocate(entries, "last");
  assert.notEqual(first, last);
  assertPermitted(first);
  assertPermitted(last);
  assert.throws(() => assertPermitted(allocateWithoutAvailability(entries)), /Forbidden allocated ID offline/);
});

test("contradictory canonical restriction: clause argument and bounded execution are separate evidence", async () => {
  const path = "models/spec/contradiction.uv";
  const spec = await loadFixture(path);
  const { target } = selectDeclaration(spec, ["Contradiction", "Impossible"]);
  const { body } = findAstDeclaration(spec, target.id);
  assert.equal(body.kind, "call");
  const [base, restriction] = body.arguments;
  assert.equal(base.kind, "identifier");
  assert.equal(base.name, "Int");
  assert.equal(restriction.kind, "binder");
  // Independently: x > 10 implies x >= 11; x < 5 implies x <= 4.
  const condition = restriction.body;
  assert.equal(condition.operator, "and");
  assert.deepEqual([condition.left, condition.right].map(({ operator, left, right }) => [operator, left.name, right.digits]),
    [[">", "x", "10"], ["<", "x", "5"]]);
  const candidates = [[-1n], [4n], [5n], [10n], [11n], [2n ** 80n]];
  const checker = oracle(spec, "Contradiction", "Impossible");
  for (const [value] of candidates) assert.deepEqual(checker.member([], value), { kind: "membership", member: false });
});

test("wallet refinement: ledger abstraction preserves initialization and withdrawal, or exposes overdraft", async () => {
  const spec = await loadFixture("wallet/spec/wallet.uv");
  const project = ({ opening, entries }) => opening + entries.reduce((sum, entry) => sum + entry, 0n);
  const ensure = (claim, args, label) => assert.deepEqual(oracle(spec, "Wallet", claim).truth(args), { kind: "truth", value: true }, label);
  const correct = new Wallet(100n);
  const initial = correct.snapshot();
  assert.deepEqual(initial, { opening: 100n, entries: [] });
  ensure("Initialized", [100n, project(initial)]);
  const valid = correct.withdraw(35n);
  const after = correct.snapshot();
  assert.equal(valid, "withdrawn");
  assert.deepEqual(after.entries, [-35n]);
  assert.equal(project(after), 65n);
  ensure("AllowedWithdrawal", [project(initial), 35n, project(after)]);
  const rejected = new Wallet(100n);
  assert.equal(rejected.withdraw(101n), "denied");
  ensure("RejectedWithdrawal", [100n, 101n, project(rejected.snapshot())]);
  assert.deepEqual(rejected.snapshot().entries, []);

  const defective = new OverdraftWallet(100n);
  assert.equal(defective.withdraw(101n), "withdrawn");
  const counterexample = { concrete: defective.snapshot(), mapped: project(defective.snapshot()) };
  assert.deepEqual(counterexample, { concrete: { opening: 100n, entries: [-101n] }, mapped: -1n });
  assert.deepEqual(oracle(spec, "Wallet", "Balance").member([], counterexample.mapped), { kind: "membership", member: false });
  assert.throws(() => ensure("RejectedWithdrawal", [100n, 101n, counterexample.mapped], "excessive withdrawal did not preserve balance"), /excessive withdrawal did not preserve balance/);
});

test("mutation experiments isolate source and state and resume stable selections",async t=>{
  const {mkdtemp,mkdir,readFile,rm,writeFile,readdir,symlink} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {runMutationExperiment} = await import("./mutation/experiment.mjs");
  const scratch = await mkdtemp(join(tmpdir(),"unvibe-mutation-eval-"));
  t.after(()=>rm(scratch,{recursive:true,force:true}));
  const fixtures = join(scratch,"fixtures"), source = join(fixtures,"unit");
  const state = join(scratch,"state");
  await mkdir(source,{recursive:true});
  await writeFile(join(source,"code.mjs"),"const first = 1;\nconst second = 2;\n");
  await writeFile(join(source,"proof-obligations.lock"),"existing tracked state");
  const item = (id,before,after)=>({id,project:"unit",file:"code.mjs",operator:"integer-literal",
    before,after,scope:{kind:"fixture"},budgetMs:250});
  const definition = {version:1,profile:"calibrate",seed:83143,
    cases:[item("experiment","first = 1","first = 11"),item("second","second = 2","second = 22")]};
  const calls = [];
  const execute = async ({item,withProject})=>{
    calls.push(item.id);
    const baseline = await withProject(false,async root=>{
      assert.deepEqual(await readdir(root),["code.mjs"]);
      await writeFile(join(root,"proof-obligations.lock"),"ephemeral");
      return readFile(join(root,"code.mjs"),"utf8");
    });
    const mutation = await withProject(true,async root=>{
      assert.deepEqual(await readdir(root),["code.mjs"]);
      return readFile(join(root,"code.mjs"),"utf8");
    });
    assert.equal(mutation,baseline.replace(item.before,item.after));
    return {outcome:"observed",baseline,mutation};
  };
  const options = {fixtures,state,definition,sourceRevision:"f".repeat(40),execute};
  const partial = await runMutationExperiment({...options,stopAfter:1});
  assert.equal(partial.completed,1);
  assert.equal(partial.executed,1);
  const complete = await runMutationExperiment(options);
  assert.equal(complete.completed,2);
  assert.equal(complete.executed,1);
  assert.equal(calls.length,2);
  assert.deepEqual(complete.results[0],partial.results[0]);
  assert.equal((await runMutationExperiment(options)).executed,0);
  const repeated = await runMutationExperiment({...options,state:join(scratch,"separate")});
  assert.equal(repeated.identity,complete.identity);
  assert.deepEqual(repeated.selection,complete.selection);
  const stable = ({results})=>results.map(({elapsedMs,...row})=>row);
  assert.deepEqual(stable(repeated),stable(complete));
  assert.equal(await readFile(join(source,"proof-obligations.lock"),"utf8"),"existing tracked state");
  assert.ok(!(await readdir(state)).some(path=>path.startsWith(".trial")));
  await assert.rejects(runMutationExperiment({...options,definition:{...definition,seed:1}}),/another mutation experiment/u);
  await assert.rejects(runMutationExperiment({...options,sourceRevision:"d".repeat(40)}),/another mutation experiment/u);
  await assert.rejects(runMutationExperiment({...options,state:join(fixtures,"state")}),/disjoint/u);
  await writeFile(join(source,"extra.txt"),"source changed");
  await assert.rejects(runMutationExperiment(options),/another mutation experiment/u);
  await symlink(join(scratch,"state"),join(source,"shared-state"));
  await assert.rejects(runMutationExperiment({...options,state:join(scratch,"unsafe")}),/ordinary files/u);
});

test("frozen permit and numerical oracles detect well-typed specification mutants",async t=>{
  const {mkdtemp,readFile,rm,writeFile} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {runMutationExperiment} = await import("./mutation/experiment.mjs");
  const {specificationAttempt} = await import("./mutation/specification.mjs");
  const temporary = await mkdtemp(join(tmpdir(),"unvibe-specification-mutation-"));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  const cases = JSON.parse(await readFile(new URL("./mutation/specification-cases.json",import.meta.url),"utf8"));
  const run = await runMutationExperiment({
    fixtures:fileURLToPath(new URL("../",import.meta.url)),state:join(temporary,"journal"),
    definition:{version:1,profile:"specification",seed:83143,cases},sourceRevision:"f".repeat(40),
    execute:async ({item,withProject})=>({
      baseline:await withProject(false,root=>specificationAttempt(root,item)),
      mutant:await withProject(true,root=>specificationAttempt(root,item)),
      repeat:await withProject(true,root=>specificationAttempt(root,item)),
      ...(item.oracle.approvedFile ? {changedApproval:await withProject(false,async root=>{
        const file = join(root,item.oracle.approvedFile);
        const approval = JSON.parse(await readFile(file,"utf8"));
        await writeFile(file,JSON.stringify({...approval,expected:false}));
        return specificationAttempt(root,item);
      })} : {}),
    }),
  });
  for (const {id,result} of run.results) {
    assert.equal(result.baseline.state,"clear",JSON.stringify({id,result}));
    assert.equal(result.mutant.state,"violation",JSON.stringify({id,result}));
    assert.equal(result.mutant.evidence.pointStatus,"verified");
    assert.equal(result.baseline.evidence.pointStatus,"verified");
    const stable = ({elapsedMs,...row})=>row;
    assert.deepEqual(stable(result.repeat),stable(result.mutant));
    if (result.changedApproval) assert.deepEqual(stable(result.changedApproval),{
      state:"unresolved",reason:"approval-digest-mismatch",pointStatus:"verified",
    });
  }
  const permit = run.results.find(({id})=>id === "permit-use-after-denial").result;
  assert.deepEqual(permit.baseline.evidence.trace,{rejected:"admitted",allowed:"rejected"});
  assert.equal(permit.mutant.evidence.trace.rejected,"rejected");
  assert.equal(permit.mutant.evidence.observation,"true");
});

test("unchanged .uv checks detect PBT, MBT and static implementation mutants",async t=>{
  const {mkdtemp,readFile,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {runMutationExperiment} = await import("./mutation/experiment.mjs");
  const {runImplementationTrials} = await import("./mutation/implementation.mjs");
  const temporary = await mkdtemp(join(tmpdir(),"unvibe-implementation-mutation-"));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  const cases = JSON.parse(await readFile(new URL("./mutation/implementation-cases.json",import.meta.url),"utf8"));
  const run = await runMutationExperiment({
    fixtures:fileURLToPath(new URL("../",import.meta.url)),state:join(temporary,"journal"),
    definition:{version:1,profile:"implementation",seed:83143,cases},sourceRevision:"f".repeat(40),
    execute:runImplementationTrials,
  });
  const stable = ({elapsedMs,...row})=>row;
  const byId = Object.fromEntries(run.results.map(({id,result})=>[id,result]));
  for (const [id,result] of Object.entries(byId)) {
    assert.equal(result.baseline.state,"clear",JSON.stringify({id,result}));
    assert.ok(result.baseline.evidence.observed > 0);
    assert.deepEqual(stable(result.baseline),stable(result.baselineRepeat));
    assert.deepEqual(stable(result.mutant),stable(result.repeat));
    assert.equal(result.mutant.evidence.model,result.baseline.evidence.model);
    assert.equal(result.mutant.evidence.scope,result.baseline.evidence.scope);
  }
  for (const id of ["calculation-offset","missing-counter-transition","extra-logical-statement"]) {
    assert.equal(byId[id].mutant.state,"violation",id);
  }
  const calculation = byId["calculation-offset"];
  assert.equal(calculation.replay,undefined);
  assert.match(calculation.mutant.evidence.counterexample.case,/^domain:[0-9]+$/u);
  const transition = byId["missing-counter-transition"];
  assert.match(transition.mutant.evidence.path,/^[0-9]+(?::[0-9]+)*$/u);
  assert.deepEqual(stable(transition.replay),stable(transition.mutant));
  assert.equal(byId["calculation-outside-carrier"].mutant.state,"clear");
  assert.equal(byId["missing-counter-transition"].mutant.evidence.counterexample.failure,"gluing");
  assert.equal(byId["extra-logical-statement"].mutant.evidence.counterexample.findings[0].location.file,"src/style.ts");
});

test("incomplete or unpinned CLI evidence stays unresolved",async ()=>{
  const {implementationEvidence} = await import("./mutation/implementation.mjs");
  const scope = JSON.stringify(["unvibe-point-v1",["record",[["kind",["string","inputs"]],["runs",["int","2"]]]]]);
  const item = {scope:{kind:"pbt",obligation:"Fixture.Operation",runs:2,carrier:[0]}};
  const check = {key:"pbt",freshness:"current",execution:"ran",selection:{scope},result:{
    verdict:"refuted",basis:"empirical",detail:{args:[],expected:"expected",actual:"actual",seed:83143,replayed:true},
  }};
  const report = {obligations:[{key:"Fixture.Operation",claim:{modelDigest:"model"},checks:[check]}]};
  const read = ()=>implementationEvidence(item,83143,report,0);
  assert.equal(read().state,"unresolved");
  check.result.detail.path = "0";
  assert.equal(read().state,"violation");
  check.execution = "reused";
  assert.equal(read().state,"unresolved");
  check.execution = "ran";
  check.selection.scope = "invalid";
  assert.equal(read().state,"unresolved");
  check.selection.scope = scope;
  check.result = {verdict:"inconclusive",basis:"empirical",reason:"No counterexample in the observed sample",
    detail:{coverage:{sampled:{executed:2}},seed:83143}};
  assert.equal(read().state,"unresolved");
  delete report.obligations[0].checks;
  assert.equal(read().state,"unresolved");
});

test("mutation reporting separates unresolved attempts, reviewed equivalence and confirmed kills",async ()=>{
  const {summarizeMutationExperiment} = await import("./mutation/report.mjs");
  const baseline = {state:"clear",evidence:{model:"model",scope:"scope",observed:2,seed:1}};
  const violation = {state:"violation",evidence:{model:"model",scope:"scope",seed:1,path:"0",counterexample:{trace:["Add"]}}};
  const item = id=>({id,scope:{kind:"mbt"},budgetMs:250,critical:false});
  const rows = [
    {id:"killed",result:{baseline,baselineRepeat:baseline,mutant:violation,repeat:violation,replay:violation}},
    {id:"unstable",result:{baseline,baselineRepeat:baseline,mutant:violation,repeat:{state:"unresolved",reason:"timeout"}}},
    {id:"unreplayed",result:{baseline,baselineRepeat:baseline,mutant:violation,repeat:violation}},
    {id:"equivalent",result:{baseline,baselineRepeat:baseline,mutant:baseline,repeat:baseline}},
    {id:"failed-build",result:{baseline:{state:"unresolved",reason:"formation"},mutant:violation,repeat:violation}},
    {id:"survived",result:{baseline,baselineRepeat:baseline,mutant:baseline,repeat:baseline}},
  ].map(row=>({...row,identity:row.id,elapsedMs:6}));
  const experiment = {identity:"test",profile:"regression",sourceRevision:"f".repeat(40),seed:1,selection:[],results:rows};
  const items = rows.map(({id})=>item(id));
  const equivalent = {identity:"equivalent",by:"Reviewer",justification:"Authored BigInt carrier has identical outputs."};
  const report = summarizeMutationExperiment(experiment,items,{equivalent});
  assert.deepEqual(report.after.counts,{killed:1,survived:1,equivalent:1,unresolved:3});
  assert.equal(report.after.score,0.5);
  assert.equal(report.after.denominator,2);
  assert.throws(()=>summarizeMutationExperiment(experiment,items,{equivalent:{...equivalent,identity:"stale"}}),/exact mutant identity/u);
  assert.throws(()=>summarizeMutationExperiment(experiment,items,{killed:{...equivalent,identity:"killed"}}),/no counterexample/u);
  const critical = items.map(entry=>entry.id === "survived" ? {...entry,critical:true} : entry);
  assert.throws(()=>summarizeMutationExperiment(experiment,critical,{equivalent}),/critical survivor needs/u);
});

test("managed observation fidelity distinguishes missing state and lossy gluing",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditManagedEvidence} = await import("../scripts/managed-evidence-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-managed-evidence-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await auditManagedEvidence(root,fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs",import.meta.url)));
});

test("controlled SUT evidence replays faults, scheduling and clock decisions",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditControlledSut} = await import("../scripts/controlled-sut-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-controlled-sut-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await auditControlledSut(root,fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs",import.meta.url)));
});

test("symbolic TypeScript boundaries are screened by the point contract and replayed",async t=>{
  const {mkdtemp,rm,writeFile} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {symbolicBoundaries} = await import("../scripts/symbolic-boundaries.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-symbolic-boundary-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const file = join(root,"quote.ts");
  const modelFile = join(root,"quote.uv");
  const model = `module Pricing
    type Amount = Restricted(Int,x=>x>0) end type
    type PriceQuote(amount:Amount):point Int = amount+1 end type
  end module`;
  await writeFile(modelFile,model);
  const options = {file,symbol:"quote",contract:{projectRoot:root,specification:"quote.uv",declaration:"Pricing.PriceQuote"},
    baseline:[0n,1n,10n,100n]};
  const boundary = `export function quote(amount: bigint): bigint {
    if (amount === 32768n) { return amount - 1n; } else { return amount + 1n; }
  }`;
  await writeFile(file,boundary);
  const result = await symbolicBoundaries(options);
  assert.equal(result.status,"refuted");
  assert.equal(result.fixedSample.checked,3);
  assert.equal(result.fixedSample.skipped,1);
  assert.equal(result.generated.skipped,1);
  assert.equal(result.fixedSample.case,undefined);
  assert.equal(result.generated.case.input,"32768");
  const repeat = await symbolicBoundaries({...options,replay:result.generated.case});
  assert.equal(repeat.replayed,true);
  assert.deepEqual(repeat.case,result.generated.case);
  await writeFile(modelFile, model.replace("x>0","x>1"));
  const staleModel = await symbolicBoundaries({...options,replay:result.generated.case});
  assert.equal(staleModel.status,"open");
  assert.match(staleModel.reason,/linked model/u);
  await writeFile(modelFile,model);
  await writeFile(file,boundary.replace("amount - 1n","amount + 1n"));
  assert.equal((await symbolicBoundaries(options)).status,"sampled");
  assert.equal((await symbolicBoundaries({...options,replay:result.generated.case})).replayed,undefined);
  await writeFile(file,boundary.replace("amount - 1n","BigInt(Date.now())"));
  const unsupported = await symbolicBoundaries(options);
  assert.equal(unsupported.status,"open");
  assert.match(unsupported.reason,/pure numeric TypeScript/u);
  assert.equal(unsupported.environment,"exact bigint arithmetic without external bindings");
  assert.equal(unsupported.limits.comparisons,32);
});

test("linked runtime monitor distinguishes violating, pending and incomplete prefixes",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditRuntimeMonitor} = await import("../scripts/runtime-monitor-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-runtime-monitor-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await auditRuntimeMonitor(root);
});

test("fixed sampling budget compares timing, recovery and authorization evidence",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {compareRuntimeEvidence} = await import("../scripts/runtime-evidence-comparison.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-runtime-comparison-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const report = await compareRuntimeEvidence(root,fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs",import.meta.url)));
  assert.equal(report.findings.length,6);
  for (const row of report.findings) {
    t.diagnostic(JSON.stringify({configuration:row.configuration,jointBaselineElapsedMs:row.jointBaselineElapsedMs,
      methods:Object.fromEntries(Object.entries(row.methods).map(([method,value])=>[
        method,{verdict:value.verdict,monitor:value.monitor.reason,replayed:value.replayed,
          replayElapsedMs:value.replayElapsedMs,monitorElapsedMs:value.monitor.elapsedMs},
      ]))}));
  }
});

test("integer reference agrees with native partial point and truth fixtures",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditLeanReference} = await import("../scripts/lean-reference-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-lean-reference-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const report = await auditLeanReference(root,process.env.UNVIBE_LEAN_TOOLCHAIN);
  assert.ok(report.observations>=50);
  t.diagnostic(JSON.stringify(report));
});

test("linked induction statements pin the translated predicate and reject unsupported proof inputs",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditProofRecipe,auditNativeInduction} = await import("../scripts/lean-proof-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-proof-recipe-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await auditProofRecipe(root);
  if (process.env.UNVIBE_LEAN_TOOLCHAIN) {
    const checked = await auditNativeInduction(root,process.env.UNVIBE_LEAN_TOOLCHAIN);
    t.diagnostic(JSON.stringify({proofCheckMs:checked.checkedMs,statement:checked.artifact.identity.statement}));
  }
});

test("registered induction checks separate open, forged and natively checked proof evidence",async t=>{
  const {mkdtemp,rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {auditInductionRouting} = await import("../scripts/lean-integration-scenario.mjs");
  const root = await mkdtemp(join(tmpdir(),"unvibe-proof-routing-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL("../packages/cli/bin/unvibe.mjs",import.meta.url));
  const forged = await auditInductionRouting(root,cli);
  assert.equal(forged.foreclosedForgery,true);
  if (process.env.UNVIBE_LEAN_TOOLCHAIN) {
    const checked = await auditInductionRouting(root,cli,process.env.UNVIBE_LEAN_TOOLCHAIN);
    assert.equal(checked.checked,true);
    t.diagnostic(JSON.stringify(checked));
  }
});
