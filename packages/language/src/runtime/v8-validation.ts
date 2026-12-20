import type { SemanticDiagnostic } from "../core/diagnostics.ts";
import type { Specification } from "../core/model.ts";
import { compileV8Declaration } from "./v8-scalar.ts";

/** Form every declaration in the linked graph. This does not execute point contracts or truth claims. */
export function validateV8Formation(spec: Specification): {
  formed: number;
  diagnostics: readonly Readonly<{ declarationId: string; diagnostic: SemanticDiagnostic }>[];
} {
  if (spec.revision !== "v8") throw new TypeError("Expected a linked v8 specification");
  const diagnostics: { declarationId: string; diagnostic: SemanticDiagnostic }[] = [];
  let formed = 0;
  for (const { declarations } of spec.files) {
    for (const declaration of declarations) {
      if (declaration.kind === "module") continue;
      const result = compileV8Declaration(spec, declaration.id);
      if (result.kind === "formed") formed++;
      else diagnostics.push({ declarationId: declaration.id, diagnostic: result });
    }
  }
  return { formed, diagnostics };
}
