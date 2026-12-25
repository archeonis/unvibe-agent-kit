import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { pluginRegistry } from "../../src/refinement/plugin-registry.ts";

async function install(t: TestContext, manifest: unknown, source: string) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-plugin-contract-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  const pkg = join(root, "node_modules/test-plugin");
  await mkdir(pkg, { recursive: true });
  await writeFile(join(root, "package.json"), JSON.stringify({ unvibe: { plugins: ["test-plugin"] } }));
  await writeFile(join(pkg, "package.json"), JSON.stringify({
    name: "test-plugin", version: "1.0.0", exports: { "./unvibe-plugin.json": "./unvibe-plugin.json" },
  }));
  await writeFile(join(pkg, "unvibe-plugin.json"), JSON.stringify(manifest));
  await writeFile(join(pkg, "plugin.mjs"), source);
  return pluginRegistry(root);
}

test("a single v5 plugin binds observation, model checking, sampling and generation by ID", async (t) => {
  const manifest = { apiVersion: 5, entry: "plugin.mjs", capabilities: [
    { kind: "observation", id: "observe", type: "Fixture.Node" },
    { kind: "model-check", id: "verify", claims: ["truth"], scopes: ["finite"] },
    { kind: "sampling", id: "sample", protocol: "fast-check", families: ["pbt"] },
    { kind: "generation", id: "generate" },
  ] };
  const registry = await install(t, manifest, `
    export default {
      observations: { observe: { observe: () => ({ status: "complete", rows: [] }) } },
      modelChecks: { verify: { engine: { name: "backend", version: "1" }, check: () => ({ status: "unsupported" }) } },
      samplers: { sample: { sample: (family) => ({ __version: family }) } },
      generators: { generate: { generate: () => ({ artifacts: [] }) } },
    };
  `);
  const observation = (await registry.observationByType("Fixture.Node", false)).capability;
  assert.ok(observation);
  const observed = await (await observation.load()).run({ kind: "observation", request: {} as never, host: {} as never });
  assert.deepEqual(observed, { kind: "observation", batch: { status: "complete", rows: [] } });
  const model = await registry.modelCheck("truth", "finite");
  assert.ok(model);
  const checker = await model.load();
  assert.equal(checker.engine?.version, "1");
  const checked = await checker.run({ kind: "model-check", capability: "verify", request: {} as never, host: {} as never });
  assert.deepEqual(checked, { kind: "model-check", result: { status: "unsupported" } });
  const sampling = await registry.sampling("pbt");
  assert.ok(sampling);
  const sampled = await (await sampling.load()).run({ kind: "sampling", capability: "sample", family: "pbt" });
  assert.deepEqual(sampled, { kind: "sampling", protocol: "fast-check", runtime: { __version: "pbt" } });
  const generator = (await registry.generators()).find(({ id }) => id === "generate");
  assert.ok(generator);
  assert.deepEqual(await (await generator.load()).generate({} as never), { artifacts: [] });
});

for (const [source, reason] of [
  ['{ generators: {} }', /Missing generators capability declared/u],
  ['{ generators: { declared: { generate() {} }, extra: { generate() {} } } }', /Unexpected or invalid generators capability extra/u],
  ['{ observations: { declared: { observe() {} } } }', /Unexpected or invalid observations capability declared/u],
] as const) test(`rejects invalid manifest binding ${reason.source}`, async (t) => {
  const registry = await install(t, { apiVersion: 5, entry: "plugin.mjs", capabilities: [
    { kind: "generation", id: "declared" },
  ] }, `export default ${source};`);
  const generator = (await registry.generators()).find(({ id }) => id === "declared");
  assert.ok(generator);
  await assert.rejects(generator.load(), reason);
});
