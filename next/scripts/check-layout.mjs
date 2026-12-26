import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const json = async (path) => JSON.parse(await readFile(join(root, path), "utf8"));

const rootManifest = await json("package.json");
assert.equal(rootManifest.private, true);
assert.deepEqual(rootManifest.workspaces, ["packages/*", "plugins/*"]);

const releaseNames = new Set([
  "@archeonis/unvibe-cli", "@archeonis/unvibe-plugin-api", "@archeonis/unvibe-sut-api",
]);
const manifests = new Map();
for (const area of ["packages", "plugins"]) {
  for (const entry of await readdir(join(root, area), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = join(area, entry.name);
    const manifest = await json(join(directory, "package.json"));
    assert.ok(!manifests.has(manifest.name), "Duplicate workspace " + manifest.name);
    manifests.set(manifest.name, { directory, manifest });
    assert.equal(manifest.private === true, !releaseNames.has(manifest.name), directory + " release boundary");
    if (releaseNames.has(manifest.name)) {
      assert.equal(area, "packages");
      assert.equal(manifest.publishConfig?.registry, "https://npm.pkg.github.com");
    }
  }
}

assert.deepEqual(
  [...manifests].filter(([, { manifest }]) => !manifest.private).map(([name]) => name).sort(),
  [...releaseNames].sort(),
);
const lock = await json("package-lock.json");
assert.equal(lock.name, rootManifest.name);
for (const [name, { directory, manifest }] of manifests) {
  assert.deepEqual(lock.packages["node_modules/" + name], { resolved: directory, link: true }, name + " local workspace link");
  assert.equal(lock.packages[directory]?.version, manifest.version, name + " locked version");
  for (const [dependency, version] of Object.entries(manifest.dependencies ?? {})) {
    const local = manifests.get(dependency);
    if (!local) continue;
    assert.equal(version, local.manifest.version, name + " depends on a different local version");
    if (!manifest.private) {
      assert.ok(releaseNames.has(dependency), name + " ships a runtime reference to private workspace " + dependency);
    }
  }
}
assert.deepEqual(manifests.get("@archeonis/unvibe-cli").manifest.files, ["bin/", "dist/"]);
for (const name of ["@archeonis/unvibe-plugin-api", "@archeonis/unvibe-sut-api"]) {
  assert.deepEqual(manifests.get(name).manifest.files, ["dist/"]);
}
console.log("Isolated successor workspace verified; the CLI and two APIs are the only release targets.");
