import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const cbdPackage = join(projectRoot, 'packages', 'cbd');
export const cli = join(cbdPackage, 'tools', 'cbd.ts');

export function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'scaffold-cbd-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

export function command(cwd: string, executable: string, args: readonly string[]) {
  const result = spawnSync(executable, args, { cwd, encoding: 'utf8', timeout: 30_000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  assert.notEqual(result.status, null, result.stderr);
  return result;
}

export function run(cwd: string, ...args: readonly string[]) {
  return command(cwd, process.execPath, [cli, 'scaffold', ...args]);
}

export function forEachCase<Value>(cases: readonly Value[], verify: (value: Value) => void) {
  cases.forEach(verify);
}

export function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8'));
}
