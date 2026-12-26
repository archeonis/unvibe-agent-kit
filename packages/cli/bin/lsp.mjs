import { realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { highlightSyntax, loadSpecification, parseSpecification, SpecificationError } from "@archeonis/unvibe-language";
import lsp from "vscode-languageserver/node.js";
import { TextDocument } from "vscode-languageserver-textdocument";

const {
  DiagnosticSeverity, DidChangeWatchedFilesNotification, DocumentSymbol, ErrorCodes, Location,
  ResponseError, SemanticTokensBuilder, SemanticTokenTypes, SymbolKind, TextDocumentSyncKind, TextDocuments, createConnection,
} = lsp;

const tokenTypes = [
  SemanticTokenTypes.keyword, SemanticTokenTypes.string, SemanticTokenTypes.number,
  SemanticTokenTypes.comment, SemanticTokenTypes.operator,
];

function filePath(uri) {
  try { return fileURLToPath(uri); }
  catch { return undefined; }
}

function projectPath(root, path) {
  const name = relative(root, path);
  if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) return undefined;
  return name.split(sep).join("/");
}

function range({ start, end }) {
  return {
    start: { line: start.line - 1, character: start.column - 1 },
    end: { line: end.line - 1, character: end.column - 1 },
  };
}

function symbol(node, kind, children) {
  return DocumentSymbol.create(node.name.name, undefined, kind, range(node.span), range(node.name.span), children);
}

export function runLanguageServer({ root, moduleSources }) {
  const connection = createConnection(process.stdin, process.stdout);
  const documents = new TextDocuments(TextDocument);
  let projectRoot, workspaceRoot, watchFiles;
  let analysis = Promise.resolve();
  let published = new Set();

  connection.onInitialize(async (params) => {
    const folders = params.workspaceFolders ?? [];
    if (!root && folders.length > 1) {
      throw new ResponseError(ErrorCodes.InvalidParams, "Multiple workspace folders require --root");
    }
    const rootUri = folders[0]?.uri ?? params.rootUri;
    const directory = root ?? (rootUri ? filePath(rootUri) : params.rootPath) ?? process.cwd();
    workspaceRoot = resolve(directory);
    projectRoot = await realpath(workspaceRoot);
    watchFiles = params.capabilities.workspace?.didChangeWatchedFiles?.dynamicRegistration;
    return { capabilities: {
      positionEncoding: "utf-16",
      textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Incremental, save: true },
      documentSymbolProvider: true,
      definitionProvider: true,
      semanticTokensProvider: { legend: { tokenTypes, tokenModifiers: [] }, full: true },
    } };
  });
  connection.onInitialized(() => {
    if (watchFiles) {
      connection.client.register(DidChangeWatchedFilesNotification.type, { watchers: [{ globPattern: "**/*.uv" }] })
        .catch((error) => connection.console.warn(String(error)));
    }
  });

  async function snapshot({ uri, text, version }) {
    const absolute = filePath(uri);
    if (!absolute?.endsWith(".uv")) return undefined;
    const requested = projectPath(workspaceRoot, absolute) ?? projectPath(projectRoot, absolute);
    if (!requested) return undefined;
    try {
      const canonical = projectPath(projectRoot, await realpath(absolute));
      return canonical && { uri, text, version, path: canonical, existing: true };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      return { uri, text, version, path: requested, existing: false };
    }
  }

  async function analyze(buffers) {
    const sources = (await Promise.all(buffers.map(snapshot))).filter(Boolean);
    const open = new Map(sources.map((source) => [source.path, source]));
    const sourceOverrides = new Map(sources.filter(({ existing }) => existing).map(({ path, text }) => [path, text]));
    const diagnostics = new Map();
    const graphs = new Map();
    const external = new Map();

    function record(error) {
      if (!(error instanceof SpecificationError)) throw error;
      const { span, message } = error;
      const source = open.get(span.file);
      const uri = source?.uri ?? pathToFileURL(external.get(span.file) ?? resolve(projectRoot, span.file)).href;
      const bucket = diagnostics.get(uri) ?? { version: source?.version, items: new Map() };
      bucket.items.set(message, { message, range: range(span), severity: DiagnosticSeverity.Error, source: "unvibe" });
      diagnostics.set(uri, bucket);
    }

    for (const { path, text, existing } of sources) {
      try {
        if (existing) {
          const graph = await loadSpecification({ projectRoot, specification: path, moduleSources, sourceOverrides,
            onExternalFile(id, absolute) { external.set(id, absolute); } });
          graphs.set(path, graph);
        } else parseSpecification(text, path);
      } catch (error) { record(error); }
    }
    return { sources, open, graphs, diagnostics, external };
  }

  function refresh() {
    if (!projectRoot) return;
    const buffers = documents.all().map((document) => ({
      uri: document.uri, text: document.getText(), version: document.version,
    }));
    const current = analyze(buffers).catch((error) => {
      connection.console.error(error instanceof Error ? error.message : String(error));
    });
    analysis = current;
    void current.then((result) => {
      if (analysis !== current || !result) return;
      const { diagnostics } = result;
      for (const uri of published) {
        if (!diagnostics.has(uri)) void connection.sendDiagnostics({ uri, diagnostics: [] });
      }
      for (const [uri, { version, items }] of diagnostics) {
        void connection.sendDiagnostics({ uri, version, diagnostics: [...items.values()] });
      }
      published = new Set(diagnostics.keys());
    });
  }

  documents.onDidChangeContent(refresh);
  documents.onDidClose(refresh);
  documents.onDidSave(refresh);
  connection.onDidChangeWatchedFiles(refresh);

  connection.languages.semanticTokens.on(({ textDocument: { uri } }) => {
    const document = documents.get(uri);
    if (!document || !filePath(uri)?.endsWith(".uv")) return { data: [] };
    const builder = new SemanticTokensBuilder();
    const text = document.getText();
    for (const { kind, start, end } of highlightSyntax(text)) {
      const tokenType = tokenTypes.indexOf(kind);
      for (const part of text.slice(start, end).matchAll(/[^\r\n]+/gu)) {
        const { line, character } = document.positionAt(start + part.index);
        builder.push(line, character, part[0].length, tokenType, 0);
      }
    }
    return builder.build();
  });

  connection.onDocumentSymbol(({ textDocument: { uri } }) => {
    const document = documents.get(uri);
    if (!document || !filePath(uri)?.endsWith(".uv")) return [];
    try {
      const { ast } = parseSpecification(document.getText(), uri);
      return ast.modules.map((module) => {
        const declarations = module.declarations.map((declaration) => symbol(declaration, SymbolKind.TypeParameter));
        const refinements = (module.refinements ?? []).map((refinement) => symbol(refinement, SymbolKind.Function));
        return symbol(module, SymbolKind.Module, [...declarations, ...refinements].sort((a, b) =>
          document.offsetAt(a.range.start) - document.offsetAt(b.range.start)));
      });
    } catch (error) {
      if (error instanceof SpecificationError) return [];
      throw error;
    }
  });

  connection.onDefinition(async ({ textDocument: { uri }, position }) => {
    let current, result;
    do {
      current = analysis;
      result = await current;
    } while (current !== analysis);
    const source = result?.sources.find((entry) => entry.uri === uri);
    const graph = source && result.graphs.get(source.path);
    if (!graph) return null;
    const offset = documents.get(uri)?.offsetAt(position);
    const contains = ({ span }) => span.file === source.path && span.start.offset <= offset && offset < span.end.offset;
    const id = graph.lexicalReferences.find(contains)?.bindingId ?? graph.references.find(contains)?.targetId;
    const target = id && graph.symbols.find(({ id: symbolId }) => symbolId === id);
    if (!target) return null;
    return Location.create(result.open.get(target.span.file)?.uri ?? pathToFileURL(result.external.get(target.span.file) ?? resolve(projectRoot, target.span.file)).href, range(target.span));
  });

  documents.listen(connection);
  connection.listen();
}
