import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { auditVerifierDistribution } from "./check-verifier-boundary.mjs";
import { consumerTools, consumerWorkspaces } from "./pack-consumer-inputs.mjs";

test("install the public packages and validate and check canonical entries in a clean consumer", (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "unvibe-pack-check-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const packs = join(scratch, "packs");
  const consumer = join(scratch, "consumer");
  const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd });
  mkdirSync(packs);
  npm(new URL("..", import.meta.url), "pack", "--offline", "--ignore-scripts", "--pack-destination", packs,
    ...consumerWorkspaces);

  const archives = readdirSync(packs);
  assert.equal(archives.length, 4);
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"unvibe-pack-consumer","private":true,"type":"module"}');
  const parser = process.env.PACK_CHECK_ANTLR_TARBALL;
  const localParser = parser ? [resolve(process.env.INIT_CWD ?? process.cwd(), parser), "--cache", join(scratch, "empty-cache")] : [];
  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    ...archives.map((name) => join(packs, name)), ...localParser);
  const baseLock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const tool of [...consumerTools.map((spec) => spec.slice(0, spec.lastIndexOf("@"))), "@earendil-works/pi-coding-agent", "pure-rand", "typescript"]) {
    assert.ok(!Object.keys(baseLock.packages).some((path) => path === `node_modules/${tool}` || path.endsWith(`/node_modules/${tool}`)),
      `Core consumer unexpectedly installs ${tool}`);
  }
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    const { buildVerificationPlan } = await import('@archeonis/unvibe-verification');
    await import('@archeonis/unvibe-verification/examples');
    const { cliObserver } = await import('@archeonis/unvibe-verification/cli-observer');
    if (typeof cliObserver !== 'function') throw Error('Expected the standalone CLI observer');
    if (typeof (await import('@archeonis/unvibe-verification/cli-session')).cliSession !== 'function') throw Error('Expected the CLI session adapter');
    if (typeof (await import('@archeonis/unvibe-verification/oxlint-policy')).lintScreen !== 'function') throw Error('Expected the lint policy adapter');
    if (typeof (await import('@archeonis/unvibe-verification/typescript')).typescriptFacts !== 'function') throw Error('Expected the TypeScript facts adapter');
    if ((await buildVerificationPlan()).obligations.length) throw Error('Expected an empty plan');
  `], { cwd: consumer });

  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    ...consumerTools, ...localParser);
  const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const name of ["@archeonis/unvibe-verification", "@archeonis/unvibe-language", "@archeonis/unvibe-agents", "@archeonis/unvibe-cli"]) {
    const installed = lock.packages[`node_modules/${name}`];
    assert.match(installed.resolved, /^file:.*\.tgz$/);
    assert.ok(installed.integrity);
  }

  assert.ok(!Object.hasOwn(lock.packages, "node_modules/@archeonis/" + "unvibe-check"));
  const installedLanguage = Object.keys(lock.packages).filter((path) => path.endsWith("node_modules/@archeonis/unvibe-language"));
  assert.deepEqual(installedLanguage, ["node_modules/@archeonis/unvibe-language"]);
  assert.ok(archives.every((name) => !name.startsWith("archeonis-unvibe-" + "check-")));

  auditVerifierDistribution(join(consumer,"node_modules/@archeonis/unvibe-verification/dist"));
  const skillsDir=join(consumer,"node_modules/@archeonis/unvibe-agents/skills");
  for(const path of readdirSync(skillsDir,{recursive:true}).filter((file)=>file.endsWith(".md"))) {
    assert.doesNotMatch(readFileSync(join(skillsDir,path),"utf8"),/unvibe (?:obligations|refinement) (?:list|status|evaluate|verify|register|review|scaffold)|recorded with `review`|reasoned obligations .* by default/u,path);
  }
  assert.match(readFileSync(join(skillsDir,"unvibe-verification/references/verification-api.md"),"utf8"),/workspace reference 0\.14\.0/u);
  assert.match(readFileSync(join(skillsDir,"unvibe-specification/references/tooling.md"),"utf8"),/language package version \(0\.5\.0\)/u);
  const agentGuide = readFileSync(join(consumer, "node_modules/@archeonis/unvibe-agents/README.md"), "utf8");
  assert.match(agentGuide, /^claude plugin marketplace add 'archeonis\/unvibe-agent-kit#v\d+\.\d+\.\d+'$/m);
  assert.match(agentGuide, /^claude plugin install unvibe@archeonis$/m);

  mkdirSync(join(consumer, "spec"));
  writeFileSync(join(consumer, "spec/bounds.uv"), "module Bounds type Size = Restricted(Int, x => x < 5) end type provides Size end provides end module");
  writeFileSync(join(consumer, "spec/example.uv"), 'import "./bounds.uv" module Baseline requires Bounds.Size end requires type Admit(input:Int) = input belongs to Bounds.Size end type end module');
  writeFileSync(join(consumer, "alternate.uv"), "module Bounds type Size = Restricted(Int, x => x <= 5) end type provides Size end provides end module");
  writeFileSync(join(consumer, "broken.uv"), "module Broken type Missing");
  writeFileSync(join(consumer, "unresolved.uv"), "module Unresolved type Value = Missing end type end module");
  const cli = (...args) => {
    const bin = process.platform === "win32"
      ? [process.execPath, "./node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs"]
      : ["./node_modules/.bin/unvibe"];
    return spawnSync(bin[0], [...bin.slice(1), "validate", "--root", ".", ...args], { cwd: consumer, encoding: "utf8" });
  };
  const valid = cli();
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /Validated 2 specification entries/);
  const selected = cli("--entry", "spec/example.uv");
  assert.equal(selected.status, 0, selected.stderr);
  assert.match(selected.stdout, /Validated 1 specification entry/);
  for (const [path, diagnostic] of [["broken.uv", /broken\.uv:\d+:\d+: Syntax error: .*<EOF>/], ["unresolved.uv", /^unresolved\.uv:\d+:\d+: Unknown name "Missing"$/m]]) {
    const invalid = cli("--entry", path);
    assert.equal(invalid.status, 1, invalid.stdout + invalid.stderr);
    assert.match(invalid.stderr, diagnostic);
  }

  writeFileSync(join(consumer, "claim.uv"), "module Claims type Selected = 1 in Members(Int) end type end module");
  writeFileSync(join(consumer, "claim.json"), JSON.stringify({ target: "Claims.Selected", judgment: "truth",
    scope: { carrier: [["unvibe-point-v1", ["int", "1"]]], provenance: "clean consumer fixture" } }));
  const semantics = cli("--semantics", "--json", "--entry", "claim.uv");
  assert.equal(semantics.status, 0, semantics.stderr);
  assert.equal(JSON.parse(semantics.stdout).phase, "formation");
  const verification = spawnSync(process.execPath, ["./node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs", "verify", "--entry", "claim.uv", "--request", "claim.json"], { cwd: consumer, encoding: "utf8" });
  assert.equal(verification.status, 0, verification.stdout + verification.stderr);
  assert.equal(JSON.parse(verification.stdout).status, "verified");

  writeFileSync(join(consumer, "consumer.test.mjs"), `
    import assert from "node:assert/strict";
    import { readFileSync, writeFileSync } from "node:fs";
    import { fileURLToPath } from "node:url";
    import { test } from "node:test";
    import { challenge, check, CheckError, buildVerificationPlan, createPointOracle, OracleError, findDeclaration, readSpecificationFingerprint } from "@archeonis/unvibe-verification";
    import { bindOxlint } from "@archeonis/unvibe-verification/oxlint";
    import { compileDeclaration, loadSpecification, unit, variantPoint, validateProject, parseSpecification, parseSpecificationFile, SpecificationSyntaxError } from "@archeonis/unvibe-language";
    test("installed point oracle rejects a captured refuted premise", async () => {
      const specification = "captured.uv";
      const source = \`module Captured
        type Chain=recursive X . sum End:Unit, Next:X end sum end type
        type Count(n:Chain):point Restricted(Int,i=>i>0) = match n
          case End then 0 end case case Next(tail) then 1+Count(tail) end case end match end type
        type Capture(n:Chain)=Quote(Restricted(Int,i=>i=Count(n))) end type
        type Identity(q:U₀,i:El(q)):point El(q)=i end type
      end module\`;
      writeFileSync(specification, source);
      const spec = await loadSpecification({projectRoot:process.cwd(),specification});
      const formed = compileDeclaration(spec, '["Captured","Capture"]');
      assert.equal(formed.kind,"formed");
      const quote = formed.point([variantPoint("Next",variantPoint("End",unit))]);
      assert.equal(quote.kind,"point");
      const oracle = await createPointOracle({specification,declaration:["Captured","Identity"]});
      assert.throws(() => oracle.judge([quote.value,1n],1n), error => error instanceof OracleError && error.details?.diagnostic.kind === "incomplete");
      writeFileSync(specification, source.replace("case End then 0", "case End then 1"));
      const original = compileDeclaration(await loadSpecification({projectRoot:process.cwd(),specification}), '["Captured","Capture"]');
      assert.equal(original.kind,"formed");
      const old = original.point([variantPoint("Next",variantPoint("End",unit))]);
      assert.equal(old.kind,"point");
      writeFileSync(specification, source.replaceAll("Count(","NewCount("));
      const revised = await createPointOracle({specification,declaration:["Captured","Identity"]});
      assert.throws(() => revised.judge([old.value,2n],2n), error => error instanceof OracleError &&
        error.details?.diagnostic.kind === "incomplete" && /Stale point annotation prerequisite/.test(error.message));
    });
    const specification = "spec/example.uv";
    const definition = { specification, target: "Admit", method: "regression", regressionId: "LIMIT-5", oracle: "independent-model", scope: { input: 5 } };
    const mismatch = (stage) => (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "mismatch", stage, expected: false, observed: true });
      return true;
    };
    const observations = (accept) => ({
      expected: () => false,
      specification: ({ spec, targetAst }) => {
        assert.equal(targetAst.kind, "type");
        assert.equal(targetAst.name.name, "Admit");
        assert.equal(targetAst.body.kind, "binary");
        assert.equal(targetAst.body.operator, "belongs to");
        const oracle = compileDeclaration(spec, findDeclaration(spec, ["Bounds", "Size"]).id);
        assert.equal(oracle.kind, "formed");
        const result = oracle.member([], 5n);
        assert.equal(result.kind, "membership");
        return result.member;
      },
      actual: () => accept(5),
    });
    test("public exports, CLI graph, assertion callback and independent oracle", async () => {
      assert.equal(typeof parseSpecification, "function");
      assert.equal(typeof bindOxlint, "function");
      const modelUrl = new URL(import.meta.resolve("@archeonis/unvibe-verification/model"));
      assert.match(readFileSync(modelUrl, "utf8"), /export async function modelBasedTest/);
      assert.match(import.meta.resolve("@archeonis/unvibe-verification/property"), /dist\\/property\\.js$/);
      assert.deepEqual((await buildVerificationPlan()).obligations, []);
      const publicApi=await import('@archeonis/unvibe-verification');
      for(const retired of ['createObligationWorkflow','createAutoWorkflow','defineRefinementProject','scaffoldPropertyTest','scanVerificationAnnotations']) {
        assert.ok(!Object.hasOwn(publicApi,retired),retired);
      }
      const grammar = (packageName) => readFileSync(new URL(import.meta.resolve(packageName + "/Unvibe.g4")));
      assert.deepEqual(grammar("@archeonis/unvibe-verification"), grammar("@archeonis/unvibe-language"));
      const grammarFile = new URL(import.meta.resolve("@archeonis/unvibe-language/Unvibe.g4"));
      for (const removed of ["stdlib/source.uv", "stdlib/architecture.uv", "stdlib/quality.uv", "examples/component.uv", "examples/quality.uv"]) {
        const path = new URL(import.meta.resolve("@archeonis/unvibe-language/" + removed));
        assert.throws(() => readFileSync(path), { code: "ENOENT" });
      }
      const coreExample = new URL(import.meta.resolve("@archeonis/unvibe-language/examples/core.uv"));
      const semantics = new URL(import.meta.resolve("@archeonis/unvibe-language/reference/semantics.md"));
      assert.ok(readFileSync(semantics, "utf8").includes("The extension does not identify a language revision."));
      assert.match(readFileSync(grammarFile, "utf8"), /^grammar Unvibe;/);
      assert.ok(parseSpecification(readFileSync(coreExample, "utf8"), "core.uv").declarations.some(({ kind }) => kind === "type"));
      const coreGraph = await parseSpecificationFile(fileURLToPath(coreExample), { projectRoot: fileURLToPath(new URL("../", coreExample)) });
      assert.ok(coreGraph.files.some(({ path, ast }) => path === "stdlib/refinement.uv" && ast.modules.some(({ name }) => name.name === "Refinement")));
      assert.deepEqual(readFileSync("node_modules/@archeonis/unvibe-agents/skills/unvibe-specification/references/Unvibe.g4"), grammar("@archeonis/unvibe-language"));
      const example = new URL(import.meta.resolve("@archeonis/unvibe-language/examples/handshake.uv"));
      const library = new URL(import.meta.resolve("@archeonis/unvibe-language/stdlib/session.uv"));
      assert.match(readFileSync(library, "utf8"), /^module Session$/m);
      const bundled = await validateProject({ projectRoot: fileURLToPath(new URL("../", example)), entries: ["examples/handshake.uv"] });
      assert.ok(bundled.files.some(({ path }) => path === "stdlib/session.uv"));
      const spec = await validateProject({ entries: [specification] });
      const declaration = findDeclaration(spec, "Admit");
      let checked = false;
      await check(definition, ({ target }) => { assert.deepEqual(target, declaration); checked = true; });
      assert.equal(checked, true);
      await check(definition, observations((value) => value < 5));
    });
    test("installed check blocks a stale review after an imported file changes", async () => {
      const reviewedSpecificationFingerprint = await readSpecificationFingerprint(definition);
      await check({ ...definition, reviewedSpecificationFingerprint }, ({ target }) => assert.equal(target.name, "Admit"));
      const path = "spec/bounds.uv";
      const baseline = readFileSync(path, "utf8");
      writeFileSync(path, readFileSync("alternate.uv", "utf8"));
      try {
        await assert.rejects(check({ ...definition, reviewedSpecificationFingerprint }, () => assert.fail("stale check executed")), (error) => {
          assert.ok(error instanceof CheckError);
          assert.equal(error.failure.stage, "freshness");
          assert.equal(error.failure.reviewedFingerprint, reviewedSpecificationFingerprint);
          assert.notEqual(error.failure.currentFingerprint, reviewedSpecificationFingerprint);
          return true;
        });
      } finally {
        writeFileSync(path, baseline);
      }
    });
    test("installed source-derived oracle checks selected truth observations", async () => {
      assert.match(readFileSync("node_modules/@archeonis/unvibe-language/SEMANTICS.md", "utf8"), /Executable Unvibe subset/);
      await check({ ...definition, oracleOrigin: "interpreted", claimId: "admission" }, ({ spec, target }) => {
        const oracle = compileDeclaration(spec, target.id);
        assert.equal(oracle.kind, "formed");
        assert.deepEqual(oracle.truth([4n]), { kind: "truth", value: true });
        assert.deepEqual(oracle.truth([5n]), { kind: "truth", value: false });
      });
    });
    test("installed check reports the module selected from an explicit root", async () => {
      const reports = [];
      await check({ ...definition, specification: ["spec/bounds.uv", specification], entry: specification,
        target: { module: ["Baseline"] } }, ({ target }) => assert.equal(target.kind, "module"),
        { onReport: (report) => reports.push(report) });
      assert.deepEqual(reports, [{ entry: specification, targetId: '["Baseline"]', method: "regression",
        regressionId: "LIMIT-5", oracle: "independent-model", scope: { input: 5 }, outcome: { kind: "passed" } }]);
    });
    test("installed challenge distinguishes the boundary alternate explicitly", async () => {
      const opts = observations(() => assert.fail("challenge must not run a realization"));
      const result = await challenge(definition, { project: opts.specification, expected: opts.expected,
        alternate: { replaces: "spec/bounds.uv", file: "alternate.uv" } });
      assert.deepEqual(result, { kind: "compared", entry: specification, targetId: '["Baseline","Admit"]',
        changed: true, baselineMatches: true, alternateMatches: false, distinguishes: true });
    });
    test("broken canonical input fails before execution; off-by-one fails at actual comparison", async () => {
      let called = false;
      await assert.rejects(check({ ...definition, specification: "broken.uv" }, () => { called = true; }), (error) => {
        assert.ok(error instanceof CheckError);
        assert.deepEqual(error.failure, { kind: "setup", stage: "load" });
        assert.ok(error.cause instanceof SpecificationSyntaxError);
        assert.match(error.cause.message, /broken\\.uv:\\d+:\\d+: Syntax error: .*<EOF>/);
        return true;
      });
      assert.equal(called, false);
      await assert.rejects(check(definition, observations((value) => value <= 5)), mismatch("actual"));
    });
  `);
  const childEnv = { ...process.env };
  // Node's test runner otherwise detects its inherited worker context and skips nested CLI tests.
  delete childEnv.NODE_TEST_CONTEXT;

  const skills = join(consumer, "node_modules/@archeonis/unvibe-agents/skills");
  const extractExample = (path, language) => {
    const contents = readFileSync(join(skills, path), "utf8");
    const [, example] = contents.match(new RegExp("^```" + language + "\\n([\\s\\S]+?)^```$", "m")) ?? [];
    assert.ok(example, `Missing ${language} example in ${path}`);
    return example;
  };
  mkdirSync(join(consumer, "src"));
  mkdirSync(join(consumer, "tests"));
  writeFileSync(join(consumer, "spec/domain.uv"), "module Domain type Percentage = Restricted(Int, x => x >= 0 and x <= 100) end type end module");
  writeFileSync(join(consumer, "src/percentage.ts"), "export const isPercentage = (x: number) => Number.isInteger(x) && x >= 0 && x <= 100;");
  writeFileSync(join(consumer, "tests/documentation.test.ts"), extractExample("unvibe-verification/references/verification-api.md", "ts"));
  writeFileSync(join(consumer, "documentation.mjs"), extractExample("unvibe-specification/references/tooling.md", "js"));
  for (const [args, expected] of [
    [["documentation.mjs"], null],
    [["--test", "--test-reporter=tap", "tests/documentation.test.ts"], /^# pass 1$/m],
  ]) {
    const run = spawnSync(process.execPath, args, { cwd: consumer, encoding: "utf8", env: childEnv });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    if (expected) assert.match(run.stdout, expected);
  }
  const result = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "consumer.test.mjs"], {
    cwd: consumer, encoding: "utf8", env: childEnv,
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^# pass 7$/m, result.stdout + result.stderr);

  const unified=(...args)=>spawnSync(process.execPath,["./node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs","verify","--json",...args],{
    cwd:consumer,encoding:"utf8",env:childEnv,
  });
  const empty=unified("--list");
  assert.equal(empty.status,0,empty.stdout+empty.stderr);
  assert.deepEqual(JSON.parse(empty.stdout).obligations,[]);

  // Type-check and compile a consumer against only the installed declarations.
  const tsc = new URL("../node_modules/typescript/bin/tsc", import.meta.url);
  writeFileSync(join(consumer, "withdraw.mts"), `
    import type { Point } from "@archeonis/unvibe-language";
    import type { VerificationResult } from "@archeonis/unvibe-verification";
    import type { modelBasedTest } from "@archeonis/unvibe-verification/model";
    import type { propertyTest } from "@archeonis/unvibe-verification/property";
    import type { bindOxlint } from "@archeonis/unvibe-verification/oxlint";
    export type PublicSurface = [Point, VerificationResult, typeof modelBasedTest, typeof propertyTest, typeof bindOxlint];
    export async function withdraw(balance: bigint, amount: bigint): Promise<bigint> { return balance - amount; }
    export function withdrawSync(balance: bigint, amount: bigint): bigint { return balance - amount; }
    export function wrong(balance: bigint, amount: bigint): bigint { return balance + amount; }
    export function malformed(): string { return "not a bigint"; }
    export function fault(): symbol { return Symbol("untransportable result"); }
  `);
  const pinnedModel='import "./refinement.uv" module Demo requires Refinement.* end requires type Step = product balance:Int,amount:Int,result:balance-amount end product end type type Observation = product balance:Int,amount:Int,result:Int end product end type type Observations=Set(Observation) end type end module';
  writeFileSync(join(consumer,"pinned.uv"),pinnedModel);
  for(const name of ["refinement","collection","relation"]) cpSync(join(consumer,`node_modules/@archeonis/unvibe-language/stdlib/${name}.uv`),join(consumer,`${name}.uv`));
  writeFileSync(join(consumer, "fixture-runtime.mts"), `
    import assert from "node:assert/strict";
    import {createHash} from "node:crypto";
    import {readFile} from "node:fs/promises";
    import {writeFileSync} from "node:fs";
    import {join} from "node:path";
    import {createUnvibe, nodeBuildDigest, RecordPoint, recordPoint, setPoint,
      type VerificationPolicy, type RefinementDeclaration, type VerificationRequest, type CoverageAuthority} from "@archeonis/unvibe-verification";
    export default async function fixtureRuntime({projectRoot}:{projectRoot:string}) {
      const file = async (path: string) => ({path, digest: createHash("sha256").update(await readFile(join(projectRoot,path))).digest("hex")});
      const files = { source:[await file("withdraw.mts")], output:[await file("build/withdraw.mjs")], targets:Object.fromEntries(["withdraw","withdrawSync","wrong","malformed","fault"].map((target)=>[target,"build/withdraw.mjs"])) };
      const artifact = { locator:"withdraw.mts", revision:"fixture", contentDigest:nodeBuildDigest(files) };
      const adapter = { id:"fixture", digest:"withdraw-v1", target:"withdraw" };
      const policy: VerificationPolicy = { digest:"sample-v1", verifierId:"uv", verifierDigest:"fixture", acceptedArtifactAdapters:Object.keys(files.targets).map((target)=>({...adapter,target})), requiredCoverage:"sample", allowScopedProof:false };
      const completePolicy: VerificationPolicy = {...policy, digest:"complete-v1", requiredCoverage:"complete", allowScopedProof:true};
      const requiredInput = recordPoint({balance:8n,amount:3n});
      const authority: CoverageAuthority = { id:"singleton-fixture", digest:"withdrawal-domain-v1", analyze: () => ({ inputs:[requiredInput], outcomes:{kind:"deterministic"}, justification:"Independently fixed singleton and deterministic pure withdrawal" }) };
      const runtime = createUnvibe({node:{mode:"trusted-local",builds:[{...files,root:projectRoot,artifact}],adapters:[{
        ...adapter, arguments: (input) => {
          assert.ok(input instanceof RecordPoint);
          return [input.fields.balance,input.fields.amount];
        }, observe(input,outcome,context) {
          writeFileSync(join(projectRoot,"adapter-ran"),"observed");
          assert.ok(input instanceof RecordPoint);
          assert.equal(context.artifact.contentDigest, artifact.contentDigest);
          assert.equal(outcome.kind,"returned");
          assert.ok(typeof outcome.value === "bigint" || typeof outcome.value === "string");
          return recordPoint({...input.fields,result:outcome.value});
        },
      }]},policies:[{policy},{policy:completePolicy,coverage:authority}]});
      const loaded = await runtime.load({projectRoot,specification:"pinned.uv"});
      assert.equal(loaded.status,"loaded");
      const model=loaded.model.digest, ref=(name: string)=>({model,symbol:{module:"Demo",name},arguments:[]});
      const declaration = {id:"withdraw",abstract:{kind:"model",descriptor:ref("Step")},concrete:{kind:"artifact",descriptor:ref("Observation"),artifact,adapter},
        claim:{model,family:{module:"Refinement",name:"ActualIncluded"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"},{kind:"evidence-point",slot:"actual"}]},
        evidenceSlots:[{name:"actual",origin:"observation",type:ref("Observations")}] } satisfies RefinementDeclaration;
      return {runtime,refinements:[{declaration,request:{policy,plan:{kind:"sample",inputs:[requiredInput]}}},
        {declaration:{...declaration,id:"complete-withdraw"},request:{policy:completePolicy,plan:{kind:"complete-finite",inputs:[requiredInput],scope:{carrier:setPoint([requiredInput]),provenance:"fixture singleton"}}}},
        ...([["sync","withdrawSync"],["refuted","wrong"],["incomplete","withdrawSync"],["invalid","malformed"],["fault","fault"]] as const).map(([id,target])=>({
          declaration:{...declaration,id,concrete:{...declaration.concrete,adapter:{...adapter,target}}},
          request:{policy,plan:{kind:"sample" as const,inputs:id==="incomplete" ? [] : [requiredInput]}},
        }))] as {declaration:RefinementDeclaration;request:VerificationRequest}[]};
    }
  `);
  writeFileSync(join(consumer,"refinement-library.mts"), `
    import assert from "node:assert/strict";
    import factory from "./fixture-runtime.mjs";
    import {verificationJSON,RecordPoint,type VerificationResult} from "@archeonis/unvibe-verification";
    import {RecordPoint as LanguageRecord} from "@archeonis/unvibe-language";
    assert.equal(RecordPoint,LanguageRecord,"Duplicate Language runtime in installed consumer");
    await assert.rejects(import("@archeonis/"+"unvibe-check"), {code:"ERR_MODULE_NOT_FOUND"});
    const context={projectRoot:process.cwd()};
    const {runtime,refinements}=await factory(context);
    const results=[];
    for (const {declaration,request} of refinements) {
      const outcome: VerificationResult = await runtime.verify(runtime.refinement(declaration),request);
      const result=verificationJSON(outcome);
      if (["withdraw","complete-withdraw","sync"].includes(declaration.id)) {
        const observation = outcome.evidence?.observations[0];
        assert.ok(observation && "concrete" in observation && observation.concrete instanceof RecordPoint);
        assert.equal(observation.concrete.fields.result, 5n);
      }
      if (declaration.id === "refuted") {
        assert.ok(outcome.status === "refuted" && outcome.counterexample instanceof RecordPoint);
        assert.equal(outcome.counterexample.fields.result,11n);
      }
      if (declaration.id === "invalid") {
        assert.equal(outcome.status,"invalid");
        assert.match(outcome.reason,/slot descriptor/);
      }
      if (declaration.id === "fault") assert.equal(outcome.evidence?.observations[0].kind,"execution-fault");
      results.push(result);
    }
    console.log(JSON.stringify(results));
  `);
  const typeRoots = new URL("../node_modules/@types", import.meta.url);
  const compiled = spawnSync(process.execPath, [fileURLToPath(tsc), "--module", "nodenext", "--target", "esnext", "--strict", "--skipLibCheck",
    "--typeRoots", fileURLToPath(typeRoots), "--types", "node", "--outDir", "build", "withdraw.mts", "fixture-runtime.mts", "refinement-library.mts"],
    { cwd: consumer, encoding: "utf8" });
  assert.equal(compiled.status, 0, compiled.stdout + compiled.stderr);
  mkdirSync(join(consumer,"refinements"));
  writeFileSync(join(consumer,"refinements/pinned.refinement.mts"),`
    import factory from "../build/fixture-runtime.mjs";
    import {pinnedArtifact, refinement, source, specification} from "@archeonis/unvibe-verification";
    const {runtime,refinements}=await factory({projectRoot:process.cwd()});
    export default Object.fromEntries(refinements.map(({declaration,request})=>[declaration.id,refinement(
      specification('../pinned.uv').claim('Refinement.ActualIncluded'),source('../withdraw.mts',{kind:'pinned',export:declaration.concrete.adapter.target}),
      {verifiers:{run:pinnedArtifact({runtime,registration:runtime.refinement(declaration),request})}})]));
  `);
  const inventory=unified("--list");
  assert.equal(inventory.status,0,inventory.stdout+inventory.stderr);
  assert.ok(JSON.parse(inventory.stdout).obligations.every(({checks})=>checks[0].freshness==="not-run"));
  assert.throws(() => readFileSync(join(consumer,"adapter-ran")), {code:"ENOENT"});
  const verdictCases = [["withdraw","not-falsified"],["complete-withdraw","verified"],["sync","not-falsified"],
    ["refuted","refuted"],["incomplete","incomplete"],["invalid","invalid"],["fault","execution-fault"]];
  const cliReports = verdictCases.map(([id,status]) => {
    const result=unified("--obligation",id);
    assert.equal(result.status,status === "verified" ? 0 : 1,result.stdout+result.stderr);
    const {result:check}=JSON.parse(result.stdout).obligations[0].checks[0];
    assert.equal(check.detail.status,status,id);
    return check.detail;
  });
  assert.equal(readFileSync(join(consumer,"adapter-ran"),"utf8"),"observed");
  assert.equal(cliReports[1].strength,"scoped");
  assert.equal(cliReports[1].coverage.basis,"exhaustive-input-and-outcome");
  const throughLibrary=spawnSync(process.execPath,["build/refinement-library.mjs"],{cwd:consumer,encoding:"utf8"});
  assert.equal(throughLibrary.status,0,throughLibrary.stdout+throughLibrary.stderr);
  assert.deepEqual(cliReports,JSON.parse(throughLibrary.stdout));

  writeFileSync(join(consumer,"subject.ts"),"export const increment=(n:bigint)=>n+1n;\n");
  writeFileSync(join(consumer,"derived.uv"),`module Derived
    type Inc(n:Int):point Int = n+1 end type
    type Edges:point product kind:String,from:String,forbidden:String end product =
      record kind:"forbid-dependency",from:"subject.ts",forbidden:"unselected/**" end record end type
    type Lint:point product kind:String,construct:String end product = record kind:"forbid-construct",construct:"debugger" end record end type
  end module`);
  writeFileSync(join(consumer,"refinements/derived.refinement.ts"),`
    import {resolve} from 'node:path';
    import {refinement,source,specification} from '@archeonis/unvibe-verification';
    import {examples} from '@archeonis/unvibe-verification/examples';
    import {properties} from '@archeonis/unvibe-verification/property';
    import {archunit} from '@archeonis/unvibe-verification/archunit';
    import {oxlint} from '@archeonis/unvibe-verification/oxlint';
    import {modelBased} from '@archeonis/unvibe-verification/model';
    import {llmJudge} from '@archeonis/unvibe-verification/judge';
    import {piJudge} from '@archeonis/unvibe-verification/pi-judge';
    if (![modelBased,llmJudge,piJudge].every((adapter)=>typeof adapter === 'function')) throw Error('Missing installed adapter export');
    const spec=specification('../derived.uv');
    export default {
      point:refinement(spec.claim('Derived.Inc'),source('../subject.ts',{kind:'executable',export:'increment'}),{verifiers:{examples:examples({cases:[{name:'increment two',args:[2n]}]}),properties:properties({runs:3})}}),
      architecture:refinement(spec.claim('Derived.Edges'),source('../subject.ts'),{verifiers:{run:archunit()}}),
      lint:refinement(spec.claim('Derived.Lint'),source('../subject.ts'),{verifiers:{run:oxlint({executable:resolve('node_modules/.bin/oxlint')})}}),
    };
  `);
  const binding=["--binding","refinements/derived.refinement.ts"];
  const runDerived=unified(...binding);
  assert.equal(runDerived.status,0,runDerived.stdout+runDerived.stderr);
  const installed=JSON.parse(runDerived.stdout);
  assert.deepEqual(installed.obligations.flatMap(({checks})=>checks.map(({result})=>result.basis)).sort(),["empirical","empirical","static","static"]);
  writeFileSync(join(consumer,"subject.ts"),"debugger; export const increment=(n:bigint)=>n+1n;\n");
  const lintViolation=unified(...binding,"--obligation","lint");
  assert.equal(lintViolation.status,1,lintViolation.stdout+lintViolation.stderr);
  const observed=JSON.parse(lintViolation.stdout).obligations[0].checks[0].result;
  assert.deepEqual(observed.detail.diagnostics.map(({file,rule})=>[file,rule]),[["subject.ts","no-debugger"]]);
  mkdirSync(join(consumer,"unselected"));
  writeFileSync(join(consumer,"unselected/amount.ts"),"export const amount=1n;");
  writeFileSync(join(consumer,"subject.ts"),"import {amount} from './unselected/amount.ts'; export const increment=(n:bigint)=>n+amount;\n");
  const omitted=unified(...binding,"--obligation","architecture");
  assert.equal(omitted.status,1,omitted.stdout+omitted.stderr);
  assert.equal(JSON.parse(omitted.stdout).obligations[0].checks[0].result.verdict,"inconclusive");
  const derivedPath=join(consumer,"refinements/derived.refinement.ts");
  writeFileSync(derivedPath,readFileSync(derivedPath,"utf8").replace("source('../subject.ts'),{verifiers:{run:archunit()}})",
    "source('../{subject,unselected/amount}.ts'),{verifiers:{run:archunit()}})"));
  const forbidden=unified(...binding,"--obligation","architecture");
  assert.equal(forbidden.status,1,forbidden.stdout+forbidden.stderr);
  assert.deepEqual(JSON.parse(forbidden.stdout).obligations[0].checks[0].result.detail.violations,[["subject.ts","unselected/amount.ts"]]);

  // The shared observation paths, exercised from the installed packages with only a specification, a binding and an implementation: a CLI session,
  // the lint policy adapter, compiler facts and a call session. Optional tools (Oxlint, a compiler) are the ones installed explicitly above.
  const compilerRoot = ["node_modules/typescript", "node_modules/archunit/node_modules/typescript"].map((path) => join(consumer, path))
    .find((path) => { try { return Number(JSON.parse(readFileSync(join(path, "package.json"), "utf8")).version.split(".")[0]) < 7; } catch { return false; } });
  assert.ok(compilerRoot, "A compiler with a program API is installed with ArchUnitTS");
  mkdirSync(join(consumer, "shared"));
  writeFileSync(join(consumer, "shared/tool.mjs"), "import { mkdirSync, writeFileSync } from 'node:fs';\nconst [command, name] = process.argv.slice(2);\nif (command !== 'make') process.exit(2);\nmkdirSync(name);\nwriteFileSync(name + '/index.txt', 'hello');\n");
  writeFileSync(join(consumer, "shared/impl.mjs"), "export const check = (value) => { if (value === 'bad') throw new Error('rejected: ' + value); };\n");
  writeFileSync(join(consumer, "shared/shared.uv"), `module Shared
    type Made: point product status: Int, paths: Set(String) end product = record status: 0, paths: set["index.txt"] end record end type
    type LintCase = product requirement: String, source: String, expect: List(Int) end product end type
    type lintCases: point Set(LintCase) = set[
      record requirement: "NO-DEBUGGER", source: "debugger;\\nconst a = 1;\\n", expect: [1] end record,
      record requirement: "NO-DEBUGGER", source: "const a = 1;\\n", expect: [] end record] end type
    type Diagnosed(c: LintCase): point List(Int) = c.expect end type
    type Spec = product value: String end product end type
    type specs: point Set(Spec) = set[record value: "good" end record, record value: "bad" end record] end type
    type files(s: Spec): point Map(String, String) = map
      "tsconfig.json" -> "{\\"compilerOptions\\":{\\"module\\":\\"NodeNext\\",\\"moduleResolution\\":\\"NodeNext\\",\\"strict\\":true,\\"noEmit\\":true,\\"types\\":[]},\\"include\\":[\\"app/**/*.ts\\"]}",
      "app/use.ts" -> "export const v = '" ++ s.value ++ "';\\n" end map end type
    type Program(s: Spec): point Set(String) = set["app/use.ts"] end type
    type Outcome(s: Spec): point product outcome: String, classes: Set(String) end product =
      record outcome: if s.value = "bad" then "threw" else "returned", classes: set[if s.value = "bad" then "rejected" else "accepted"] end record end type
  end module`);
  writeFileSync(join(consumer, "refinements/shared.refinement.ts"), `
    import { resolve } from 'node:path';
    import { refinement, source, specification } from '@archeonis/unvibe-verification';
    import { examples } from '@archeonis/unvibe-verification/examples';
    import { cliSession } from '@archeonis/unvibe-verification/cli-session';
    import { lintObserver } from '@archeonis/unvibe-verification/oxlint-policy';
    import { callSession, typescriptFacts } from '@archeonis/unvibe-verification/typescript';
    const spec = specification('../shared/shared.uv');
    const tool = source('../shared/tool.mjs'), implementation = source('../shared/impl.mjs');
    const typescript = ${JSON.stringify(compilerRoot)};
    const domain = { domain: 'Shared.specs' };
    export default {
      cli: refinement(spec.claim('Shared.Made'), tool, { verifiers: { cases: examples({ cases: [{ name: 'make', args: [] }],
        observe: cliSession({ id: 'tool', version: '1', runtime: 'node', steps: [{ args: ['make', 'out'] }], result: { record: { status: { exit: 0 }, paths: { tree: { under: 'out' } } } } }) }) } }),
      lint: refinement(spec.claim('Shared.Diagnosed'), implementation, { verifiers: { cases: examples({ cases: { domain: 'Shared.lintCases' },
        observe: lintObserver({ id: 'lint', executable: resolve('node_modules/.bin/oxlint'), requirements: { 'NO-DEBUGGER': { rule: 'no-debugger' } } }) }) } }),
      program: refinement(spec.claim('Shared.Program'), implementation, { verifiers: { cases: examples({ cases: domain,
        observe: typescriptFacts({ id: 'program', version: '1', files: { declaration: 'Shared.files' }, typescript, query: { programFiles: {} } }) }) } }),
      call: refinement(spec.claim('Shared.Outcome'), implementation, { verifiers: { cases: examples({ cases: domain,
        observe: callSession({ id: 'call', version: '1', files: { declaration: 'Shared.files' }, typescript, classes: [{ name: 'rejected', pattern: 'rejected' }],
          steps: [{ call: 'check', args: [{ field: [0, 'value'] }] }] }) }) } }),
    };
  `);
  const shared = ["--binding", "refinements/shared.refinement.ts"];
  const sharedRun = unified(...shared);
  assert.equal(sharedRun.status, 0, sharedRun.stdout + sharedRun.stderr);
  const sharedChecks = JSON.parse(sharedRun.stdout).obligations;
  assert.deepEqual(sharedChecks.map(({ key }) => key).sort(), ["call", "cli", "lint", "program"]);
  assert.ok(sharedChecks.every(({ checks }) => checks.every(({ result }) => result.verdict === "passed")), sharedRun.stdout);
  // A real implementation that deviates is refuted by the specification's expectation, not by a project-local verifier.
  writeFileSync(join(consumer, "shared/impl.mjs"), "export const check = () => {};\n");
  const deviating = unified(...shared, "--obligation", "call");
  assert.equal(deviating.status, 1, deviating.stdout + deviating.stderr);
  assert.equal(JSON.parse(deviating.stdout).obligations[0].checks[0].result.verdict, "refuted");
  writeFileSync(join(consumer, "shared/tool.mjs"), "import { mkdirSync, writeFileSync } from 'node:fs';\nconst [command, name] = process.argv.slice(2);\nif (command !== 'make') process.exit(2);\nmkdirSync(name);\nwriteFileSync(name + '/other.txt', 'hello');\n");
  const deviatingTool = unified(...shared, "--obligation", "cli");
  assert.equal(deviatingTool.status, 1, deviatingTool.stdout + deviatingTool.stderr);
  assert.equal(JSON.parse(deviatingTool.stdout).obligations[0].checks[0].result.verdict, "refuted");
  // Nothing but the three kinds of project files exists for this verification: no verifier modules and no generated tests.
  assert.deepEqual(readdirSync(join(consumer, "shared")).sort(), ["impl.mjs", "shared.uv", "tool.mjs"]);

  // Materialize a second installed copy beneath Verification, as in a wrongly deduplicated install.
  const nestedScopes = join(consumer, "node_modules/@archeonis/unvibe-verification/node_modules/@archeonis");
  mkdirSync(nestedScopes, {recursive:true});
  try {
    cpSync(join(consumer,"node_modules/@archeonis/unvibe-language"),join(nestedScopes,"unvibe-language"),{recursive:true});
    const duplicate = spawnSync(process.execPath,["build/refinement-library.mjs"],{cwd:consumer,encoding:"utf8"});
    assert.equal(duplicate.status,1,duplicate.stdout+duplicate.stderr);
    assert.match(duplicate.stderr,/Duplicate Language runtime in installed consumer/);
    // Foreign points are not silently admitted as canonical points by the nested runtime.
    const crossRuntime = spawnSync(process.execPath,["--input-type=module","--eval", `
      import assert from "node:assert/strict";
      import {recordPoint} from "@archeonis/unvibe-language";
      import {encodePoint} from "@archeonis/unvibe-verification";
      assert.throws(() => encodePoint(recordPoint({example: 1n})), /Expected a canonical Unvibe point/);
    `],{cwd:consumer,encoding:"utf8"});
    assert.equal(crossRuntime.status,0,crossRuntime.stdout+crossRuntime.stderr);
  } finally { rmSync(join(nestedScopes,"unvibe-language"),{recursive:true,force:true}); }

  const demo = join(consumer, "unvibe-demo");
  mkdirSync(demo);
  for (const directory of ["examples", "tests"]) {
    cpSync(join(consumer, "node_modules/@archeonis/unvibe-verification", directory), join(demo, directory), { recursive: true });
  }
  // The documented demo has an extra development dependency; keep it separate from the tarball install.
  npm(demo, "install", "--prefix", demo, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-save", "fast-check@4.11.0");
  const examples = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/examples.test.ts", "tests/challenge.test.ts"], {
    cwd: demo, encoding: "utf8", env: childEnv,
  });
  assert.equal(examples.status, 0, examples.stdout + examples.stderr);
  assert.match(examples.stdout, /^# pass 8$/m, examples.stdout + examples.stderr);
});
