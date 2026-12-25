import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createRequire, isBuiltin } from "node:module";
import { isAbsolute, matchesGlob, relative, resolve, sep } from "node:path";

const programs = new WeakMap();
const incomplete = (reason) => ({ status: "incomplete", reason });
const sourceExtension = /\.[cm]?[jt]sx?$/u;

function projectPath(root, path) {
  const name = relative(root, path);
  return !name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)
    ? undefined : name.split(sep).join("/");
}

function programFor({ root, files, run, sourceDigests }) {
  if (run && programs.has(run)) return programs.get(run);
  const require = createRequire(resolve(root, "unvibe.plugins.json"));
  let ts;
  try { ts = require("typescript"); }
  catch { return incomplete("Cannot load the project's TypeScript compiler"); }
  if (typeof ts.createProgram !== "function" || typeof ts.resolveModuleName !== "function") {
    return incomplete("The project's TypeScript package does not provide the compiler API");
  }
  if (files.some((file) => !sourceExtension.test(file))) return incomplete("The selected source set contains a non-JS/TS file");
  const config = resolve(root, "tsconfig.json");
  let options = { allowJs: true, noEmit: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext };
  if (existsSync(config)) {
    const read = ts.readConfigFile(config, ts.sys.readFile);
    if (read.error) return incomplete(ts.flattenDiagnosticMessageText(read.error.messageText, "\n"));
    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, root, { noEmit: true }, config);
    if (parsed.errors.length) return incomplete(ts.flattenDiagnosticMessageText(parsed.errors[0].messageText, "\n"));
    if (parsed.projectReferences?.length) return incomplete("TypeScript project references are outside the observation scope");
    options = parsed.options;
  }
  const sources = files.map((file) => resolve(root, file));
  const host = ts.createCompilerHost(options);
  let changed;
  if (sourceDigests) {
    const read = host.readFile.bind(host);
    const requested = new Set(sources);
    host.readFile = (name) => {
      const absolute = resolve(root, name);
      if (!requested.has(absolute)) return read(name);
      const file = projectPath(root, absolute);
      const bytes = readFileSync(absolute);
      if (createHash("sha256").update(bytes).digest("hex") !== sourceDigests[file]) changed = file;
      // Use the bytes just fingerprinted, with the BOM rules of the Node compiler host.
      if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.toString("utf16le", 2);
      if (bytes[0] === 0xfe && bytes[1] === 0xff) {
        return Buffer.from(bytes.subarray(2, bytes.length & ~1)).swap16().toString("utf16le");
      }
      return bytes.toString("utf8", bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0);
    };
  }
  const program = ts.createProgram(sources, options, host);
  if (changed) return { status: "input-drift", reason: `TypeScript consumed a changed source file: ${changed}` };
  const selected = sources.map((file) => program.getSourceFile(file));
  if (selected.some((file) => !file)) return incomplete("The compiler omitted a selected source file");
  if (selected.some((file) => program.getSyntacticDiagnostics(file).length)) return incomplete("A selected source file has a syntax error");
  const names = new Map(Object.entries(ts.SyntaxKind).filter(([name, value]) => typeof value === "number" && !/^(?:First|Last|Count)/u.test(name))
    .map(([name, value]) => [value, name]));
  const result = { ts, program, selected, names };
  if (run) programs.set(run, result);
  return result;
}

function controlBodies(ts, node) {
  if (ts.isIfStatement(node)) return [
    { branch: "then", body: node.thenStatement },
    ...(node.elseStatement ? [{ branch: "else", body: node.elseStatement }] : []),
  ];
  if (ts.isIterationStatement(node, false)) return [{ branch: "body", body: node.statement }];
  return [];
}

function declarationName(node) {
  const parent = node.parent;
  return parent?.name === node && !("expression" in parent);
}

function statementSymbols(ts, checker, root, statement) {
  const reads = new Set();
  function visit(node) {
    if (ts.isFunctionLike(node)) return;
    if (ts.isIdentifier(node) && (!declarationName(node) || ts.isShorthandPropertyAssignment(node.parent))) {
      const parent = node.parent;
      const writeOnly = ts.isBinaryExpression(parent) && parent.left === node && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken;
      const symbol = ts.isShorthandPropertyAssignment(parent) ? checker.getShorthandAssignmentValueSymbol(parent) : checker.getSymbolAtLocation(node);
      const declaration = symbol?.declarations?.find((item) => ts.isVariableDeclaration(item) || ts.isParameter(item) || ts.isBindingElement(item));
      if (!writeOnly && declaration) reads.add(JSON.stringify([projectPath(root, declaration.getSourceFile().fileName) ?? declaration.getSourceFile().fileName, declaration.getStart()]));
    }
    ts.forEachChild(node, visit);
  }
  visit(statement);
  return reads;
}

function functionMetrics(ts, checker, root, node, { listValue, setValue }) {
  const sets = ts.isBlock(node.body) ? node.body.statements.map((statement) => statementSymbols(ts, checker, root, statement))
    : [statementSymbols(ts, checker, root, node.body)];
  let shared = 0n;
  // A symbol indexes the previous statements that read it. Count each pair
  // once even when the statements share several symbols.
  const readers = new Map();
  for (const [index, uses] of sets.entries()) {
    const seen = new Set();
    for (const symbol of uses) {
      const prior = readers.get(symbol) ?? [];
      for (const position of prior) seen.add(position);
      prior.push(index);
      readers.set(symbol, prior);
    }
    shared += BigInt(seen.size);
  }
  const count = BigInt(sets.length);
  return {
    parameterCount: BigInt(node.parameters.filter(({ name }) => name.getText() !== "this").length),
    statementReads: listValue(sets.map((uses) => setValue(uses))), sharedPairs: shared, totalPairs: count * (count - 1n) / 2n,
  };
}

function typeOnly(ts, statement) {
  if (ts.isImportDeclaration(statement)) {
    const clause = statement.importClause;
    return !!clause && (clause.isTypeOnly || (!clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)
      && clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((item) => item.isTypeOnly)));
  }
  return statement.isTypeOnly || (!!statement.exportClause && ts.isNamedExports(statement.exportClause)
    && statement.exportClause.elements.length > 0 && statement.exportClause.elements.every((item) => item.isTypeOnly));
}

function dependency(ts, program, root, file, statement) {
  const specifier = statement.moduleSpecifier.text;
  const mode = ts.getModeForUsageLocation?.(file, statement.moduleSpecifier, program.getCompilerOptions());
  const module = ts.resolveModuleName(specifier, file.fileName, program.getCompilerOptions(), ts.sys, undefined, undefined, mode).resolvedModule;
  if (!module && !isBuiltin(specifier)) return undefined;
  const target = module && projectPath(root, realpathSync(module.resolvedFileName));
  const external = !target || target.split("/").includes("node_modules") || !!module?.isExternalLibraryImport;
  return { source: projectPath(root, file.fileName), target: external ? specifier : target, specifier, external, typeOnly: !!typeOnly(ts, statement) };
}

const pathPattern = (value) => typeof value === "string" && !/[\\:\x00-\x1f]/u.test(value) &&
  value.split("/").every((part) => part && part !== "." && part !== "..");

function observe(request, host) {
  const { decodeValue, encodeValue, readRecord, recordValue, setValue } = host;
  const state = programFor(request);
  if (state.status) return state;
  const { ts, program, selected, names } = state;
  const scoped = request.capability === "typescript.projectDependencies";
  const scope = scoped ? readRecord(decodeValue(request.argument)) : undefined;
  if (scoped && (!scope || !pathPattern(scope.fromPattern) || !pathPattern(scope.targetPattern))) {
    return incomplete("Invalid dependency scope patterns");
  }
  const selection = new Set(request.files);
  const files = scope ? selected.filter((file) => matchesGlob(projectPath(request.root, file.fileName), scope.fromPattern)) : selected;
  if (scope && !files.length) return incomplete("No selected source matches the dependency scope");
  const checker = () => program.getTypeChecker();
  const rows = [];
  let missing;
  for (const file of files) {
    const name = projectPath(request.root, file.fileName);
    function add(value, node) {
      const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
      rows.push({ value: encodeValue(recordValue(value)), location: { file: name, line: line + 1, column: character + 1 } });
    }
    if (request.capability === "typescript.keywords") {
      function tokens(node) {
        if (node.kind >= ts.SyntaxKind.FirstKeyword && node.kind <= ts.SyntaxKind.LastKeyword) {
          add({ text: node.getText(file) }, node);
        }
        for (const child of node.getChildren(file)) tokens(child);
      }
      tokens(file);
      continue;
    }
    function visit(node, ancestors = []) {
      const kind = names.get(node.kind) ?? ts.SyntaxKind[node.kind];
      switch (request.capability) {
        case "typescript.ast": {
          let declaration = kind;
          if (ts.isVariableDeclarationList(node)) {
            declaration = node.flags & ts.NodeFlags.Const ? "ConstDeclaration" : node.flags & ts.NodeFlags.Let ? "LetDeclaration" : "VarDeclaration";
          }
          add({ kind: declaration, ancestorsInFunction: setValue(ancestors) }, node);
          break;
        }
        case "typescript.controlBodies":
          for (const { branch, body } of controlBodies(ts, node)) {
            add({ kind, branch, statementCount: BigInt(ts.isBlock(body) ? body.statements.length : 1) }, body);
          }
          break;
        case "typescript.identifiers":
          if (ts.isIdentifier(node)) add({ name: node.text }, node);
          break;
        case "typescript.directCalls":
          if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) add({ name: node.expression.text }, node);
          break;
        case "typescript.imports":
        case "typescript.projectDependencies":
        case "typescript.dependencies":
          if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
            if (request.capability === "typescript.imports") {
              if (ts.isExportDeclaration(node)) missing = `A re-export in ${name} is outside the static import-literal scope`;
              else add({ specifier: node.moduleSpecifier.text, typeOnly: !!typeOnly(ts, node) }, node);
              break;
            }
            const edge = dependency(ts, program, request.root, file, node);
            if (!edge) missing = `Cannot resolve ${node.moduleSpecifier.text} in ${name}`;
            else if (!scope) add(edge, node);
            else if (edge.external || !selection.has(edge.target)) missing = `Dependency missing from selected source set: ${name} → ${edge.specifier}`;
            else add({ ...edge, targetMatches: matchesGlob(edge.target, scope.targetPattern) }, node);
          } else if (ts.isImportEqualsDeclaration(node) || ts.isCallExpression(node) &&
              (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === "require")) {
            missing = `An import in ${name} is outside the static ESM observation scope`;
          }
          break;
        case "typescript.functions":
          if (ts.isFunctionLike(node) && node.body) add(functionMetrics(ts, checker(), request.root, node, host), node);
          break;
        case "typescript.memberCalls":
          if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
            const type = checker().getTypeAtLocation(node.expression.expression);
            if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.TypeParameter) || type.isUnionOrIntersection()) {
              missing = `Cannot determine a member call receiver in ${name}`;
            } else {
              add({ name: node.expression.name.text, receiverIsArray: checker().isArrayType(type) || checker().isTupleType(type) }, node);
            }
          } else if (ts.isCallExpression(node) && ts.isElementAccessExpression(node.expression)) {
            missing = `A computed member call in ${name} is outside the observation scope`;
          }
          break;
        default: return;
      }
      const parents = ts.isFunctionLike(node) ? [] : [...ancestors, kind];
      ts.forEachChild(node, (child) => visit(child, parents));
    }
    visit(file);
  }
  return missing ? incomplete(missing) : { status: "complete", rows };
}
export default {
  run({ kind, request, host }) {
    if (kind !== "observation") throw new TypeError("TypeScript plugin requires an observation request");
    return { kind, batch: observe(request, host) };
  },
};
