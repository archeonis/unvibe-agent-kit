import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { encodePoint, loadModel, selectDeclaration } from "@archeonis/unvibe-language";
import { pointOracleFromSpecification } from "../packages/kernel/dist/specification/point-oracle.js";

const require = createRequire(new URL("../plugins/plugin-typescript/package.json",import.meta.url));
const ts = require("typescript");
const limits = Object.freeze({bytes:16_384,syntaxNodes:256,comparisons:32,candidates:97});
const fragment = "one exported bigint function with nested branches over literal bigint comparisons and bigint addition or subtraction";
class Unsupported extends Error {}

function inspect(source, name) {
  function requireSyntax(condition) {
    if (!condition) throw new Unsupported("Outside the supported pure numeric TypeScript fragment");
  }
  requireSyntax(Buffer.byteLength(source) <= limits.bytes);
  const ast = ts.createSourceFile("subject.ts",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  requireSyntax(!ast.parseDiagnostics.length && ast.statements.length === 1);
  const fn = ast.statements[0];
  requireSyntax(ts.isFunctionDeclaration(fn) && fn.name?.text === name && fn.body &&
    fn.modifiers?.length === 1 && fn.modifiers[0].kind === ts.SyntaxKind.ExportKeyword &&
    fn.parameters.length === 1 && !fn.typeParameters && !fn.asteriskToken && fn.type?.kind === ts.SyntaxKind.BigIntKeyword);
  const [parameter] = fn.parameters;
  requireSyntax(ts.isIdentifier(parameter.name) && parameter.type?.kind === ts.SyntaxKind.BigIntKeyword &&
    !parameter.dotDotDotToken && !parameter.questionToken && !parameter.initializer && !parameter.modifiers);
  const comparisons = new Set([ts.SyntaxKind.LessThanToken,ts.SyntaxKind.LessThanEqualsToken,ts.SyntaxKind.GreaterThanToken,
    ts.SyntaxKind.GreaterThanEqualsToken,ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken]);
  const thresholds = [];
  let checked = 0;
  let guardedComparisons = 0;
  function tick() {
    if (++checked > limits.syntaxNodes) throw new Unsupported("Syntax work limit reached");
  }
  function literal(node) {
    const negative = ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken;
    const value = negative ? node.operand : node;
    if (!ts.isBigIntLiteral(value) || !/^(?:0|[1-9][0-9]{0,30})n$/u.test(value.getText(ast))) return undefined;
    return BigInt((negative ? "-" : "")+value.getText(ast).slice(0,-1));
  }
  function variable(node) { return ts.isIdentifier(node) && node.text === parameter.name.text; }
  function expression(node) {
    tick();
    if (variable(node) || literal(node) !== undefined) return;
    if (ts.isParenthesizedExpression(node)) return expression(node.expression);
    requireSyntax(ts.isBinaryExpression(node) && [ts.SyntaxKind.PlusToken,ts.SyntaxKind.MinusToken].includes(node.operatorToken.kind));
    expression(node.left);
    expression(node.right);
  }
  function branch(node) {
    tick();
    if (ts.isBlock(node)) {
      requireSyntax(node.statements.length === 1);
      return branch(node.statements[0]);
    }
    if (ts.isReturnStatement(node) && node.expression) return expression(node.expression);
    requireSyntax(ts.isIfStatement(node) && node.elseStatement && ts.isBinaryExpression(node.expression));
    const {left,right,operatorToken} = node.expression;
    const threshold = variable(left) ? literal(right) : variable(right) ? literal(left) : undefined;
    requireSyntax(threshold !== undefined && comparisons.has(operatorToken.kind));
    if (++guardedComparisons > limits.comparisons) throw new Unsupported("Comparison limit reached");
    thresholds.push(threshold);
    branch(node.thenStatement);
    branch(node.elseStatement);
  }
  branch(fn.body);
  return [...new Set([0n,...thresholds.flatMap(value=>[value,value-1n,value+1n])])].slice(0,limits.candidates);
}

export async function symbolicBoundaries({file,symbol,contract,baseline=[],replay}) {
  const started = performance.now();
  const report = () => ({fragment,limits,environment:"exact bigint arithmetic without external bindings",elapsedMs:performance.now()-started});
  try {
    const input = await open(file,"r");
    const buffer = Buffer.alloc(limits.bytes+1);
    let bytesRead = 0;
    try {
      while (bytesRead < buffer.length) {
        const chunk = await input.read({buffer,offset:bytesRead,length:buffer.length-bytesRead});
        if (!chunk.bytesRead) break;
        bytesRead += chunk.bytesRead;
      }
    }
    finally { await input.close(); }
    if (bytesRead > limits.bytes) throw new Unsupported("Source size limit reached");
    const source = buffer.toString("utf8",0,bytesRead);
    const sourceDigest = createHash("sha256").update(buffer.subarray(0,bytesRead)).digest("hex");
    const candidates = inspect(source,symbol);
    const loaded = await loadModel(contract);
    if (loaded.status !== "loaded") throw new Unsupported(loaded.diagnostics[0]?.reason ?? "The linked contract is unavailable");
    const {model} = loaded;
    const {target:declaration} = selectDeclaration(model.specification,contract.declaration,contract.entry);
    const identity = {sourceDigest,modelDigest:model.digest,claim:declaration.id};
    const oracle = pointOracleFromSpecification(model.specification,contract);
    if (oracle.parameters.length !== 1) throw new Unsupported("The linked point contract must have one argument");
    const executable = stripTypeScriptTypes(source,{mode:"strip"});
    const target = await import("data:text/javascript;base64,"+Buffer.from(executable).toString("base64"));
    function sample(inputs) {
      let checked = 0;
      let skipped = 0;
      for (const value of inputs) {
        if (!oracle.admits([value])) { skipped++; continue; }
        checked++;
        const observed = target[symbol](value);
        const supported = oracle.judge([value],observed);
        if (!supported.ok) {
          return {checked,skipped,case:{input:String(value),expected:encodePoint(oracle.expected([value])),
            observed:encodePoint(observed),...identity,reason:supported.reason}};
        }
      }
      return {checked,skipped};
    }
    if (replay) {
      if (Object.keys(identity).some(key=>replay[key] !== identity[key]) ||
          typeof replay.input !== "string" || !/^-?[0-9]{1,32}$/u.test(replay.input)) {
        return {...report(),status:"open",reason:"The counterexample does not identify this source, linked model and claim"};
      }
      const result = sample([BigInt(replay.input)]);
      const repeated = result.case && ["input","expected","observed","reason"].every(key=>result.case[key] === replay[key]);
      return {...report(),status:repeated ? "refuted" : "open",replayed:!!repeated,...result};
    }
    if (baseline.length > limits.candidates || baseline.some(value=>typeof value !== "bigint")) throw new Unsupported("Invalid fixed sample");
    const fixedSample = sample(baseline);
    const generated = sample(candidates);
    return {...report(),status:generated.case ? "refuted" : "sampled",fixedSample,generated};
  } catch (error) {
    if (error instanceof Unsupported || error?.name === "OracleError") return {...report(),status:"open",reason:error.message};
    throw error;
  }
}
