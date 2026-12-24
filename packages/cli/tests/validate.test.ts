import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateProject } from "@archeonis/unvibe-language";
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
  await connection.sendNotification(lsp.InitializedNotification.type, {});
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
    import {refinement,source,specification} from ${JSON.stringify(import.meta.resolve("@archeonis/unvibe-verification"))};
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
