import { runSharedSutScopeScenario } from "./shared-sut-scope-scenario.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import lsp from "vscode-languageserver/node.js";
import { auditVerifierDistribution } from "./check-verifier-boundary.mjs";
import { consumerTools, consumerTypeScriptVersion, consumerWorkspaces, pluginWorkspaces } from "./pack-consumer-inputs.mjs";
import { runEvidencePluginScenario, runExecutionBindingScenario } from "./runtime-plugin-scenarios.mjs";
import { runTypeScriptPolicyScenario } from "./typescript-policy-scenario.mjs";
import { runStaticPluginScenario } from "./static-plugin-scenario.mjs";
import { runSamplingScenario } from "./sampling-scenario.mjs";
import { runConcreteCounterScenario, runExhaustiveTraceScenario } from "./concrete-counter-scenario.mjs";
import { runSutSessionScenario } from "./sut-session-scenario.mjs";
import { runManifestlessCounterScenario } from "./manifestless-counter-scenario.mjs";
import { runSamplingCoverageScenario } from "./sampling-coverage-scenario.mjs";
import { runConcreteOperationScenario } from "./concrete-operation-scenario.mjs";
import { runSharedPaths } from "./shared-paths-scenario.mjs";

test("install the public packages and validate and check canonical entries in a clean consumer", async (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "unvibe-pack-check-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const packs = join(scratch, "packs");
  const consumer = join(scratch, "consumer");
  const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd });
  mkdirSync(packs);
  npm(new URL("..", import.meta.url), "pack", "--offline", "--ignore-scripts", "--pack-destination", packs,
    ...consumerWorkspaces, ...pluginWorkspaces);

  const archives = readdirSync(packs);
  assert.equal(archives.length, (consumerWorkspaces.length + pluginWorkspaces.length) / 2);
  const baseArchives = archives.filter((name) => !name.startsWith("archeonis-unvibe-plugin-") || name.startsWith("archeonis-unvibe-plugin-api-"));
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"unvibe-pack-consumer","private":true,"type":"module"}');
  const parser = process.env.PACK_CHECK_ANTLR_TARBALL;
  const localParser = parser ? [resolve(process.env.INIT_CWD ?? process.cwd(), parser)] : [];
  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    ...baseArchives.map((name) => join(packs, name)), ...localParser);
  const baseLock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const tool of [...pluginWorkspaces.filter((value) => value !== "-w"), ...consumerTools.map((spec) => spec.slice(0, spec.lastIndexOf("@"))), "@earendil-works/pi-coding-agent", "pure-rand", "typescript"]) {
    assert.ok(!Object.keys(baseLock.packages).some((path) => path === `node_modules/${tool}` || path.endsWith(`/node_modules/${tool}`)),
      `Core consumer unexpectedly installs ${tool}`);
  }
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    const assert = (await import("node:assert/strict")).default;
    await assert.rejects(import('@archeonis/unvibe-plugin-api'), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
    const kernel = await import('@archeonis/unvibe-kernel');
    const { buildVerificationPlan, generate, verify, validate } = kernel;
    assert.equal(kernel.runModelCheck, undefined);
    for (const entry of [generate, verify, validate]) assert.equal(typeof entry, "function");
    await import('@archeonis/unvibe-kernel/examples');
    const { cliObserver } = await import('@archeonis/unvibe-kernel/cli-observer');
    if (typeof cliObserver !== 'function') throw Error('Expected the standalone CLI observer');
    if (typeof (await import('@archeonis/unvibe-kernel/cli-session')).cliSession !== 'function') throw Error('Expected the CLI session adapter');
    if (typeof (await import('@archeonis/unvibe-kernel/typescript')).typescriptFacts !== 'function') throw Error('Expected the TypeScript facts adapter');
    if ((await buildVerificationPlan()).obligations.length) throw Error('Expected an empty plan');
  `], { cwd: consumer });

  const generatedRoot = join(consumer, "generated-consumer");
  mkdirSync(join(generatedRoot, "spec"), { recursive: true });
  cpSync(new URL("../packages/cli/tests/fixtures/generation/operation.uv", import.meta.url), join(generatedRoot, "spec/model.uv"));
  writeFileSync(join(generatedRoot, "package.json"), JSON.stringify({ unvibe: { generate: [
    { generator: "docs.markdown", output: "docs" },
    { generator: "typescript.sut", output: "src" },
  ] } }));
  const generate = (...args) => spawnSync(process.execPath, [
    join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs"), "generate", ...args,
  ], { cwd: generatedRoot, encoding: "utf8" });
  const generated = generate();
  assert.equal(generated.status, 0, generated.stdout + generated.stderr);
  assert.match(readFileSync(join(generatedRoot, "docs/Next.md"), "utf8"), /IsSuccessor/u);
  assert.match(readFileSync(join(generatedRoot, "src/implementations/Next.IsSuccessor.ts"), "utf8"), /export default sut/u);
  const generatedCheck = generate("--check");
  assert.equal(generatedCheck.status, 0, generatedCheck.stdout + generatedCheck.stderr);

  const neutral = join(consumer, "neutral");
  mkdirSync(join(neutral, "refinements"), { recursive: true });
  writeFileSync(join(neutral, "main.uv"), "module Neutral type Inc(n:Int):point Int = n+1 end type end module");
  writeFileSync(join(neutral, "subject.mjs"), "export const inc = (n) => n + 1n;");
  writeFileSync(join(neutral, "refinements/neutral.refinement.ts"), `
    import { refinement, source, specification } from "@archeonis/unvibe-kernel";
    import { examples } from "@archeonis/unvibe-kernel/examples";
    export default { inc: refinement(specification("../main.uv").claim("Neutral.Inc"),
      source("../subject.mjs", { kind: "executable", export: "inc" }), { verifiers: { run: examples([[2n]]) } }) };
  `);
  const neutralRun = spawnSync(process.execPath, [
    join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs"), "verify", "--root", neutral, "--json",
  ], { cwd: neutral, encoding: "utf8" });
  assert.equal(neutralRun.status, 0, neutralRun.stdout + neutralRun.stderr);
  assert.equal(JSON.parse(neutralRun.stdout).obligations[0].checks[0].result.verdict, "passed");
  writeFileSync(join(neutral, "refinements/sampling.refinement.ts"), `
    import { refinement, source, specification } from "@archeonis/unvibe-kernel";
    import { properties } from "@archeonis/unvibe-kernel/property";
    export default { sample: refinement(specification("../main.uv").claim("Neutral.Inc"),
      source("../subject.mjs", { kind: "executable", export: "inc" }), { verifiers: { run: properties() } }) };
  `);
  const samplingWithoutPlugin = spawnSync(process.execPath, [
    join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs"), "verify", "--root", neutral, "--json", "--obligation", "sample",
  ], { cwd: neutral, encoding: "utf8" });
  assert.equal(samplingWithoutPlugin.status, 1, samplingWithoutPlugin.stdout + samplingWithoutPlugin.stderr);
  const unconfiguredSampler = JSON.parse(samplingWithoutPlugin.stdout).obligations[0].checks[0].result;
  assert.equal(unconfiguredSampler.verdict, "inconclusive");
  assert.match(unconfiguredSampler.reason, /No compatible sampler/);
  // Keep the remaining consumer scenarios scoped to their own fixtures.
  rmSync(neutral, { recursive: true, force: true });

  const sampler = archives.find((name) => name.startsWith("archeonis-unvibe-plugin-fast-check-"));
  assert.ok(sampler, "Expected the optional fast-check plugin tarball");
  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    join(packs, sampler), ...consumerTools.filter((tool) => !tool.startsWith("fast-check@")), ...localParser);
  const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const name of ["@archeonis/unvibe-kernel", "@archeonis/unvibe-language", "@archeonis/unvibe-agents", "@archeonis/unvibe-cli", "@archeonis/unvibe-sut-api"]) {
    const installed = lock.packages[`node_modules/${name}`];
    assert.match(installed.resolved, /^file:.*\.tgz$/);
    assert.ok(installed.integrity);
  }

  assert.ok(!Object.hasOwn(lock.packages, "node_modules/@archeonis/" + "unvibe-check"));
  const installedLanguage = Object.keys(lock.packages).filter((path) => path.endsWith("node_modules/@archeonis/unvibe-language"));
  assert.deepEqual(installedLanguage, ["node_modules/@archeonis/unvibe-language"]);
  assert.ok(archives.every((name) => !name.startsWith("archeonis-unvibe-" + "check-")));

  for (const name of ["kernel", "cli", "agents", "language"]) {
    const manifest = JSON.parse(readFileSync(join(consumer, `node_modules/@archeonis/unvibe-${name}/package.json`), "utf8"));
    // GitHub Packages does not serve peerDependenciesMeta, so a declared optional peer would be installed with the package.
    assert.equal(manifest.peerDependencies, undefined, `${name} declares peer dependencies`);
    assert.equal(manifest.peerDependenciesMeta, undefined, `${name} declares peer dependency metadata`);
  }
  auditVerifierDistribution(join(consumer,"node_modules/@archeonis/unvibe-kernel/dist"));
  const skillsDir=join(consumer,"node_modules/@archeonis/unvibe-agents/skills");
  for(const path of readdirSync(skillsDir,{recursive:true}).filter((file)=>file.endsWith(".md"))) {
    assert.doesNotMatch(readFileSync(join(skillsDir,path),"utf8"),/unvibe (?:obligations|refinement) (?:list|status|evaluate|verify|register|review|scaffold)|recorded with `review`|reasoned obligations .* by default/u,path);
  }
  const verificationVersion = JSON.parse(readFileSync(join(consumer, "node_modules/@archeonis/unvibe-kernel/package.json"), "utf8")).version;
  const verificationGuide = readFileSync(join(skillsDir, "unvibe-verification/references/verification-api.md"), "utf8");
  assert.equal(verificationGuide.match(/workspace reference (\d+\.\d+\.\d+)\)/u)?.[1], verificationVersion);
  const languageVersion = JSON.parse(readFileSync(join(consumer, "node_modules/@archeonis/unvibe-language/package.json"), "utf8")).version;
  const toolingGuide = readFileSync(join(skillsDir, "unvibe-specification/references/tooling.md"), "utf8");
  assert.equal(toolingGuide.match(/language package version \((\d+\.\d+\.\d+)\)/u)?.[1], languageVersion);
  const agentGuide = readFileSync(join(consumer, "node_modules/@archeonis/unvibe-agents/README.md"), "utf8");
  assert.match(agentGuide, /^claude plugin marketplace add 'archeonis\/unvibe-agent-kit#(?:v\d+\.\d+\.\d+|[0-9a-f]{40})'$/m);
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

  await checkInstalledServers(consumer);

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
    import { fileURLToPath, pathToFileURL } from "node:url";
    import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import lsp from "vscode-languageserver/node.js";
    import { challenge, check, CheckError, buildVerificationPlan, createPointOracle, OracleError, findDeclaration, readSpecificationFingerprint } from "@archeonis/unvibe-kernel";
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
      const modelUrl = new URL(import.meta.resolve("@archeonis/unvibe-kernel/model"));
      assert.match(readFileSync(modelUrl, "utf8"), /export async function modelBasedTest/);
      assert.match(import.meta.resolve("@archeonis/unvibe-kernel/property"), /dist\\/property\\.js$/);
      assert.deepEqual((await buildVerificationPlan()).obligations, []);
      const publicApi=await import('@archeonis/unvibe-kernel');
      for(const retired of ['createObligationWorkflow','createAutoWorkflow','defineRefinementProject','scaffoldPropertyTest','scanVerificationAnnotations']) {
        assert.ok(!Object.hasOwn(publicApi,retired),retired);
      }
      const grammar = (packageName) => readFileSync(new URL(import.meta.resolve(packageName + "/Unvibe.g4")));
      assert.deepEqual(grammar("@archeonis/unvibe-kernel"), grammar("@archeonis/unvibe-language"));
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
    import type { VerificationResult } from "@archeonis/unvibe-kernel";
    import type { modelBasedTest } from "@archeonis/unvibe-kernel/model";
    import type { propertyTest } from "@archeonis/unvibe-kernel/property";
    export type PublicSurface = [Point, VerificationResult, typeof modelBasedTest, typeof propertyTest];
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
      type VerificationPolicy, type RefinementDeclaration, type VerificationRequest, type CoverageAuthority} from "@archeonis/unvibe-kernel";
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
    import {verificationJSON,RecordPoint,type VerificationResult} from "@archeonis/unvibe-kernel";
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
    import {pinnedArtifact, refinement, source, specification} from "@archeonis/unvibe-kernel";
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
  end module`);
  writeFileSync(join(consumer,"refinements/derived.refinement.ts"),`
    import {resolve} from 'node:path';
    import {refinement,source,specification} from '@archeonis/unvibe-kernel';
    import {examples} from '@archeonis/unvibe-kernel/examples';
    import {properties} from '@archeonis/unvibe-kernel/property';
    import {modelBased} from '@archeonis/unvibe-kernel/model';
    if (typeof modelBased !== 'function') throw Error('Missing installed adapter export');
    const spec=specification('../derived.uv');
    export default {
      point:refinement(spec.claim('Derived.Inc'),source('../subject.ts',{kind:'executable',export:'increment'}),{verifiers:{examples:examples({cases:[{name:'increment two',args:[2n]}]}),properties:properties({runs:3})}}),
    };
  `);
  const binding=["--binding","refinements/derived.refinement.ts"];
  const runDerived=unified(...binding);
  assert.equal(runDerived.status,0,runDerived.stdout+runDerived.stderr);
  const installed=JSON.parse(runDerived.stdout);
  assert.deepEqual(installed.obligations.flatMap(({checks})=>checks.map(({result})=>result.basis)).sort(),["empirical","empirical"]);

  // TypeScript is installed explicitly by the consumer.
  const typePlugin = join(generatedRoot, "node_modules/local-generator");
  mkdirSync(typePlugin, { recursive: true });
  writeFileSync(join(typePlugin, "package.json"), JSON.stringify({
    name: "local-generator", version: "1.0.0", type: "module",
    exports: { "./unvibe-plugin.json": "./unvibe-plugin.json" },
    dependencies: { "@archeonis/unvibe-plugin-api": "0.3.0" },
  }));
  writeFileSync(join(typePlugin, "unvibe-plugin.json"), JSON.stringify({
    apiVersion: 5, entry: "plugin.mjs", capabilities: [{ kind: "generation", id: "local.catalog" }],
  }));
  writeFileSync(join(typePlugin, "plugin.mts"), `
    import type { UnvibePlugin } from "@archeonis/unvibe-plugin-api";
    export default { generators: { "local.catalog": {
      generate({ modules }) {
        return { artifacts: [{ path: "catalog.txt", mode: "overwrite", content: modules.map(({ name }) => name.name).join(",") }] };
      }
    } } } satisfies UnvibePlugin;
    const invalid: UnvibePlugin = { generators: {
      // @ts-expect-error A generator must return an artifact collection.
      broken: { generate: () => 1 },
    } };
    void invalid;
  `);
  const typecheck = spawnSync(process.execPath, [
    join(consumer, "node_modules/typescript/lib/tsc.js"), "--noEmit", "--strict", "--skipLibCheck", "--module", "nodenext",
    join(typePlugin, "plugin.mts"), join(generatedRoot, "src/implementations/Next.IsSuccessor.ts"),
  ], { cwd: generatedRoot, encoding: "utf8" });
  assert.equal(typecheck.status, 0, typecheck.stdout + typecheck.stderr);
  const compiledPlugin = spawnSync(process.execPath, [
    join(consumer, "node_modules/typescript/lib/tsc.js"), "--strict", "--skipLibCheck", "--module", "nodenext",
    join(typePlugin, "plugin.mts"),
  ], { cwd: generatedRoot, encoding: "utf8" });
  assert.equal(compiledPlugin.status, 0, compiledPlugin.stdout + compiledPlugin.stderr);

  writeFileSync(join(generatedRoot, "package.json"), JSON.stringify({ unvibe: {
    plugins: ["local-generator"], generate: [{ generator: "local.catalog", output: "custom" }],
  } }));
  const custom = generate();
  assert.equal(custom.status, 0, custom.stdout + custom.stderr);
  assert.equal(readFileSync(join(generatedRoot, "custom/catalog.txt"), "utf8"), "Next");

  const compilerRoot = join(consumer, "node_modules/typescript");
  assert.equal(JSON.parse(readFileSync(join(compilerRoot,"package.json"),"utf8")).version,consumerTypeScriptVersion);
  runSharedPaths({ consumer, unified, compiler: compilerRoot });
  runSamplingScenario({ root: consumer, verify: unified, stdlib: join(consumer, "node_modules/@archeonis/unvibe-language/stdlib") });
  const counterCli = join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs");
  await runManifestlessCounterScenario({root:join(consumer,"manifestless-counter"),cli:counterCli,installedApi:true,
    compiler:join(compilerRoot,"lib/tsc.js")});
  for (const behavior of [undefined,"machine"]) {
    const root = join(consumer,behavior ?? "concrete-counter");
    runConcreteCounterScenario({root,behavior,verify:(...args)=>spawnSync(process.execPath,[
      counterCli,"verify","--json",...args,
    ],{cwd:root,encoding:"utf8",timeout:60_000})});
  }
  const traceCoverageRoot = join(consumer,"exhaustive-counter");
  mkdirSync(traceCoverageRoot);
  runExhaustiveTraceScenario(traceCoverageRoot,(...args)=>spawnSync(process.execPath,[counterCli,"verify","--json",...args],
    {cwd:traceCoverageRoot,encoding:"utf8",timeout:60_000}));
  await runSamplingCoverageScenario({root:join(consumer,"sampling-coverage"),cli:counterCli});
  await runSutSessionScenario({root:join(consumer,"sut-sessions"),cli:counterCli,installedApi:true});
  const operationRoot = join(consumer,"concrete-operation");
  await runConcreteOperationScenario({root:operationRoot,verify:(...args)=>spawnSync(process.execPath,[
    counterCli,"verify","--json",...args,
  ],{cwd:operationRoot,encoding:"utf8",timeout:30_000})});

  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund",
    ...archives.filter((name) => !baseArchives.includes(name)).map((name) => join(packs, name)), ...localParser);
  const pluginLock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const removed of ["oxlint","archunit","@archeonis/unvibe-plugin-oxlint","@archeonis/unvibe-plugin-node","@archeonis/unvibe-plugin-cli"]) {
    assert.ok(!Object.keys(pluginLock.packages).some((path) => path.endsWith(`node_modules/${removed}`)));
  }
  for (const name of pluginWorkspaces.filter((value) => value !== "-w")) {
    const installed = pluginLock.packages[`node_modules/${name}`];
    assert.match(installed.resolved, /^file:.*\.tgz$/u);
    assert.ok(installed.integrity);
  }
  const staticRoot = join(consumer, "static-observation");
  runStaticPluginScenario({ root: staticRoot, verify: (...args) => unified("--root", staticRoot, ...args) });
  const policyRoot = join(consumer,"typescript-policy");
  runTypeScriptPolicyScenario({ root: policyRoot, verify: (...args) => unified("--root",policyRoot,...args) });
  const executionRoot = join(consumer, "runtime-plugins");
  const evidenceRoot = join(consumer, "evidence-plugins");
  mkdirSync(executionRoot);
  mkdirSync(evidenceRoot);
  for (const name of ["@archeonis/unvibe-plugin-typescript", "@archeonis/unvibe-plugin-pi-judge", "@archeonis/unvibe-plugin-fast-check", "@archeonis/unvibe-plugin-alloy", "@archeonis/unvibe-plugin-tlc", "@archeonis/unvibe-plugin-z3"]) {
    const metadata = JSON.parse(readFileSync(join(consumer,"node_modules",name,"package.json"),"utf8"));
    const unvibeDependencies = Object.keys(metadata.dependencies).filter((dependency) => dependency.startsWith("@archeonis/unvibe-"));
    assert.deepEqual(unvibeDependencies, ["@archeonis/unvibe-plugin-api"], name);
  }
  const corePackage = JSON.parse(readFileSync(join(consumer,"node_modules/@archeonis/unvibe-kernel/package.json"),"utf8"));
  for (const removed of ["./judge","./pi-judge","./archunit","./oxlint","./oxlint-policy","./observation-runtime"]) {
    assert.equal(corePackage.exports[removed],undefined);
  }
  const installedCli = join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs");
  await runExecutionBindingScenario(executionRoot, installedCli);
  await runEvidencePluginScenario(evidenceRoot, installedCli);

  await runSharedSutScopeScenario({root:join(consumer,"shared-sut-scope"),cli:counterCli,installed:true,
    proofs:!!process.env.UNVIBE_ALLOY_JAR && !!process.env.UNVIBE_TLC_JAR});
  for (const helper of ["managed-evidence-scenario.mjs","runtime-evidence-comparison.mjs"]) {
    cpSync(new URL(helper,import.meta.url),join(consumer,helper));
  }
  const controlled = spawnSync(process.execPath,["--input-type=module","--eval",`
    import assert from "node:assert/strict";
    import { compareRuntimeEvidence } from "./runtime-evidence-comparison.mjs";
    const report = await compareRuntimeEvidence(process.cwd()+"/runtime-evidence",${JSON.stringify(installedCli)},
      {only:"timing",installed:true});
    assert.equal(report.findings.length,2);
  `],{cwd:consumer,encoding:"utf8",env:childEnv,timeout:180_000});
  assert.ifError(controlled.error);
  assert.equal(controlled.status,0,controlled.stdout+controlled.stderr);

  if (process.env.UNVIBE_LEAN_TOOLCHAIN) {
    for (const helper of ["lean-counter-fixture.mjs","lean-integration-scenario.mjs"]) {
      cpSync(new URL(helper,import.meta.url),join(consumer,helper));
    }
    const proof = spawnSync(process.execPath,["--input-type=module","--eval",`
      import assert from "node:assert/strict";
      import { auditInductionRouting } from "./lean-integration-scenario.mjs";
      const report = await auditInductionRouting(process.cwd()+"/checked-induction",${JSON.stringify(installedCli)},
        process.env.UNVIBE_LEAN_TOOLCHAIN);
      assert.equal(report.checked,true);
      console.log(JSON.stringify(report));
    `],{cwd:consumer,encoding:"utf8",env:childEnv,timeout:180_000});
    assert.ifError(proof.error);
    assert.equal(proof.status,0,proof.stdout+proof.stderr);
    t.diagnostic(proof.stdout.trim());
  }

  if (process.env.UNVIBE_ALLOY_JAR && process.env.UNVIBE_TLC_JAR) {
    const engines = spawnSync(process.execPath,["--test",fileURLToPath(new URL("model-check-engines.test.mjs",import.meta.url))], {
      cwd:consumer,encoding:"utf8",env:{...childEnv,UNVIBE_MODEL_PLUGIN_CONSUMER:consumer},timeout:1_800_000,
    });
    assert.ifError(engines.error);
    assert.equal(engines.status,0,engines.stdout+engines.stderr);
  }

  // Materialize a second installed copy beneath Kernel, as in a wrongly deduplicated install.
  const nestedScopes = join(consumer, "node_modules/@archeonis/unvibe-kernel/node_modules/@archeonis");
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
      import {encodePoint} from "@archeonis/unvibe-kernel";
      assert.throws(() => encodePoint(recordPoint({example: 1n})), /Expected a canonical Unvibe point/);
    `],{cwd:consumer,encoding:"utf8"});
    assert.equal(crossRuntime.status,0,crossRuntime.stdout+crossRuntime.stderr);
  } finally { rmSync(join(nestedScopes,"unvibe-language"),{recursive:true,force:true}); }

  const demo = join(consumer, "unvibe-demo");
  mkdirSync(demo);
  for (const directory of ["examples", "tests"]) {
    cpSync(join(consumer, "node_modules/@archeonis/unvibe-kernel", directory), join(demo, directory), { recursive: true });
  }
  // The documented demo has an extra development dependency; keep it separate from the tarball install.
  npm(demo, "install", "--prefix", demo, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-save", "fast-check@4.11.0");
  const examples = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/examples.test.ts", "tests/challenge.test.ts"], {
    cwd: demo, encoding: "utf8", env: childEnv,
  });
  assert.equal(examples.status, 0, examples.stdout + examples.stderr);
  assert.match(examples.stdout, /^# pass 8$/m, examples.stdout + examples.stderr);
});

async function checkInstalledServers(consumer) {
  const cli = join(consumer, "node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs");
  const child = spawn(process.execPath, [cli, "lsp"], { cwd: consumer, stdio: ["pipe", "pipe", "inherit"] });
  const exit = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  const connection = lsp.createProtocolConnection(new lsp.StreamMessageReader(child.stdout), new lsp.StreamMessageWriter(child.stdin));
  try {
    connection.listen();
    const initialized = await Promise.race([
      connection.sendRequest(lsp.InitializeRequest.type, { processId: process.pid, rootUri: pathToFileURL(consumer).href, capabilities: {} }),
      exit.then((code) => { throw new Error(`Installed LSP exited during initialization (${code})`); }),
    ]);
    assert.equal(initialized.capabilities.definitionProvider, true);
    await connection.sendNotification(lsp.InitializedNotification.type, {});
    await connection.sendRequest(lsp.ShutdownRequest.type);
    await connection.sendNotification(lsp.ExitNotification.type);
    assert.equal(await exit, 0);
  } finally {
    connection.dispose();
    if (child.exitCode === null) child.kill();
  }

  const client = new Client({ name: "unvibe-pack-test", version: "1.0.0" });
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [cli, "mcp", "--enable-obligations"], cwd: consumer }));
    const result = await client.callTool({ name: "unvibe_validate", arguments: {} });
    assert.deepEqual(result.structuredContent, { valid: true, entries: ["spec/bounds.uv", "spec/example.uv"], diagnostics: [] });
    const status = await client.callTool({ name: "unvibe_obligations_status", arguments: {} });
    assert.deepEqual(status.structuredContent, { mode: "bindings", status: "unmet", obligations: [] });
  } finally {
    await client.close();
  }
}
