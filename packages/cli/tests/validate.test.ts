import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { validateProject } from "@archeonis/unvibe-language";

const cli = fileURLToPath(new URL("../bin/unvibe.mjs", import.meta.url));

test("validate selects all canonical paths in deterministic order without granting visibility", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-validate-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, "validate", "--root", root, ...args], { encoding: "utf8" });
  assert.match(run().stderr, /spec:1:1: Cannot discover/);
  await mkdir(join(root, "spec", "nested"), { recursive: true });
  assert.match(run().stderr, /spec:1:1: No specification entries selected/);
  await assert.rejects(validateProject({ projectRoot: root, entries: [] }), /No specification entries selected/);
  const a = "spec/a.uv";
  const z = "spec/nested/z.uv";
  await writeFile(join(root, z), "module Z type T = Int end type provides T end provides end module");
  await writeFile(join(root, "spec/ignored.unvibe"), "not valid Unvibe source");
  await writeFile(join(root, a), "module A type AType = Z.T end type end module");
  const parsed = spawnSync(process.execPath, [cli, "parse", join(root, a)], { encoding: "utf8" });
  assert.equal(parsed.status, 0, parsed.stderr);
  assert.match(parsed.stdout, /syntax only/);
  const invalid = run();
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /spec\/a\.uv:1:\d+:/);
  await writeFile(join(root, a), 'import "./nested/z.uv" module A requires Z.T end requires type AType = Z.T end type end module');
  assert.deepEqual((await validateProject({ projectRoot: root })).entries, [a, z]);
  assert.deepEqual((await validateProject({ projectRoot: root, entries: [z, a] })).entries, [a, z]);
  const all = run();
  assert.equal(all.status, 0, all.stderr);
  assert.equal(all.stdout, "Validated 2 specification entries (syntax, linkage and structural checks only).\n");
  assert.equal(run().stdout, all.stdout);
  await writeFile(join(root, a), 'import Z.* module A requires Z.T end requires type AType = Z.T end type end module');
  assert.equal(run("--entry", a).status, 1);
  assert.equal(run("--entry", a, "--module-source", `Z=${z}`).status, 0);
  await writeFile(join(root, a), 'import "./nested/z.uv" module A requires Z.T end requires type AType = Z.T end type end module');
  assert.match(run("--entry", "spec/absent.uv").stderr, /Cannot locate specification/);

  await writeFile(join(root, z), "module Z end record");
  const badSyntax = run();
  assert.equal(badSyntax.status, 1);
  assert.match(badSyntax.stderr, /spec\/nested\/z\.uv:1:\d+: Syntax error/);
});


test("formation JSON separates invalid definitions from evaluation and reports dependency locations", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-semantics-cli-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const run = () => spawnSync(process.execPath, [cli, "validate", "--semantics", "--json", "--root", root, "--entry", "main.uv"], { encoding: "utf8" });
  await writeFile(join(root, "main.uv"), `import "base.uv" module M requires B.Value end requires type Use: point Int = B.Value end type end module`);
  await writeFile(join(root, "base.uv"), `module B provides Value end provides type Value: point Int = map 0->1 end map[9] end type end module`);
  const success = run();
  assert.equal(success.status, 0, success.stderr);
  assert.deepEqual(JSON.parse(success.stdout), { phase: "formation", status: "formed", entries: ["main.uv"], formed: 2, diagnostics: [] });
  await writeFile(join(root, "base.uv"), `module B provides Value end provides type Value: point Int = Bool+1 end type end module`);
  const failure = run();
  assert.equal(failure.status, 1);
  const result = JSON.parse(failure.stdout);
  assert.equal(result.phase, "formation");
  assert.equal(result.status, "diagnostics");
  const propagated = result.diagnostics.find(({ declarationId }: { declarationId: string }) => declarationId === '["M","Use"]');
  assert.equal(propagated.diagnostic.kind, "invalid-model");
  assert.equal(propagated.diagnostic.span.file, "base.uv");
  await writeFile(join(root, "base.uv"), "module Broken");
  const syntax = run();
  assert.equal(syntax.status, 1);
  assert.equal(JSON.parse(syntax.stdout).phase, "syntax");
});
