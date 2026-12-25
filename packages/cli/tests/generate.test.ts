import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/unvibe.mjs", import.meta.url));
const fixtures = new URL("./fixtures/generation/", import.meta.url);
async function project(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-generate-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "spec"));
  return {
    root,
    run: (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 30_000 }),
    config: (unvibe: unknown) => writeFile(join(root, "package.json"), JSON.stringify({ unvibe })),
  };
}

for (const [mode, refinement] of [["operation", "Next.IsSuccessor"], ["behavior", "Counter.ImplementationRefines"], ["traces", "Counter.Model"]]) {
  test(`generate --sut preserves the ${mode} contract and needs no package configuration`, async (t) => {
    const {root, run} = await project(t);
    const entry = "spec/model.uv";
    await cp(new URL(`${mode}.uv`, fixtures), join(root, entry));
    const expected = await readFile(new URL(`${mode}.expected.txt`, fixtures), "utf8");
    for (const args of [["generate", "--sut", refinement], ["generate-sut", "--refinement", refinement]]) {
      const result = run(...args, "--entry", entry);
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assert.equal(result.stdout, expected);
    }
    const invalid = run("generate", "--sut", refinement, "--entry", entry, "--check");
    assert.ifError(invalid.error);
    assert.equal(invalid.status, 2);
    assert.match(invalid.stderr, /--sut.*--check/u);
    assert.equal(invalid.stdout, "");
  });
}

test("built-in generators plan without writing and preserve an edited implementation", async (t) => {
  const {root, run, config} = await project(t);
  await cp(new URL("operation.uv", fixtures), join(root, "spec/next.uv"));
  await writeFile(join(root, "support.uv"), "module Support type Unused = Int end type end module");
  const entry = join(root, "spec/next.uv");
  await writeFile(entry, `import "../support.uv"\n${await readFile(entry, "utf8")}`);
  await config({ generate: [
    { generator: "docs.markdown", output: "docs" },
    { generator: "typescript.sut", output: "src" },
  ] });
  assert.equal(run("generate", "--check").status, 1);
  assert.equal(run("generate", "--dry-run").status, 0);
  assert.deepEqual((await readdir(root)).sort(), ["package.json", "spec", "support.uv"]);
  const result = run("generate");
  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(join(root, "docs/Next.md"), "utf8"), /IsSuccessor/u);
  const contract = join(root, "src/contracts/Next.IsSuccessor.ts");
  const scaffold = join(root, "src/implementations/Next.IsSuccessor.ts");
  const generated = await readFile(contract);
  assert.deepEqual((await readdir(join(root, "docs"))).sort(), ["Next.md", "index.md"]);
  await writeFile(scaffold, "// edited implementation\n");
  assert.equal(run("generate", "--check").status, 0);
  await writeFile(contract, "// stale\n");
  assert.equal(run("generate", "--check").status, 1);
  assert.equal(await readFile(contract, "utf8"), "// stale\n");
  assert.equal(run("generate").status, 0);
  assert.deepEqual(await readFile(contract), generated);
  assert.equal(await readFile(scaffold, "utf8"), "// edited implementation\n");
});

test("unsafe paths and colliding targets prevent writes to even the first target", async (t) => {
  const {root, run, config} = await project(t);
  await writeFile(join(root, "spec/model.uv"), "module Sample type Value = Int end type end module");
  const first = { generator: "docs.markdown", output: "docs" };
  assert.equal(run("generate", "--list").status, 0);
  await config({ generate: [first, { ...first, options: { variant: true } }] });
  const collision = run("generate");
  assert.ifError(collision.error);
  assert.equal(collision.status, 2);
  assert.match(collision.stderr, /collision.*docs\//iu);
  assert.deepEqual((await readdir(root)).sort(), ["package.json", "spec"]);
  await symlink(join(root, "spec"), join(root, "linked"), "dir");
  await config({ generate: [first, { ...first, output: "linked" }] });
  const linked = run("generate");
  assert.ifError(linked.error);
  assert.equal(linked.status, 2);
  assert.match(linked.stderr, /symbolic link.*linked/iu);
  assert.deepEqual(await readdir(join(root, "spec")), ["model.uv"]);
  assert.deepEqual((await readdir(root)).sort(), ["linked", "package.json", "spec"]);
  const outside = await mkdtemp(join(tmpdir(), "unvibe-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await symlink(outside, join(root, "external"), "dir");
  await config({ generate: [first, { ...first, output: "external" }] });
  const external = run("generate");
  assert.ifError(external.error);
  assert.equal(external.status, 2);
  assert.match(external.stderr, /symbolic link.*external/iu);
  assert.deepEqual(await readdir(outside), []);
  assert.deepEqual((await readdir(root)).sort(), ["external", "linked", "package.json", "spec"]);

});

test("external v5 generator setup is lazy and a late failure leaves earlier outputs unwritten", async (t) => {
  const {root, run, config} = await project(t);
  const pkg = join(root, "node_modules/example-generator");
  await mkdir(pkg, { recursive: true });
  await writeFile(join(root, "spec/sample.uv"), "module Sample type Value = Int end type end module");
  await writeFile(join(pkg, "package.json"), JSON.stringify({
    name: "example-generator", version: "1.0.0", exports: { "./unvibe-plugin.json": "./unvibe-plugin.json" },
  }));
  await writeFile(join(pkg, "unvibe-plugin.json"), JSON.stringify({
    apiVersion: 5, entry: "plugin.mjs", capabilities: [{ kind: "generation", id: "example.output" }],
  }));
  await writeFile(join(pkg, "plugin.mjs"), `
    import { writeFileSync } from "node:fs";
    writeFileSync("imported", "");
    export function createPlugin(settings) {
      return { generators: { "example.output": {
        generate({ options }) {
          return options.fail ? { artifacts: [], diagnostics: [{ severity: "error", message: "requested failure" }] }
            : { artifacts: [{ path: "output.txt", mode: "overwrite", content: settings.text }] };
        }
      } } };
    }
  `);
  await writeFile(join(root, "setup.mjs"), `
    import { writeFileSync } from "node:fs";
    writeFileSync("setup-ran", "");
    export default { text: "from setup" };
  `);
  await config({
    plugins: [{ package: "example-generator", setup: "setup.mjs" }],
    generate: [
      { generator: "docs.markdown", output: "docs" },
      { generator: "example.output", output: "output", options: { fail: true } },
    ],
  });
  const list = run("generate", "--list");
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /example\.output/u);
  assert.deepEqual((await readdir(root)).sort(), ["node_modules", "package.json", "setup.mjs", "spec"]);
  const failed = run("generate");
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /requested failure/u);
  assert.deepEqual((await readdir(root)).sort(), ["imported", "node_modules", "package.json", "setup-ran", "setup.mjs", "spec"]);
  await config({
    plugins: [{ package: "example-generator", setup: "setup.mjs" }],
    generate: [{ generator: "example.output", output: "output" }],
  });
  const result = run("generate");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(await readFile(join(root, "output/output.txt"), "utf8"), "from setup");
});
