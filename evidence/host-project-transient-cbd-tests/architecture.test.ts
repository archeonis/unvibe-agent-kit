import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { architectureChecks, selectWorkspaceProject } from '@host-project/cbd';
import { check } from '@archeonis/unvibe-verification';
import { cbdPackage, command, forEachCase, projectRoot, readJson, run, workspace } from './cli-fixture.ts';

const architectureSpec = 'packages/cbd/spec/component-based-design.uv';

test('the generated unit test distinguishes a value declaration in its own boundary', async t => {
  const cwd = workspace(t);
  const root = join(cwd, 'unit');
  const name = '@fixture/boundary-witness';
  const scaffold = run(cwd, 'component', 'unit', '--workspace', name);
  assert.equal(scaffold.status, 0, scaffold.stderr);

  await check({
    projectRoot, specification: architectureSpec,
    target: ['ComponentBasedDesign', 'boundaryContainsOnlyTypeDefinitions'],
    method: 'architecture', oracle: 'structural-rule', oracleOrigin: 'manual',
    scope: { kind: 'component', fixture: 'generated unit npm test, before and after added boundary value' },
  }, () => {
    // Reuse the installed project dependencies via the local CBD package; do not
    // install in the fixture or edit the real DataVault workspace registration.
    mkdirSync(join(cwd, 'node_modules', '@host-project'), { recursive: true });
    symlinkSync(cbdPackage, join(cwd, 'node_modules', '@host-project', 'cbd'), 'dir');
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'fixture-root', private: true, workspaces: ['unit'] }));
    const testUnit = () => command(cwd, 'npm', ['test', '--workspace', name]);
    const valid = testUnit();
    assert.equal(valid.status, 0, valid.stdout + valid.stderr);

    const provided = join(root, 'src', 'boundary', 'provided.ts');
    writeFileSync(provided, `${readFileSync(provided, 'utf8')}\nexport const leakedValue = 1;\n`);
    const invalid = testUnit();
    const output = invalid.stdout + invalid.stderr;
    assert.notEqual(invalid.status, 0, 'the same npm test accepted a value in the boundary');
    assert.match(output, /boundary[\\/]provided\.ts[^\n]*|leakedValue/, output);

    const manifest = join(root, 'package.json');
    const { cbd: _cbd, ...withoutMetadata } = readJson(manifest);
    writeFileSync(manifest, JSON.stringify(withoutMetadata));
    const missing = testUnit();
    assert.notEqual(missing.status, 0);
    assert.match(missing.stdout + missing.stderr, /Missing or invalid CBD metadata/);
  });
});

test('a composite workspace checks files in child groups but defers child units', t => {
  const cwd = workspace(t);
  const root = join(cwd, 'unit');
  const result = run(cwd, 'composite-component', 'unit', '--workspace', '@fixture/composite');
  assert.equal(result.status, 0, result.stderr);
  mkdirSync(join(cwd, 'node_modules', '@host-project'), { recursive: true });
  symlinkSync(cbdPackage, join(cwd, 'node_modules', '@host-project', 'cbd'), 'dir');
  const group = join(root, 'src', 'internal', 'components');
  mkdirSync(join(group, 'child'));
  writeFileSync(join(group, 'child', 'index.ts'), 'export const broken = ;\n');
  const owned = join(group, 'shared.ts');
  writeFileSync(owned, 'export type Local = string;\n');
  const testUnit = () => command(root, 'npm', ['test']);
  const valid = testUnit();
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);

  writeFileSync(owned, 'export type Private = typeof import("../../index.js");\n');
  const invalid = testUnit();
  const output = invalid.stdout + invalid.stderr;
  assert.notEqual(invalid.status, 0, 'the composite test ignored a forbidden edge in its own source');
  assert.match(output, /internal to facade within unit/, output);
});

test('project checks bind a nested workspace to its own source, not its tests', async t => {
  const cwd = workspace(t);
  const parent = run(cwd, 'composite-component', 'parent', '--workspace', '@fixture/parent');
  assert.equal(parent.status, 0, parent.stderr);
  const childRoot = 'parent/src/internal/connectors/child';
  const child = run(cwd, 'composite-connector', childRoot, '--workspace', '@fixture/child');
  assert.equal(child.status, 0, child.stderr);
  const grandchildRoot = `${childRoot}/src/internal/components/grandchild`;
  const grandchild = run(cwd, 'component', grandchildRoot, '--workspace', '@fixture/grandchild');
  assert.equal(grandchild.status, 0, grandchild.stderr);
  const tsconfig = join(cwd, 'tsconfig.json');
  writeFileSync(tsconfig, JSON.stringify({
    compilerOptions: { module: 'NodeNext', types: [] },
    include: ['parent/src/**/*.ts'], exclude: ['**/tests/**'],
  }));
  const select = () => selectWorkspaceProject({ tsconfig, roots: ['parent'] });
  const target = select();
  assert.deepEqual(target.units.map(({ root, kind }) => [root, kind]), [
    [join(cwd, 'parent'), 'composite-component'],
    [join(cwd, childRoot), 'composite-connector'],
    [join(cwd, grandchildRoot), 'component'],
  ]);
  writeFileSync(join(cwd, grandchildRoot, 'src/boundary/provided.ts'), 'export type Port = { id: string };\n');
  writeFileSync(join(cwd, childRoot, 'src/boundary/provided.ts'),
    'export type { Port } from "../internal/components/grandchild/src/boundary/provided.js";\n');
  writeFileSync(join(cwd, 'parent/src/boundary/provided.ts'),
    'export type { Port } from "../internal/connectors/child/src/boundary/provided.js";\n');
  const checks = architectureChecks(target);
  checks.structure();
  checks.boundary();
  await checks.layers();

  const parentBoundary = join(cwd, 'parent/src/boundary/provided.ts');
  const binding = readFileSync(parentBoundary, 'utf8');
  writeFileSync(parentBoundary, 'export type Port = { id: string };\n');
  assert.throws(() => architectureChecks(select()).boundary(), /Invalid composite boundary binding/);
  writeFileSync(parentBoundary, binding.replace('boundary/provided.js', 'boundary/required.js'));
  assert.throws(() => architectureChecks(select()).boundary(), /Invalid composite boundary binding/);
  writeFileSync(parentBoundary, binding.replace('{ Port }', '{ MissingPort }'));
  assert.throws(() => architectureChecks(select()).boundary(), /Invalid composite boundary binding/);
  writeFileSync(parentBoundary, binding);

  const adapters = join(cwd, childRoot, 'src/adapters');
  mkdirSync(adapters);
  assert.throws(() => architectureChecks(select()).layout(), /Composite unit cannot own adapters/);
  rmSync(adapters, { recursive: true });

  const manifest = join(cwd, grandchildRoot, 'package.json');
  const { cbd: _cbd, ...withoutMetadata } = readJson(manifest);
  writeFileSync(manifest, JSON.stringify(withoutMetadata));
  assert.throws(select, /Missing or invalid CBD metadata/);
  writeFileSync(manifest, JSON.stringify({ ...withoutMetadata, cbd: { kind: 'connector' } }));
  assert.throws(select, /is not a CBD component/);
});

test('attachments wire the value and check the two declared child contracts', async t => {
  const { attach } = await import('@host-project/cbd');
  assert.equal(attach({ child: 'consumer', contract: 'Input', connect: (x: string) => x.length },
    { child: 'producer', contract: 'Output', value: 'abc' }), 3);
  if (false) {
    // @ts-expect-error The provided value must satisfy the consumer's parameter type.
    attach({ child: 'consumer', contract: 'Input', connect: (x: string) => x.length }, { child: 'producer', contract: 'Output', value: 1 });
  }
  const cwd = workspace(t);
  assert.equal(run(cwd, 'composite-component', 'parent', '--workspace', '@fixture/parent').status, 0);
  forEachCase(['consumer', 'producer'], (child) => {
    assert.equal(run(cwd, 'component', `parent/src/internal/components/${child}`, '--workspace', `@fixture/${child}`).status, 0);
  });
  mkdirSync(join(cwd, 'node_modules/@host-project'), { recursive: true });
  symlinkSync(cbdPackage, join(cwd, 'node_modules/@host-project/cbd'), 'dir');
  const source = join(cwd, 'parent/src');
  const required = join(source, 'internal/components/consumer/src/boundary/required.ts');
  const provided = join(source, 'internal/components/producer/src/boundary/provided.ts');
  writeFileSync(required, 'export type Input = string;\n');
  writeFileSync(provided, 'export type Output = string;\n');
  const facade = join(source, 'index.ts');
  const original = readFileSync(facade, 'utf8');
  const composition = `import { attach as wire } from '@host-project/cbd';
export const value = wire(
  { child: 'internal/components/consumer', contract: 'Input', connect: (value: string) => value.length },
  { child: 'internal/components/producer', contract: 'Output', value: 'abc' },
);\n`;
  writeFileSync(facade, original + composition);
  const tsconfig = join(cwd, 'tsconfig.json');
  writeFileSync(tsconfig, JSON.stringify({ compilerOptions: { module: 'NodeNext', types: [] },
    include: ['parent/src/**/*.ts'], exclude: ['**/tests/**'] }));
  const checks = () => architectureChecks(selectWorkspaceProject({ tsconfig, roots: ['parent'] }));
  await check({
    projectRoot, specification: architectureSpec,
    target: ['ComponentBasedDesign', 'Attachment'],
    method: 'architecture', oracle: 'structural-rule', oracleOrigin: 'manual',
    scope: { fixture: 'two children attached in a composite workspace' },
  }, async () => {
    checks().attachments();
    await checks().layers();

    writeFileSync(facade, original + composition.replace("contract: 'Output'", "contract: 'Missing'"));
    assert.throws(() => checks().attachments(), /No provided contract/);
    writeFileSync(facade, original + composition.replace('internal/components/producer', 'internal/components/consumer'));
    assert.throws(() => checks().attachments(), /two different children/);
    writeFileSync(facade, original + composition.replace("value: 'abc'", 'value: 123'));
    assert.throws(() => checks().attachments(), /value does not satisfy provided contract/);
    writeFileSync(facade, original + composition);
    writeFileSync(provided, 'export type Output = number;\n');
    assert.throws(() => checks().attachments(), /Provided contract does not satisfy required contract/);
    writeFileSync(provided, 'export type Output = string;\n');
    writeFileSync(join(source, 'internal/misplaced.ts'), composition);
    assert.throws(() => checks().attachments(), /only in a composite facade/);
  });
});

test('the structure check requires complete facade forwarding and rejects misplaced source', t => {
  const cwd = workspace(t);
  const result = run(cwd, 'component', 'unit', '--workspace', '@fixture/structure');
  assert.equal(result.status, 0, result.stderr);
  const root = join(cwd, 'unit');
  const select = () => architectureChecks(selectWorkspaceProject({ tsconfig: join(root, 'tsconfig.json'), roots: ['.'] }));
  select().structure();
  const facade = join(root, 'src/index.ts');
  const original = readFileSync(facade, 'utf8');
  writeFileSync(facade, 'export type * from "./boundary/provided.js";\n');
  assert.throws(() => select().structure(), /Facade must re-export.*boundary\/required\.ts/);
  writeFileSync(join(root, 'src/boundary/provided.ts'), 'export type Port = string;\n');
  writeFileSync(facade, `${original}export type Port = number;\n`);
  assert.throws(() => select().structure(), /Port is missing or shadowed/);
  writeFileSync(facade, original);
  forEachCase(['src/boundary/hidden.ts', 'src/internal/unit.test.ts', 'src/adapters/driven/implementation.js'], (file) => {
    const path = join(root, file);
    writeFileSync(path, 'export {};\n');
    assert.throws(() => select().structure(), /Unexpected source file|Test file in source/);
    rmSync(path);
  });
  select().structure();
});
