import { UnvibeLexer } from "../generated/UnvibeLexer.ts";
import { UnvibeParser } from "../generated/UnvibeParser.ts";
import { rules, type Document, type MemberKind, type RuleNode } from "../core/model.ts";
import { parseSource } from "./parse-source.ts";

const memberKinds: Readonly<Record<string, MemberKind>> = {
  typeDecl: "type", termDecl: "term", predicateDecl: "predicate", refinementDecl: "refinement",
};

/** Temporary private frontend for the v7 loader until its remaining consumers migrate. */
export function parseLegacySpecification(source: string, file: string): Document {
  const { trivia: _, ...document } = parseSource(source, file, {
    Lexer: UnvibeLexer,
    Parser: UnvibeParser,
    member(wrapper) {
      const [declaration] = rules(wrapper, "declaration");
      const body = declaration?.children[0] as RuleNode | undefined;
      return body && { body, kind: memberKinds[body.rule] };
    },
  });
  return document;
}
