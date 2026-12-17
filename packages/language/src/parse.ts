import { BaseErrorListener, CharStream, CommonTokenStream, ParserRuleContext, TerminalNode, Token } from "antlr4ng";
import { UnvibeLexer } from "./generated/UnvibeLexer.ts";
import { UnvibeParser } from "./generated/UnvibeParser.ts";
import { atStart, declarationId, nameOf, rules, SpecificationSyntaxError, tokens, tokenValue, type Comment, type Declaration, type Document, type MemberKind, type Position, type RuleNode, type Span, type SyntaxNode, type TokenNode } from "./model.ts";

const memberKinds: Readonly<Record<string, MemberKind>> = {
  typeDecl: "type", operation: "operation", typestate: "typestate", session: "session", role: "role",
  composition: "composition", refinement: "refinement", constraint: "constraint", predicateDecl: "predicate",
};

export function parseSpecification(source: string, file: string): Document {
  // ANTLR indexes the code-point stream; public locations index the JS string.
  const offsets = [0];
  const lineStarts = [0];
  let length = 0;
  for (const character of source) {
    length += character.length;
    offsets.push(length);
    if (character === "\n" || character === "\r" && source[length] !== "\n") lineStarts.push(length);
  }
  function position(codePoint: number): Position {
    const offset = offsets[Math.min(codePoint, offsets.length - 1)];
    let from = 0;
    let to = lineStarts.length;
    while (from + 1 < to) {
      const middle = Math.floor((from + to) / 2);
      if (lineStarts[middle] <= offset) from = middle;
      else to = middle;
    }
    return { offset, line: from + 1, column: offset - lineStarts[from] + 1 };
  }
  function span(first: Token | null, last: Token | null): Span {
    if (!first) return atStart(file);
    return { file, start: position(first.start), end: position(Math.max(first.start, (last?.stop ?? first.stop) + 1)) };
  }
  const input = CharStream.fromString(source);
  const lexer = new UnvibeLexer(input);
  const errors = new class extends BaseErrorListener {
    override syntaxError(_recognizer: unknown, symbol: Token | null, _line: number, _column: number, message: string): never {
      const location = symbol ? span(symbol, symbol)
        : { file, start: position(lexer.tokenStartCharIndex), end: position(input.index + 1) };
      throw new SpecificationSyntaxError(`Syntax error: ${message}`, location);
    }
  }();
  lexer.removeErrorListeners();
  lexer.addErrorListener(errors);
  const stream = new CommonTokenStream(lexer);
  const parser = new UnvibeParser(stream);
  parser.removeErrorListeners();
  parser.addErrorListener(errors);

  function convert(node: ParserRuleContext): RuleNode {
    const children: SyntaxNode[] = [];
    for (const child of node.children) {
      if (child instanceof ParserRuleContext) {
        children.push(convert(child));
        continue;
      }
      if (!(child instanceof TerminalNode)) throw new Error("Unexpected ANTLR parse node");
      const token = child.symbol;
      if (token.type === Token.EOF) continue;
      const location = span(token, token);
      const type = parser.vocabulary.getSymbolicName(token.type)!;
      const text = source.slice(location.start.offset, location.end.offset);
      const syntax: TokenNode = { kind: "token", type, text, span: location };
      switch (type) {
        case "STRING": children.push({ ...syntax, value: tokenValue(syntax) }); break;
        case "UINT": children.push({ ...syntax, value: text }); break;
        case "TRUE": children.push({ ...syntax, value: true }); break;
        case "FALSE": children.push({ ...syntax, value: false }); break;
        case "NULL": children.push({ ...syntax, value: null }); break;
        default: children.push(syntax);
      }
    }
    return { kind: "rule", rule: parser.ruleNames[node.ruleIndex], span: span(node.start, node.stop), children };
  }
  const program = convert(parser.program());
  const comments: Comment[] = [];
  for (const token of stream.getTokens()) {
    const type = token.type === UnvibeLexer.HASH_COMMENT ? "HASH_COMMENT"
      : token.type === UnvibeLexer.BLOCK_COMMENT ? "BLOCK_COMMENT" : undefined;
    if (!type) continue;
    const location = span(token, token);
    comments.push({ type, text: source.slice(location.start.offset, location.end.offset), span: location });
  }

  const declarations: Declaration[] = [];
  let metadata: RuleNode | undefined;
  function description(node: RuleNode | undefined): { description?: string } {
    return node ? { description: tokenValue(tokens(node)[1]) } : {};
  }
  for (const syntax of program.children) {
    if (syntax.kind !== "rule") continue;
    if (syntax.rule === "metadata") {
      metadata = syntax;
      continue;
    }
    if (syntax.rule !== "moduleDecl" && syntax.rule !== "externalModule") continue;
    const name = nameOf(rules(syntax, "name")[0]);
    const segments = [name] as const;
    const id = declarationId(segments);
    const module = { name, segments, id, ownerId: null, syntax, ...description(metadata) };
    if (syntax.rule === "externalModule") {
      const adapter = tokens(syntax).find(({ type }) => type === "STRING")!;
      declarations.push({ ...module, kind: "externalModule", adapter: tokenValue(adapter) });
    } else {
      declarations.push({ ...module, kind: "module" });
    }
    metadata = undefined;
    for (const member of rules(syntax, "moduleMember")) {
      const [declaration] = rules(member, "declaration");
      if (!declaration) continue;
      const body = declaration.children.find((child): child is RuleNode => child.kind === "rule" && child.rule !== "metadata")!;
      const memberName = nameOf(rules(body, "name")[0]);
      const memberSegments = [name, memberName] as const;
      declarations.push({
        name: memberName, id: declarationId(memberSegments), segments: memberSegments, ownerId: id,
        kind: memberKinds[body.rule], syntax: body, ...description(rules(declaration, "metadata")[0]),
      });
    }
  }
  return {
    path: file, syntax: program, comments, declarations,
    imports: rules(program, "importDecl").map((node) => {
      const [wildcard] = rules(node, "wildcardReference");
      if (wildcard) return { module: nameOf(rules(wildcard, "name")[0]), span: wildcard.span };
      const token = tokens(node)[1];
      return { path: tokenValue(token), span: token.span };
    }),
  };
}
