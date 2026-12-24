import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

// Keep this in sync with .github/ci-test-inventory.md and the npm runners.
const manifests = new Map([
  ['package.json', ['test', 'test:acceptance', 'test:pack', 'test:pack:codex', 'test:scenarios']],
  ['packages/agents/package.json', []],
  ['packages/cli/package.json', ['test']],
  ['packages/language/package.json', ['test']],
  ['packages/plugin-alloy/package.json', []],
  ['packages/plugin-api/package.json', []],
  ['packages/plugin-fast-check/package.json', []],
  ['packages/plugin-pi-judge/package.json', ['test']],
  ['packages/plugin-tlc/package.json', []],
  ['packages/plugin-typescript/package.json', []],
  ['packages/verification/package.json', ['test']],
]);
const suites = [
  '.github/scripts/test-merge.sh',
  'evals/scenarios.test.mjs',
  'packages/cli/tests/concrete-refinement.test.ts',
  'packages/cli/tests/validate.test.ts',
  'packages/cli/tests/verify.test.ts',
  'packages/language/tests/**/*.test.ts',
  'packages/plugin-pi-judge/tests/*.test.ts',
  'packages/verification/tests/**/*.test.ts',
  'scripts/codex-pack.test.mjs',
  'scripts/library-pack.test.mjs',
  'scripts/model-check-engines.test.mjs',
];
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
// Keep checking every script when the SUT API workspace lands in the next integration.
const sutApiManifest = 'packages/sut-api/package.json';
if (files.includes(sutApiManifest)) manifests.set(sutApiManifest, []);

function requireInventory(actual, expected, label) {
  if (!isDeepStrictEqual(actual.sort(), [...expected].sort())) {
    throw new Error(label + ' changed; update the CI test inventory. Found: ' + actual.join(', '));
  }
}

requireInventory([...new Set(files.map((file) => file.split('/')[0]))], [
  '.agents', '.claude-plugin', '.gitattributes', '.github', '.gitignore',
  'AGENTS.md', 'LICENSE', 'PUBLISHING.md', 'README.md', 'REFINEMENT-VERIFIER-CONTRACT.md',
  'evals', 'examples', 'package-lock.json', 'package.json', 'packages', 'scripts', 'spec',
], 'Root entries');
requireInventory(files.filter((file) => /(?:^|\/)package\.json$/.test(file)), manifests.keys(), 'Package manifests');
for (const [path, expected] of manifests) {
  const { scripts = {} } = JSON.parse(readFileSync(path, 'utf8'));
  requireInventory(Object.keys(scripts).filter((name) => /^(?:test(?:$|[:-])|.*:test$)/.test(name)), expected, path + ' test scripts');
}

const covered = new Set();
for (const pattern of suites) {
  const matches = files.filter((file) => matchesGlob(file, pattern));
  if (!matches.length) throw new Error('No tracked tests match ' + pattern);
  for (const file of matches) covered.add(file);
}
const unknown = files.filter((file) => !covered.has(file) && (
  /(?:[.-](?:test|spec))\.[^/]+$/.test(file) ||
  (/(?:^|\/)(?:test|tests|__tests__)\//.test(file) && !/\/tests\/(?:[^/]+\/)*(?:fixtures|support)\//.test(file))
));
if (unknown.length) throw new Error('Tests outside the CI test inventory: ' + unknown.join(', '));
console.log('CI inventory covers ' + manifests.size + ' package manifests and ' + covered.size + ' test files');
