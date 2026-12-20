import { Unvibe_v8Lexer } from "../generated/Unvibe_v8Lexer.ts";
import { Unvibe_v8Parser } from "../generated/Unvibe_v8Parser.ts";
import { rules, type Document, type Trivia } from "../core/model.ts";
import { parseSource } from "./parse-source.ts";
import { buildAst } from "./build-ast.ts";
import type { SourceAst } from "../core/ast.ts";

export type V8Document = Document & Readonly<{ trivia: readonly Trivia[]; ast: SourceAst }>;

/** Parse canonical v8 source. This does not resolve names or validate semantics. */
export function parseSpecification(source: string, file: string): V8Document {
  const parsed = parseSource(source, file, {
    Lexer: Unvibe_v8Lexer,
    Parser: Unvibe_v8Parser,
    member(wrapper) {
      const [body] = rules(wrapper, "typeDecl");
      return body && { body, kind: "type" };
    },
  });
  return { ...parsed, ast: buildAst(parsed) };
}
