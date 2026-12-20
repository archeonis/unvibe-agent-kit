import type { AstDeclaration, AstModule } from "./ast.ts";
import type { Span, Specification } from "./model.ts";

export const referenceKey = ({ span }: { span: Span }): string => `${span.file}\0${span.start.offset}`;

/** Look up a parsed type declaration by the identity returned by the linker. */
export function findAstDeclaration(spec: Specification, id: string): AstDeclaration | undefined {
  const target = findAstTarget(spec, id);
  return target?.kind === "type" ? target : undefined;
}

/** Resolve either a module or a type AST node by its linked identity. */
export function findAstTarget(spec: Specification, id: string): AstDeclaration | AstModule | undefined {
  for (const { ast } of spec.files) for (const module of ast.modules) {
    if (module.id === id) return module;
    const declaration = module.declarations.find((candidate) => candidate.id === id);
    if (declaration) return declaration;
  }
}

/** Index resolved identities without reimplementing lexical or module resolution. */
export function indexSpecification(spec: Specification) {
  return {
    declarations: new Map(spec.files.flatMap(({ ast }) => ast.modules.flatMap(({ declarations }) => declarations.map((declaration) => [declaration.id, declaration] as const)))),
    references: new Map(spec.references.map((reference) => [referenceKey(reference), reference])),
  };
}
