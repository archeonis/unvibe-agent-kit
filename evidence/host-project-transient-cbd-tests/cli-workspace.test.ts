import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Node, Project, SyntaxKind, type Statement } from 'ts-morph';
import { cbdPackage, cli, command, forEachCase, projectRoot, readJson, run, workspace } from './cli-fixture.ts';

test('the CBD CLI lists both subcommands and rejects unknown commands without changing files', t => {
  const cwd = workspace(t);
  const help = command(cwd, process.execPath, [cli, '--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /cbd\.ts scaffold /);
  assert.match(help.stdout, /cbd\.ts add /);
  const invalid = command(cwd, process.execPath, [cli, 'unknown', 'component', 'unit']);
  assert.notEqual(invalid.status, 0);
  assert.deepEqual(readdirSync(cwd), []);
});

function statements(project: Project, root: string, path: string) {
  const file = project.createSourceFile(path, readFileSync(join(root, path), 'utf8'));
  assert.deepEqual(project.getProgram().getSyntacticDiagnostics(file).map(d => d.getMessageText()), [], path);
  return file.getStatements();
}

function isTypeDefinitionOrMarker(statement: Statement) {
  if (Node.isTypeAliasDeclaration(statement) || Node.isInterfaceDeclaration(statement) ||
      statement.isKind(SyntaxKind.EmptyStatement)) return true;
  // An empty export can mark an otherwise empty boundary file as a module.
  if (!Node.isExportDeclaration(statement) || statement.getModuleSpecifier() ||
      !statement.getFirstChildByKind(SyntaxKind.NamedExports)) return false;
  return statement.isTypeOnly() || statement.getNamedExports().every(element => element.isTypeOnly());
}

function assertTypeOnlyBoundary(root: string) {
  const project = new Project({ useInMemoryFileSystem: true });
  forEachCase(['boundary/provided.ts', 'boundary/required.ts'], (path) => {
    forEachCase(statements(project, root, path), (statement) => {
      assert.ok(isTypeDefinitionOrMarker(statement), `${path} has a non-type statement: ${statement.getText()}`);
    });
  });
  const reexports = statements(project, root, 'index.ts').flatMap(statement => {
    if (isTypeDefinitionOrMarker(statement)) return [];
    assert.ok(Node.isExportDeclaration(statement) && statement.isTypeOnly() &&
      !statement.getNamespaceExport() && !statement.getFirstChildByKind(SyntaxKind.NamedExports) &&
      statement.getModuleSpecifier(), `index.ts must use type-only star re-exports: ${statement.getText()}`);
    return [statement.getModuleSpecifierValue()];
  });
  assert.deepEqual(reexports.toSorted(), ['./boundary/provided.js', './boundary/required.js']);
}

test('raw scaffold accepts an absolute destination with spaces and produces a type-only facade', t => {
  const cwd = workspace(t);
  mkdirSync(join(cwd, 'existing parent'));
  const root = join(cwd, 'existing parent/new element');
  const result = run(cwd, 'composite-connector', root, '--application-domain');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(cwd), ['existing parent']);
  assert.deepEqual(readdirSync(join(cwd, 'existing parent')), ['new element']);
  assertTypeOnlyBoundary(root);
});

// Observe the CLI before resolving the new spec binding, so an unsupported workspace
// flag on the raw-only baseline is distinguishable from a missing spec/toolchain.
forEachCase([
  ['component', false],
  ['composite-connector', true],
] as const, ([kind, optIn]) => {
  test(`scaffolds ${kind} as a private workspace without registering it`, t => {
    const cwd = workspace(t);
    const rootManifest = '{ "name": "fixture-root", "private": true, "workspaces": [] }\n';
    const name = '@fixture/new-unit';
    const relative = 'units/new unit';
    const root = join(cwd, relative);
    writeFileSync(join(cwd, 'package.json'), rootManifest);
    mkdirSync(join(cwd, 'units'));
    const result = run(cwd, kind, relative, '--workspace', name, ...(optIn ? ['--application-domain'] : []));
    assert.equal(result.status, 0, result.stderr);

    assert.equal(readFileSync(join(cwd, 'package.json'), 'utf8'), rootManifest);
    assert.deepEqual(readdirSync(cwd).toSorted(), ['package.json', 'units']);
    assertTypeOnlyBoundary(join(root, 'src'));
    const config = command(root, process.execPath, [join(projectRoot, 'node_modules/typescript/bin/tsc'), '--showConfig']);
    assert.equal(config.status, 0, config.stdout + config.stderr);
    const sources = JSON.parse(config.stdout).files.map((file: string) => join(root, file));
    forEachCase(['src/index.ts', 'src/boundary/provided.ts', 'src/boundary/required.ts'], (file) => {
      assert.ok(sources.includes(join(root, file)), `the unit tsconfig does not select ${file}`);
    });
    assert.ok(sources.every((file: string) => file.startsWith(`${join(root, 'src')}/`)), 'tsconfig must select only source');
    const manifest = readJson(join(root, 'package.json'));
    assert.equal(manifest.name, name);
    assert.equal(manifest.private, true);
    assert.equal(manifest.version, '0.1.0');
    assert.deepEqual(manifest.cbd, { kind, ...(optIn ? { applicationDomain: true } : {}) });
    assert.ok(manifest.scripts?.test?.trim(), 'the unit needs an npm test script');
    const dependency = manifest.devDependencies?.['@host-project/cbd'];
    assert.equal(typeof dependency, 'string', 'the unit must declare the shared CBD devDependency');
    assert.ok(dependency.trim() && !dependency.startsWith('workspace:'), 'npm must accept the dependency specifier');

    // Public contract: registerCbdTest({ root: URL }) reads the unit manifest and
    // registers a native Node test. Do not prescribe the wrapper's URL expression or formatting.
    const project = new Project({ useInMemoryFileSystem: true });
    const wrapper = project.createSourceFile('tests/constraints/structure.test.ts', readFileSync(join(root, 'tests/constraints/structure.test.ts'), 'utf8'));
    const shared = wrapper.getImportDeclarations().find(decl => decl.getModuleSpecifierValue() === '@host-project/cbd');
    assert.ok(shared && !shared.isTypeOnly() && (shared.getNamespaceImport() ||
      shared.getNamedImports().some(item => item.getName() === 'registerCbdTest' && !item.isTypeOnly())),
    'the wrapper must use the shared public registration API');
  });
});

test('root npm commands place and register top-level and nested CBD workspaces', t => {
  const cwd = workspace(t);
  const rootManifest = join(cwd, 'package.json');
  const { scripts } = readJson(join(projectRoot, 'package.json'));
  writeFileSync(rootManifest, JSON.stringify({ name: 'fixture', private: true, workspaces: [], scripts }));
  mkdirSync(join(cwd, 'datavault'));
  mkdirSync(join(cwd, 'packages/cbd'), { recursive: true });
  symlinkSync(join(cbdPackage, 'tools'), join(cwd, 'packages/cbd/tools'), 'dir');
  const create = (kind: string, ...args: readonly string[]) => command(cwd, 'npm', ['run', `cbd:${kind}`, '--', ...args]);
  const parent = 'datavault/src/components/parent';
  const expected = [
    ['composite-component', 'parent', parent, []],
    ['component', 'child', `${parent}/src/internal/components/child`, ['--parent', 'parent']],
    ['connector', 'wire', `${parent}/src/internal/connectors/wire`, ['--parent', '@host-project/datavault-parent']],
    ['composite-connector', 'nested', `${parent}/src/internal/connectors/nested`, ['--parent', 'parent', '--application-domain']],
  ] as const;
  forEachCase(expected, ([kind, name, path, flags]) => {
    const result = create(kind, name, ...flags);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(readJson(join(cwd, path, 'package.json')).cbd,
      { kind, ...(name === 'nested' ? { applicationDomain: true } : {}) });
  });
  assert.deepEqual(readJson(rootManifest).workspaces, expected.map(([, , path]) => path));
  assert.equal(readJson(join(cwd, parent, 'package.json')).dependencies, undefined);
  forEachCase([['duplicate', '--parent', 'child'], ['child', '--parent', 'parent'], ['../escape']], (args) => {
    const before = readFileSync(rootManifest, 'utf8');
    assert.notEqual(create('component', ...args).status, 0);
    assert.equal(readFileSync(rootManifest, 'utf8'), before);
  });
});

test('workspace registration accepts a different project source root and package prefix', t => {
  const cwd = workspace(t);
  const manifest = join(cwd, 'package.json');
  writeFileSync(manifest, JSON.stringify({ name: 'fixture', private: true, workspaces: [] }));
  const result = command(cwd, process.execPath, [cli, 'add', 'component', '--source-root', 'another-project/src', '--package-prefix', '@fixture/another-', 'port']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const path = 'another-project/src/components/port';
  assert.deepEqual(readJson(manifest).workspaces, [path]);
  assert.equal(readJson(join(cwd, path, 'package.json')).name, '@fixture/another-port');
});

test('the repository installs CBD as a local npm workspace with only its facade exported', () => {
  const cbd = readJson(join(cbdPackage, 'package.json'));
  assert.equal(cbd.name, '@host-project/cbd');
  assert.equal(cbd.private, true);
  const { packages } = readJson(join(projectRoot, 'package-lock.json'));
  assert.deepEqual(packages['node_modules/@host-project/cbd'], { resolved: 'packages/cbd', link: true });
  assert.equal(realpathSync(join(projectRoot, 'node_modules', '@host-project/cbd')), realpathSync(cbdPackage));
  assert.throws(() => import.meta.resolve('@host-project/cbd/src/internal/cbd-project.ts'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
});
