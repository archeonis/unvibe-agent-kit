import type { Span, Specification } from "./model.ts";

export const referenceKey = ({ span }: { span: Span }): string => `${span.file}\0${span.start.offset}`;

/** Index resolved identities without reimplementing lexical or module resolution. */
export function indexSpecification(spec: Specification) {
  return {
    declarations: new Map(spec.files.flatMap((file) => file.declarations.map((declaration) => [declaration.id, declaration] as const))),
    references: new Map(spec.references.map((reference) => [referenceKey(reference), reference])),
  };
}
