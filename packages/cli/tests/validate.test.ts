import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { create as createTar } from "tar";
import { validateProject } from "@archeonis/unvibe-language";
import { readPackageManifest, resolvePackageGraph } from "@archeonis/unvibe-language/packages";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import lsp from "vscode-languageserver/node.js";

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
  assert.equal(run("--entry", z, "--entry", a).stdout, all.stdout);
  await writeFile(join(root, a), 'import Z.* module A requires Z.T end requires type AType = Z.T end type end module');
  assert.equal(run("--entry", a).status, 1);
  assert.equal(run("--entry", a, "--module-source", `Z=${z}`, "--module-source", `A=${a}`).status, 0);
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

test("LSP checks editor buffers and resolves UTF-16 locations over stdio", { timeout: 15000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-lsp-"));
  const child = spawn(process.execPath, [cli, "lsp", "--root", root], { stdio: ["pipe", "pipe", "pipe"] });
  const { promise: exited, resolve: onExit, reject: onError } = Promise.withResolvers<number | null>();
  child.once("error", onError);
  child.once("exit", onExit);
  // A launch error before the handshake must still be observed by the test.
  void exited.catch(() => {});
  const connection = lsp.createProtocolConnection(new lsp.StreamMessageReader(child.stdout), new lsp.StreamMessageWriter(child.stdin));
  t.after(async () => {
    connection.dispose();
    if (child.exitCode === null) child.kill();
    await rm(root, { recursive: true, force: true });
  });
  const mainUri = pathToFileURL(join(root, "main.uv")).href;
  const providerUri = pathToFileURL(join(root, "provider.uv")).href;
  const newPath = join(root, "new.uv");
  const newUri = pathToFileURL(newPath).href;
  const main = 'import "./provider.uv" module Main requires Provider.Value end requires /*😀*/ type Use = Provider.Value end type end module';
  const provider = "module Provider provides Value end provides type Value = Int end type end module";
  const fresh = "module New type A = Int end type type B = A end type end module";
  await writeFile(join(root, "main.uv"), main);
  await writeFile(join(root, "provider.uv"), provider);

  let onDiagnostics: (params: import("vscode-languageserver").PublishDiagnosticsParams) => void = () => {};
  connection.onNotification(lsp.PublishDiagnosticsNotification.type, (params) => onDiagnostics(params));
  const diagnosticsFor = (uri: string, version: number | undefined, expected: RegExp | null) =>
    new Promise<import("vscode-languageserver").PublishDiagnosticsParams>((resolve) => {
      onDiagnostics = (params) => {
        if (params.uri === uri && params.version === version &&
            (expected ? params.diagnostics.some(({ message }) => expected.test(message)) : !params.diagnostics.length)) resolve(params);
      };
    });
  const open = (uri: string, text: string) => connection.sendNotification(lsp.DidOpenTextDocumentNotification.type, {
    textDocument: { uri, text, languageId: "unvibe", version: 1 },
  });
  const change = (uri: string, version: number, text: string) => connection.sendNotification(lsp.DidChangeTextDocumentNotification.type, {
    textDocument: { uri, version }, contentChanges: [{ text }],
  });
  const definition = (uri: string, character: number) => connection.sendRequest(lsp.DefinitionRequest.type, {
    textDocument: { uri }, position: { line: 0, character },
  });

  connection.listen();
  const initialized = await Promise.race([connection.sendRequest(lsp.InitializeRequest.type, {
    processId: process.pid, rootUri: null, capabilities: {},
  }), exited.then((code) => { throw new Error(`LSP exited during initialization (${code})`); })]);
  assert.equal(initialized.capabilities.positionEncoding, "utf-16");
  // spec/cli/language-server.uv: LanguageServer.SyntaxHighlighting, LanguageServer.TokenCoordinates
  const semanticTokens = initialized.capabilities.semanticTokensProvider;
  assert.equal(semanticTokens?.full, true);
  assert.ok(semanticTokens);
  await connection.sendNotification(lsp.InitializedNotification.type, {});
  const highlightUri = pathToFileURL(join(root, "highlight.uv")).href;
  const requestTokens = async () => {
    const result = await connection.sendRequest(lsp.SemanticTokensRequest.type, { textDocument: { uri: highlightUri } });
    const decoded: [number, number, number, string][] = [];
    let line = 0;
    let column = 0;
    assert.ok(result);
    assert.equal(result.data.length % 5, 0);
    for (let i = 0; i < result.data.length; i += 5) {
      const [lineDelta, columnDelta, length, kind, modifiers] = result.data.slice(i, i + 5);
      line += lineDelta;
      column = lineDelta === 0 ? column + columnDelta : columnDelta;
      assert.equal(modifiers, 0);
      decoded.push([line, column, length, semanticTokens.legend.tokenTypes[kind]]);
    }
    return decoded;
  };
  await open(highlightUri, '/*😀\r\n\r\n*/module Demo\rtype Value = "😀" ++ 42 // type\n@ end');
  assert.deepEqual(await requestTokens(), [
    [0, 0, 4, "comment"], [2, 0, 2, "comment"], [2, 2, 6, "keyword"],
    [3, 0, 4, "keyword"], [3, 11, 1, "operator"], [3, 13, 4, "string"],
    [3, 18, 2, "operator"], [3, 21, 2, "number"], [3, 24, 7, "comment"], [4, 2, 3, "keyword"],
  ]);
  await change(highlightUri, 2, "module Typing");
  assert.deepEqual(await requestTokens(), [[0, 0, 6, "keyword"]]);
  await connection.sendNotification(lsp.DidCloseTextDocumentNotification.type, { textDocument: { uri: highlightUri } });
  assert.deepEqual(await requestTokens(), []);
  await open(mainUri, main);
  const position = main.lastIndexOf("Provider.Value") + "Provider.".length;
  const target = await definition(mainUri, position);
  assert.deepEqual(target, {
    uri: providerUri,
    range: { start: { line: 0, character: provider.lastIndexOf("Value") }, end: { line: 0, character: provider.lastIndexOf("Value") + 5 } },
  });
  const malformed = provider.replace("Value = Int", "Value =");
  const syntax = diagnosticsFor(providerUri, 1, /Syntax error/u);
  await open(providerUri, malformed);
  await syntax;
  assert.equal(await definition(mainUri, position), null);

  const corrected = diagnosticsFor(providerUri, undefined, null);
  await change(providerUri, 2, malformed);
  await change(providerUri, 3, provider);
  await corrected;
  assert.deepEqual(await definition(mainUri, position), target);
  const reopened = diagnosticsFor(providerUri, 4, /Syntax error/u);
  await change(providerUri, 4, malformed);
  await reopened;
  const closed = diagnosticsFor(providerUri, undefined, null);
  await connection.sendNotification(lsp.DidCloseTextDocumentNotification.type, { textDocument: { uri: providerUri } });
  await closed;
  assert.deepEqual(await definition(mainUri, position), target);

  await open(newUri, fresh);
  const symbols = await connection.sendRequest(lsp.DocumentSymbolRequest.type, { textDocument: { uri: newUri } });
  assert.ok(symbols?.length && "children" in symbols[0]);
  assert.deepEqual(symbols[0].children?.map(({ name }) => name), ["A", "B"]);
  assert.equal(await definition(newUri, fresh.lastIndexOf("A")), null);
  await writeFile(newPath, fresh);
  await connection.sendNotification(lsp.DidSaveTextDocumentNotification.type, { textDocument: { uri: newUri } });
  assert.ok(await definition(newUri, fresh.lastIndexOf("A")));
  const standard = "module Main requires Relation.Pair end requires type Use = Relation.Pair(Int, Int) end type end module";
  await change(mainUri, 2, standard);
  const external = await definition(mainUri, standard.lastIndexOf("Pair"));
  assert.ok(external && "uri" in external);
  assert.equal(external.uri, import.meta.resolve("@archeonis/unvibe-language/stdlib/relation.uv"));
  await connection.sendRequest(lsp.ShutdownRequest.type);
  await connection.sendNotification(lsp.ExitNotification.type);
  assert.equal(await exited, 0);
});

test("MCP validates specs and confines the opt-in verification listing to stdio", { timeout: 15000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-mcp-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "spec"));
  await mkdir(join(root, "refinements"));
  await writeFile(join(root, "spec/main.uv"), "module Demo type Inc(n:Int):point Int = n+1 end type end module");
  await writeFile(join(root, "broken.uv"), "module Broken");
  await writeFile(join(root, "impl.mjs"), "export const inc = (n) => n + 1n;");
  await writeFile(join(root, "refinements/main.refinement.ts"), `
    import {refinement,source,specification} from ${JSON.stringify(import.meta.resolve("@archeonis/unvibe-kernel"))};
    console.log("loaded binding");
    export default {inc:refinement(specification('../spec/main.uv').claim('Demo.Inc'),source('../impl.mjs',{kind:'executable',export:'inc'}))};
  `);
  async function connect(...flags: string[]) {
    const client = new Client({ name: "unvibe-test", version: "1.0.0" });
    const transport = new StdioClientTransport({ command: process.execPath, args: [cli, "mcp", "--root", root, ...flags], stderr: "pipe" });
    let logs = "";
    transport.stderr?.on("data", (chunk) => { logs += String(chunk); });
    t.after(() => client.close());
    await client.connect(transport);
    return { client, logs: () => logs };
  }

  const { client } = await connect();
  assert.deepEqual((await client.listTools()).tools.map(({ name }) => name), ["unvibe_validate"]);
  assert.deepEqual((await client.callTool({ name: "unvibe_validate", arguments: {} })).structuredContent,
    { valid: true, entries: ["spec/main.uv"], diagnostics: [] });
  const bad = await client.callTool({ name: "unvibe_validate", arguments: { entries: ["broken.uv"] } });
  assert.equal(bad.structuredContent?.valid, false);
  assert.match(JSON.stringify(bad.structuredContent), /broken\.uv.*Syntax error/u);
  assert.equal((await client.callTool({ name: "unvibe_validate", arguments: { entries: ["../elsewhere.uv"] } })).isError, true);
  await client.close();

  const { client: enabled, logs } = await connect("--enable-obligations");
  assert.deepEqual((await enabled.listTools()).tools.map(({ name }) => name).sort(),
    ["unvibe_obligations_list", "unvibe_obligations_status", "unvibe_validate"]);
  const inventory = await enabled.callTool({ name: "unvibe_obligations_list", arguments: {} });
  assert.match(JSON.stringify(inventory.structuredContent), /"key":"inc"/u);
  const status = await enabled.callTool({ name: "unvibe_obligations_status", arguments: {} });
  const fromCli = spawnSync(process.execPath, [cli, "verify", "--list", "--json"], { cwd: root, encoding: "utf8" });
  assert.equal(fromCli.status, 0, fromCli.stderr);
  assert.deepEqual(status.structuredContent, JSON.parse(fromCli.stdout));
  assert.match(logs(), /loaded binding/u);
  await assert.rejects(stat(join(root, "proof-obligations.lock")), { code: "ENOENT" });
  await writeFile(join(root, "proof-obligations.lock"), "{}");
  assert.equal((await enabled.callTool({ name: "unvibe_obligations_status", arguments: {} })).isError, true);
});

test("package metadata is resolved before parsing only the import closure", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-packages-offline-"));
  const previous = process.env.UNVIBE_CACHE_DIR;
  const cache = join(root, "cache");
  process.env.UNVIBE_CACHE_DIR = cache;
  t.after(async () => {
    if (previous === undefined) delete process.env.UNVIBE_CACHE_DIR;
    else process.env.UNVIBE_CACHE_DIR = previous;
    await rm(root, { recursive: true, force: true });
  });
  const put = async (path: string, value: unknown) => writeFile(join(root, path), typeof value === "string" ? value : JSON.stringify(value));
  const dependencies = { "test.billing": "1.0.0" };
  const helper = { "test.currency": "2.0.0" };
  const digest = "sha256:" + "f".repeat(64);
  const billing = "cache/test.billing/1.0.0";
  const currency = "cache/test.currency/2.0.0";
  await Promise.all(["spec", billing + "/spec", currency + "/spec"].map((path) => mkdir(join(root, path), { recursive: true })));
  await put("unvibe.json", { dependencies });
  await put("uv.lock", { format: 1, dependencies, packages: {
    "test.billing": { version: "1.0.0", digest, dependencies: helper },
    "test.currency": { version: "2.0.0", digest, dependencies: {} },
  } });
  await put(billing + "/.oci-digest", digest);
  await put(currency + "/.oci-digest", digest);
  await put(billing + "/unvibe.json", { name: "test.billing", version: "1.0.0", dependencies: helper, modules: {
    Billing: "spec/billing.uv", Broken: "spec/broken.uv",
  } });
  await put(currency + "/unvibe.json", { name: "test.currency", version: "2.0.0", modules: { Currency: "spec/currency.uv" } });
  await put(billing + "/spec/billing.uv", "import Currency.* module Billing requires Currency.Code end requires provides Id end provides type Id = Currency.Code end type end module");
  await put(billing + "/spec/broken.uv", "module Broken");
  await put(currency + "/spec/currency.uv", "module Currency provides Code end provides type Code = Int end type end module");
  const source = `import Billing.*
module App requires Billing.Id Relation.Pair end requires
  type ID = Billing.Id end type
  type Pair = Relation.Pair(Int, Int) end type
end module`;
  await put("spec/main.uv", source);
  const graph = await validateProject({ projectRoot: root });
  assert.deepEqual(graph.files.map(({ path }) => path).sort(), [
    ".unvibe-packages/test.billing/1.0.0/spec/billing.uv",
    ".unvibe-packages/test.currency/2.0.0/spec/currency.uv",
    ".unvibe-stdlib/collection.uv", ".unvibe-stdlib/relation.uv", "spec/main.uv",
  ]);
  assert.equal(graph.files[0].imports.find((entry) => "module" in entry && entry.module === "Relation")?.file, ".unvibe-stdlib/relation.uv");
  await put("spec/main.uv", "import Broken.*\n" + source);
  await assert.rejects(validateProject({ projectRoot: root }), /spec\/broken\.uv:.*Syntax error/);
  await put("spec/main.uv", "import Currency.*\n" + source);
  await assert.rejects(validateProject({ projectRoot: root }), /Unknown wildcard import module "Currency"/);
  await put("unvibe.json", { dependencies: { "test.billing": "1.0.1" } });
  await assert.rejects(validateProject({ projectRoot: root }), /Run unvibe install/);
});

test("reject invalid manifests and show both conflicting dependency chains", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-manifest-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const manifest = join(root, "unvibe.json");
  await writeFile(manifest, JSON.stringify({ modules: { Billing: "spec/billing.uv" }, version: "1.0.0" }));
  await assert.rejects(readPackageManifest(root, true), /name must use owner.package/);
  await writeFile(manifest, JSON.stringify({ name: "test.billing", modules: { Billing: "spec/billing.uv" } }));
  await assert.rejects(readPackageManifest(root, true), /version must use X.Y.Z/);
  await writeFile(manifest, JSON.stringify({ name: "test.billing", version: "1.0.0", modules: { Billing: "spec/../billing.uv" } }));
  await assert.rejects(readPackageManifest(root, true), /Invalid module index entry/);
  await assert.rejects(resolvePackageGraph({ "test.one": "1.0.0", "test.two": "1.0.0" }, async (name) => {
    const version = name === "test.one" ? "1.0.0" : name === "test.two" ? "2.0.0" : undefined;
    return { dependencies: version ? { "test.common": version } : {} };
  }), /test\.one@1\.0\.0 -> test\.common@1\.0\.0 and test\.two@1\.0\.0 -> test\.common@2\.0\.0/);
  await assert.rejects(resolvePackageGraph({ "test.one": "1.0.0" }, async (name) => ({
    dependencies: { [name === "test.one" ? "test.two" : "test.one"]: "1.0.0" },
  })), /Package dependency cycle: test\.one@1\.0\.0 -> test\.two@1\.0\.0 -> test\.one@1\.0\.0/);
});

if (process.env.UNVIBE_TEST_REGISTRY) test("publish and install two releases through an OCI registry", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "unvibe-packages-oci-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cache = join(root, "cache");
  const env = { ...process.env, UNVIBE_REGISTRY: process.env.UNVIBE_TEST_REGISTRY, UNVIBE_CACHE_DIR: cache };
  const name = "test.spec-" + randomUUID();
  const baseName = name + "-currency";
  const base = join(root, "currency");
  const pub = join(root, "publisher");
  const app = join(root, "app");
  const older = join(root, "older");
  await Promise.all([base, pub, app, older].map((path) => mkdir(join(path, "spec"), { recursive: true })));
  function invoke(command: string, root: string, args: string[] = [], environment = env) {
    return spawnSync(process.execPath, [cli, command, "--root", root, ...args], { env: environment, encoding: "utf8", timeout: 30_000 });
  }
  function success(result: ReturnType<typeof invoke>) {
    assert.equal(result.status, 0, (result.stderr ?? "") + (result.stdout ?? "") + (result.error ?? ""));
    return result.stdout;
  }
  await writeFile(join(base, "spec", "currency.uv"), "module Currency provides Code end provides type Code = Int end type end module");
  await writeFile(join(base, "unvibe.json"), JSON.stringify({ name: baseName, version: "1.0.0", modules: { Currency: "spec/currency.uv" } }));
  success(invoke("publish", base));
  await writeFile(join(pub, "spec", "billing.uv"), "import Currency.* module Billing requires Currency.Code end requires provides Amount end provides type Amount = Currency.Code end type end module");
  for (const version of ["1.0.0", "1.1.0"]) {
    await writeFile(join(pub, "unvibe.json"), JSON.stringify({ name, version, dependencies: { [baseName]: "1.0.0" }, modules: { Billing: "spec/billing.uv" } }));
    success(invoke("install", pub));
    assert.match(success(invoke("publish", pub)), /Published .*sha256:/);
  }
  assert.match(invoke("publish", pub).stderr!, /already exists/);
  for (const [consumer, version] of [[app, "1.1.0"], [older, "1.0.0"]]) {
    await writeFile(join(consumer, "unvibe.json"), JSON.stringify({ dependencies: { [name]: version } }));
    await writeFile(join(consumer, "spec", "main.uv"), `import Billing.* module App
      requires Billing.Amount Relation.Pair end requires
      type Amount = Billing.Amount end type
      type Good = 1=1 end type
      refinement Check abstract truth App.Good end abstract end refinement
    end module`);
    success(invoke("install", consumer));
    const lockPath = join(consumer, "uv.lock");
    const lock = await readFile(lockPath, "utf8");
    assert.equal(JSON.parse(lock).packages[name].version, version);
    const offline = { ...env, UNVIBE_REGISTRY: "127.0.0.1:1" };
    success(invoke("install", consumer, ["--locked"], offline));
    assert.equal(await readFile(lockPath, "utf8"), lock);
    success(invoke("validate", consumer, [], offline));
    const report = JSON.parse(success(invoke("verify", consumer, ["--json"], offline)));
    assert.equal(report.obligations[0].checks[0].result.verdict, "passed");
  }
  assert.deepEqual((await readdir(join(cache, name))).sort(), ["1.0.0", "1.1.0"]);
  const repository = `${env.UNVIBE_REGISTRY}/test/${name.slice("test.".length)}`;
  const retag = spawnSync("oras", ["tag", "--plain-http", `${repository}:1.0.0`, "1.1.0"],
    { encoding: "utf8", timeout: 30_000 });
  assert.equal(retag.status, 0, retag.stderr);
  const freshCache = join(root, "fresh-cache");
  success(invoke("install", app, ["--locked"], { ...env, UNVIBE_CACHE_DIR: freshCache }));
  assert.deepEqual(await readdir(join(freshCache, name)), ["1.1.0"]);
  assert.deepEqual(await readdir(join(freshCache, baseName)), ["1.0.0"]);

  // Publish a foreign archive with a symbolic link to exercise the installer's checks.
  const unsafe = join(root, "unsafe");
  const unsafeName = name + "-unsafe";
  await mkdir(join(unsafe, "spec"), { recursive: true });
  await writeFile(join(unsafe, "unvibe.json"), JSON.stringify({
    name: unsafeName, version: "1.0.0", modules: { Billing: "spec/billing.uv" },
  }));
  await symlink("../unvibe.json", join(unsafe, "spec", "billing.uv"));
  await createTar({ cwd: unsafe, file: join(unsafe, "bad.tar.gz"), gzip: true }, ["unvibe.json", "spec/billing.uv"]);
  const foreign = spawnSync("oras", ["push", "--plain-http", "--artifact-type", "application/vnd.unvibe.spec.v1",
    `${repository}-unsafe:1.0.0`, "bad.tar.gz:application/vnd.unvibe.spec.layer.v1.tar+gzip"],
    { cwd: unsafe, encoding: "utf8", timeout: 30_000 });
  assert.equal(foreign.status, 0, foreign.stderr);
  await writeFile(join(unsafe, "unvibe.json"), JSON.stringify({ dependencies: { [unsafeName]: "1.0.0" } }));
  assert.match(invoke("install", unsafe).stderr!, /unsafe path/);
  assert.deepEqual(await readdir(join(cache, unsafeName)), []);
  await assert.rejects(readFile(join(unsafe, "uv.lock")), { code: "ENOENT" });
});
