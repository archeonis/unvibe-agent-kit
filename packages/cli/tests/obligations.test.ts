import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/unvibe.mjs", import.meta.url));
const workflow = `
  const status = { inventoryChanged: false, obligations: [{ relationId: "r", obligationId: "o", assessment: "corroborated", bindings: [] }] };
  export default { list: () => [], status: async () => status, evaluate: async () => status.obligations, review: async () => status.obligations };
`;

test("obligations commands load exactly one TypeScript or JavaScript configuration", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "unvibe-cli-config-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, "obligations", ...args], { cwd, encoding: "utf8" });
  assert.match(run("status").stderr, /Missing obligations\.config/);
  await writeFile(join(cwd, "obligations.config.ts"), `const x: string = "typed"; ${workflow}`);
  const ok = run("status");
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Corroborated: o/);
  await writeFile(join(cwd, "obligations.config.mjs"), workflow);
  const ambiguous = run("status");
  assert.equal(ambiguous.status, 2);
  assert.match(ambiguous.stderr, /Ambiguous obligations configuration/);
});
