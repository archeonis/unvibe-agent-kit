import { Unvibe_v8Lexer } from "../generated/Unvibe_v8Lexer.ts";
import { Unvibe_v8Parser } from "../generated/Unvibe_v8Parser.ts";
import { rules, type Document, type Trivia } from "../core/model.ts";
import { parseSource } from "./parse-source.ts";

export type V8Document = Document & Readonly<{ trivia: readonly Trivia[] }>;

/** Parse canonical v8 source. This does not resolve names or validate semantics. */
export function parseSpecification(source: string, file: string): V8Document {
  return parseSource(source, file, {
    Lexer: Unvibe_v8Lexer,
    Parser: Unvibe_v8Parser,
    member(wrapper) {
      const [body] = rules(wrapper, "typeDecl");
      return body && { body, kind: "type" };
    },
  });
}
