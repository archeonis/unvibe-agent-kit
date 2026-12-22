import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildVerificationPlan, runVerifier } from '@archeonis/unvibe-verification';
import { projectRoot, workspace } from './cli-fixture.ts';

test('the derived scaffold verifier refutes a CLI that produces the wrong path inventory', async t => {
  const plan = await buildVerificationPlan({ projectRoot, bindingFiles: ['packages/cbd/refinements/cbd.refinement.ts'] });
  const binding = plan.obligations.find(({ key }) => key === 'paths');
  assert.ok(binding?.subject);
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'fake-cli.mjs'), `import {mkdirSync} from 'node:fs'; mkdirSync(process.argv[4]);`);
  const observed = { ...binding, subject: { ...binding.subject, files: ['fake-cli.mjs'] } };
  const result = await runVerifier(observed, binding.verifiers[0], { projectRoot: cwd });
  assert.equal(result.verdict, 'refuted');
  assert.equal(result.basis, 'empirical');
  assert.match(JSON.stringify(result.detail), /boundary\/provided\.ts/);
});

test('the named rejection verifier detects writes despite the expected failure status', async t => {
  const plan = await buildVerificationPlan({ projectRoot, bindingFiles: ['packages/cbd/refinements/cbd.refinement.ts'] });
  const binding = plan.obligations.find(({ key }) => key === 'rejectedScaffold');
  assert.ok(binding?.subject);
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'fake-cli.mjs'), `import {writeFileSync} from 'node:fs';
    if (process.argv[4] === 'occupied') writeFileSync('occupied/index.ts', 'changed');
    process.exitCode = 1;`);
  const observed = { ...binding, subject: { ...binding.subject, files: ['fake-cli.mjs'] } };
  const result = await runVerifier(observed, binding.verifiers[0], { projectRoot: cwd });
  assert.equal(result.verdict, 'refuted');
  assert.match(JSON.stringify(result.detail), /occupied-directory/);
});
