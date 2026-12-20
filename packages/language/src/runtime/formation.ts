import type { SemanticDiagnostic } from "../core/diagnostics.ts";
import type { Specification } from "../core/model.ts";
import { compileDeclaration } from "./scalar.ts";

/** Form every declaration in the linked graph. This does not execute point contracts or truth claims. */
export function validateFormation(spec: Specification): {
  formed: number;
  diagnostics: readonly Readonly<{ declarationId: string; diagnostic: SemanticDiagnostic }>[];
} {
  const diagnostics: { declarationId: string; diagnostic: SemanticDiagnostic }[] = [];
  let formed = 0;
  for (const { ast } of spec.files) for (const { declarations } of ast.modules) {
    for (const declaration of declarations) {
      const result = compileDeclaration(spec, declaration.id);
      if (result.kind === "formed") formed++;
      else diagnostics.push({ declarationId: declaration.id, diagnostic: result });
    }
  }
  return { formed, diagnostics };
}
