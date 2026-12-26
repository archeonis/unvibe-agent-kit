import { CharStream, Token } from "antlr4ng";
import { UnvibeLexer } from "../generated/UnvibeLexer.ts";

export type SyntaxHighlight = Readonly<{
  kind: "keyword" | "string" | "number" | "comment" | "operator";
  start: number;
  end: number;
}>;

const symbolicOperators = new Set(["=", "!=", "<", "<=", ">", ">=", "+", "-", "++", "*", "=>", "->"]);

/** Yield lexical highlight spans in UTF-16 offsets, including in incomplete source. */
export function* highlightSyntax(source: string): IterableIterator<SyntaxHighlight> {
  const lexer = new UnvibeLexer(CharStream.fromString(source));
  lexer.removeErrorListeners();
  // ANTLR token indices count code points, while editor buffers count UTF-16 code units.
  const offsets = [0];
  let offset = 0;
  for (const character of source) {
    offset += character.length;
    offsets.push(offset);
  }
  for (let token = lexer.nextToken(); token.type !== Token.EOF; token = lexer.nextToken()) {
    let kind: SyntaxHighlight["kind"];
    switch (token.type) {
      case UnvibeLexer.LINE_COMMENT:
      case UnvibeLexer.BLOCK_COMMENT: kind = "comment"; break;
      case UnvibeLexer.STRING: kind = "string"; break;
      case UnvibeLexer.INTEGER: kind = "number"; break;
      default: {
        const literal = lexer.vocabulary.getLiteralName(token.type)?.slice(1, -1);
        if (!literal) continue;
        if (/^[a-z]+$/u.test(literal)) kind = "keyword";
        else if (symbolicOperators.has(literal)) kind = "operator";
        else continue;
      }
    }
    yield { kind, start: offsets[token.start], end: offsets[token.stop + 1] };
  }
}
