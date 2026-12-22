import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const pkg = fileURLToPath(new URL("../packages/agents/", import.meta.url));
const metadata = JSON.parse(await readFile(join(pkg, "package.json"), "utf8"));
const archive = join(pkg, "dist", `unvibe-codex-${metadata.version}.zip`);
const unzip = (...args) => execFileSync("unzip", args);
const entry = path => unzip("-p", archive, path);

async function files(dir) {
  const entries = await readdir(join(pkg, dir), { withFileTypes: true });
  return (await Promise.all(entries.map(item => {
    const path = `${dir}/${item.name}`;
    return item.isDirectory() ? files(path) : [path];
  }))).flat();
}

test("Codex ZIP is a local marketplace containing only the plugin and its companion roles", async () => {
  unzip("-tq", archive);
  const sourceFiles = new Map([
    ...["plugin.json", "LICENSE", "README.md", ...await files("skills")].map(path => [path, path]),
  ]);
  const roles = JSON.parse(await readFile(join(pkg, "agent-definitions/manifest.json"), "utf8"));
  for (const role of Object.keys(roles)) {
    sourceFiles.set(`agents/${role}.toml`, `runtime/codex/agents/${role}.toml`);
  }
  const catalog = ".agents/plugins/marketplace.json";
  const paths = unzip("-Z1", archive).toString().trimEnd().split("\n").filter(path => !path.endsWith("/"));
  assert.deepEqual(paths.sort(), [...sourceFiles.keys(), catalog].sort());
  for (const [path, source] of sourceFiles) assert.deepEqual(entry(path), await readFile(join(pkg, source)), path);

  const plugin = JSON.parse(entry("plugin.json"));
  assert.equal(plugin.name, "unvibe");
  assert.equal(plugin.version, metadata.version);
  const marketplace = JSON.parse(entry(catalog));
  assert.equal(marketplace.name, "archeonis-unvibe");
  assert.equal(marketplace.plugins.length, 1);
  assert.equal(marketplace.plugins[0].name, plugin.name);
  assert.deepEqual(marketplace.plugins[0].source, { source: "local", path: "./" });
});

test("ChatGPT upload ZIP contains a single portable plugin and no Codex marketplace or roles", async () => {
  const upload = join(pkg, "dist", `unvibe-chatgpt-${metadata.version}.zip`);
  unzip("-tq", upload);
  const paths = unzip("-Z1", upload).toString().trimEnd().split("\n");
  const expected = ["plugin.json", "LICENSE", ...await files("skills")];
  assert.deepEqual(paths.sort(), expected.sort());
  for (const path of expected) {
    assert.deepEqual(unzip("-p", upload, path), await readFile(join(pkg, path)), path);
  }
});
