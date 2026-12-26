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
  ['plugins/plugin-alloy/package.json', []],
  ['packages/plugin-api/package.json', []],
  ['plugins/builtin/package.json', []],
  ['plugins/plugin-fast-check/package.json', []],
  ['plugins/plugin-pi-judge/package.json', ['test']],
  ['plugins/plugin-tlc/package.json', []],
  ['plugins/plugin-typescript/package.json', []],
  ['packages/sut-api/package.json', []],
  ['packages/kernel/package.json', ['test']],
]);
const suites = [
  '.github/scripts/test-merge.sh',
  'evals/scenarios.test.mjs',
  'packages/cli/tests/concrete-refinement.test.ts',
  'packages/cli/tests/validate.test.ts',
  'packages/cli/tests/generate.test.ts',
  'packages/cli/tests/verify.test.ts',
  'packages/language/tests/**/*.test.ts',
  'plugins/plugin-pi-judge/tests/*.test.ts',
  'packages/kernel/tests/**/*.test.ts',
  'scripts/codex-pack.test.mjs',
  'scripts/library-pack.test.mjs',
  'scripts/model-check-engines.test.mjs',
];
const files = execFileSync('git', ['ls-files', '-z', '--', '.', ':(exclude)next'], { encoding: 'utf8' }).split('\0').filter(Boolean);

// Allow the separately integrated Z3 workspace without allowing an unlisted test runner.
const scalarPlugin = 'plugins/plugin-z3/package.json';
if (files.includes(scalarPlugin)) manifests.set(scalarPlugin, []);

function requireInventory(actual, expected, label) {
  if (!isDeepStrictEqual(actual.sort(), [...expected].sort())) {
    throw new Error(label + ' changed; update the CI test inventory. Found: ' + actual.join(', '));
  }
}

const rootInventoryFiles = files.filter((file) => !/^docs\/plans\/[^/]+\.md$/.test(file));
requireInventory([...new Set(rootInventoryFiles.map((file) => file.split('/')[0]))], [
  '.agents', '.claude-plugin', '.gitattributes', '.github', '.gitignore',
  '.release-please-manifest.json',
  'AGENTS.md', 'LICENSE', 'PUBLISHING.md', 'README.md', 'REFINEMENT-VERIFIER-CONTRACT.md',
  'evals', 'examples', 'package-lock.json', 'package.json', 'packages', 'plugins',
  'release-please-config.json', 'scripts', 'spec',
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
