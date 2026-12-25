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
  await config({ generate: [
    { generator: "docs.markdown", output: "docs" },
    { generator: "typescript.sut", output: "src" },
  ] });
  assert.equal(run("generate", "--check").status, 1);
  assert.equal(run("generate", "--dry-run").status, 0);
  assert.deepEqual((await readdir(root)).sort(), ["package.json", "spec"]);
  const result = run("generate");
  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(join(root, "docs/Next.md"), "utf8"), /IsSuccessor/u);
  const contract = join(root, "src/contracts/Next.IsSuccessor.ts");
  const scaffold = join(root, "src/implementations/Next.IsSuccessor.ts");
  const generated = await readFile(contract);
  await writeFile(scaffold, "// edited implementation\n");
  assert.equal(run("generate", "--check").status, 0);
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
});
