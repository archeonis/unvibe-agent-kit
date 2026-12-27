import { BaseErrorListener, CharStream, CommonTokenStream, ParserRuleContext, TerminalNode, Token } from "antlr4ng";
import { atStart, declarationId, nameOf, rules, SpecificationSyntaxError, tokens, tokenValue, type Comment, type Declaration, type Document, type Position, type RuleNode, type Span, type SyntaxNode, type TokenNode, type Trivia } from "../core/model.ts";

import { UnvibeLexer } from "../generated/UnvibeLexer.ts";
import { UnvibeParser } from "../generated/UnvibeParser.ts";
import { buildAst } from "./build-ast.ts";

/** Parse canonical source without resolving names or checking semantics. */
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
    const offset = offsets[Math.max(0, Math.min(codePoint, offsets.length - 1))];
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
      const text = source.slice(location.start.offset, location.end.offset);
      const type = parser.vocabulary.getSymbolicName(token.type) ?? (/^[a-z]+$/.test(text) ? text.toUpperCase() : text);
      const syntax: TokenNode = { kind: "token", type, text, span: location };
      switch (type) {
        case "STRING": children.push({ ...syntax, value: tokenValue(syntax) }); break;
        case "INTEGER": children.push({ ...syntax, value: text }); break;
        case "TRUE": children.push({ ...syntax, value: true }); break;
        case "FALSE": children.push({ ...syntax, value: false }); break;
        case "NULL": children.push({ ...syntax, value: null }); break;
        default: children.push(syntax);
      }
    }
    return { kind: "rule", rule: parser.ruleNames[node.ruleIndex], span: span(node.start, node.stop), children };
  }
  const program = convert(parser.program());
  const trivia: Trivia[] = [];
  const comments: Comment[] = [];
  for (const token of stream.getTokens()) {
    const type = token.type === UnvibeLexer.LINE_COMMENT ? "LINE_COMMENT"
      : token.type === UnvibeLexer.BLOCK_COMMENT ? "BLOCK_COMMENT" : token.type === UnvibeLexer.WS ? "WS" : undefined;
    if (!type) continue;
    const location = span(token, token);
    const text = source.slice(location.start.offset, location.end.offset);
    if (type === "WS") trivia.push({ type, text, span: location });
    else {
      const comment: Comment = { type, text, span: location };
      trivia.push(comment);
      comments.push(comment);
    }
  }

  const declarations: Declaration[] = [];
  function description(node: RuleNode | undefined): { description?: string } {
    return node ? { description: tokenValue(tokens(node)[1]) } : {};
  }
  const topLevels = rules(program, "topLevel");
  for (const topLevel of topLevels) {
    const [syntax] = rules(topLevel, "moduleDecl");
    if (!syntax) continue;
    const name = tokens(syntax)[1].text;
    const segments = [name] as const;
    const id = declarationId(segments);
    declarations.push({ name, segments, id, ownerId: null, syntax, kind: "module", ...description(rules(topLevel, "metadata")[0]) });
    for (const member of rules(syntax, "moduleMember")) {
      const [body] = rules(member, "typeDecl");
      if (!body) continue;
      const memberName = tokens(body)[1].text;
      const memberSegments = [name, memberName] as const;
      declarations.push({
        name: memberName, id: declarationId(memberSegments), segments: memberSegments, ownerId: id,
        kind: "type", syntax: body, ...description(rules(member, "metadata")[0]),
      });
    }
  }
  const parsed = {
    path: file, syntax: program, trivia, comments, declarations,
    imports: topLevels.flatMap((node) => rules(node, "importDecl")).map((node) => {
      const [wildcard] = rules(node, "wildcard");
      if (wildcard) return { module: nameOf(wildcard), span: wildcard.span };
      const token = tokens(node)[1];
      return { path: tokenValue(token), span: token.span };
    }),
  };
  return { ...parsed, ast: buildAst(parsed) };
}
