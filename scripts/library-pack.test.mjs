import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("install the public packages and validate and check canonical entries in a clean consumer", (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "unvibe-pack-check-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const packs = join(scratch, "packs");
  const consumer = join(scratch, "consumer");
  const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd });
  mkdirSync(packs);
  npm(new URL("..", import.meta.url), "pack", "--offline", "--ignore-scripts", "--pack-destination", packs,
    "-w", "@archeonis/unvibe-language", "-w", "@archeonis/unvibe-check", "-w", "@archeonis/unvibe-agents", "-w", "@archeonis/unvibe-cli");

  const archives = readdirSync(packs);
  assert.equal(archives.length, 4);
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"unvibe-pack-consumer","private":true,"type":"module"}');
  const parser = process.env.PACK_CHECK_ANTLR_TARBALL;
  const localParser = parser ? [resolve(process.env.INIT_CWD ?? process.cwd(), parser), "--cache", join(scratch, "empty-cache")] : [];
  npm(consumer, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--save-dev",
    ...archives.map((name) => join(packs, name)), ...localParser);
  const lock = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
  for (const name of ["@archeonis/unvibe-check", "@archeonis/unvibe-language", "@archeonis/unvibe-agents", "@archeonis/unvibe-cli"]) {
    const installed = lock.packages[`node_modules/${name}`];
    assert.match(installed.resolved, /^file:.*\.tgz$/);
    assert.ok(installed.integrity);
  }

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

  writeFileSync(join(consumer, "consumer.test.mjs"), `
    import assert from "node:assert/strict";
    import { readFileSync, writeFileSync } from "node:fs";
    import { fileURLToPath } from "node:url";
    import { test } from "node:test";
    import { challenge, check, CheckError, createObligationWorkflow, findDeclaration, readSpecificationFingerprint } from "@archeonis/unvibe-check";
    import { bindOxlint } from "@archeonis/unvibe-check/oxlint";
    import { compileV8Declaration, validateProject, parseSpecification, parseSpecificationFile, SpecificationSyntaxError } from "@archeonis/unvibe-language";
    const specification = "spec/example.uv";
    const definition = { specification, target: "Admit", method: "regression", regressionId: "LIMIT-5", oracle: "independent-model", scope: { input: 5 } };
    const mismatch = (stage) => (error) => {
      assert.ok(error instanceof CheckError);
      assert.deepEqual(error.failure, { kind: "mismatch", stage, expected: false, observed: true });
      return true;
    };
    const leaves = (node) => node.kind === "token" ? [node.text] : node.children.flatMap(leaves);
    const observations = (accept) => ({
      expected: () => false,
      specification: ({ spec, target }) => {
        assert.deepEqual(leaves(target.syntax), ["type", "Admit", "(", "input", ":", "Int", ")", "=", "input", "belongs", "to", "Bounds", ".", "Size", "end", "type"]);
        const oracle = compileV8Declaration(spec, findDeclaration(spec, ["Bounds", "Size"]).id);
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
      assert.match(import.meta.resolve("@archeonis/unvibe-check/property"), /dist\\/property\\.js$/);
      const workflow = createObligationWorkflow({ relations: [] });
      assert.deepEqual(workflow.list(), []);
      assert.deepEqual(await workflow.status(), { inventoryChanged: true, obligations: [], uncovered: [] });
      const grammar = (packageName) => readFileSync(new URL(import.meta.resolve(packageName + "/Unvibe.g4")));
      assert.deepEqual(grammar("@archeonis/unvibe-check"), grammar("@archeonis/unvibe-language"));
      const v8Grammar = new URL(import.meta.resolve("@archeonis/unvibe-language/Unvibe.g4"));
      const v8Example = new URL(import.meta.resolve("@archeonis/unvibe-language/examples/core.uv"));
      assert.throws(() => import.meta.resolve("@archeonis/unvibe-language/v8/examples/core.uv"), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
      const semantics = new URL(import.meta.resolve("@archeonis/unvibe-language/reference/semantics.md"));
      assert.ok(readFileSync(semantics, "utf8").includes("The extension does not identify a language revision."));
      assert.match(readFileSync(v8Grammar, "utf8"), /^grammar Unvibe_v8;/);
      assert.ok(parseSpecification(readFileSync(v8Example, "utf8"), "core.uv").declarations.some(({ kind }) => kind === "type"));
      const v8Graph = await parseSpecificationFile(fileURLToPath(v8Example), { projectRoot: fileURLToPath(new URL("../", v8Example)) });
      assert.ok(v8Graph.files.some(({ path, ast }) => path === "stdlib/refinement.uv" && ast.modules.some(({ name }) => name.name === "Refinement")));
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
    test("installed source-derived oracle checks selected v8 truth observations", async () => {
      assert.match(readFileSync("node_modules/@archeonis/unvibe-language/SEMANTICS.md", "utf8"), /Executable Unvibe 8 subset/);
      await check({ ...definition, oracleOrigin: "interpreted", claimId: "admission" }, ({ spec, target }) => {
        const oracle = compileV8Declaration(spec, target.id);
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
  writeFileSync(join(consumer, "tests/documentation.test.ts"), extractExample("unvibe-verification/references/check-api.md", "ts"));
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
  assert.match(result.stdout, /^# pass 6$/m, result.stdout + result.stderr);

  writeFileSync(join(consumer, "spec/observation.test.mjs"), 'import { test } from "node:test"; test("admits value", () => {});');
  writeFileSync(join(consumer, "obligations.config.mjs"), `
    import { bindNodeTest, createObligationWorkflow } from "@archeonis/unvibe-check";
    export default createObligationWorkflow({ projectRoot: "spec", relations: [{
      id: "example", relation: "Correspondence", subject: ["example.uv"], reference: ["bounds.uv"],
      obligations: [{ id: "admission", statement: "Inputs correspond", bindings: [bindNodeTest({ id: "example-observer", file: "observation.test.mjs", tests: ["admits value"] })] }],
    }] });
  `);
  const obligationCommand = (command, ...flags) => spawnSync(process.execPath, [process.env.npm_execpath, "exec", "--offline", "--", "unvibe", "obligations", command, ...flags], {
    cwd: consumer, encoding: "utf8", env: childEnv,
  });
  const listed = obligationCommand("list");
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /admission: example-observer/);
  const json = obligationCommand("list", "--json");
  assert.equal(json.status, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout)[0].id, "example");
  const pending = obligationCommand("status");
  assert.equal(pending.status, 1, pending.stdout + pending.stderr);
  assert.match(pending.stdout, /changed or missing/);
  assert.throws(() => readFileSync(join(consumer, "spec/proof-obligations.lock")), { code: "ENOENT" });
  const evaluated = obligationCommand("evaluate");
  assert.equal(evaluated.status, 0, evaluated.stderr);
  assert.match(evaluated.stdout, /example-observer: passed; not reviewed/);
  assert.match(readFileSync(join(consumer, "spec/proof-obligations.lock"), "utf8"), /"outcome": "passed"/);
  const reviewed = obligationCommand("review", "example", "admission", "example-observer");
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(obligationCommand("status").status, 0);

  const demo = join(consumer, "unvibe-demo");
  mkdirSync(demo);
  for (const directory of ["examples", "tests"]) {
    cpSync(join(consumer, "node_modules/@archeonis/unvibe-check", directory), join(demo, directory), { recursive: true });
  }
  // The documented demo has an extra development dependency; keep it separate from the tarball install.
  npm(demo, "install", "--prefix", demo, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-save", "fast-check@4.11.0");
  const examples = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/examples.test.ts", "tests/challenge.test.ts"], {
    cwd: demo, encoding: "utf8", env: childEnv,
  });
  assert.equal(examples.status, 0, examples.stdout + examples.stderr);
  assert.match(examples.stdout, /^# pass 8$/m, examples.stdout + examples.stderr);
});
