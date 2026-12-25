import { compileDeclaration, findDeclaration, type ResolvedModel } from "@archeonis/unvibe-language";

export type DeclarationValue = Readonly<{ declaration: string }>;

export function resolveLinkedPoint(model: ResolvedModel, file: string, value: object) {
  if (!("declaration" in value) || typeof value.declaration !== "string") throw new TypeError("Expected a qualified declaration reference");
  const target = findDeclaration(model.specification,value.declaration,file);
  const compiled = compileDeclaration(model.specification,target.id);
  if (compiled.kind !== "formed" || compiled.parameters.length || compiled.annotationKind !== "point") {
    throw new TypeError(`Expected a parameterless point declaration for ${value.declaration}`);
  }
  const point = compiled.verifyAnnotation([]);
  if (point.kind !== "contract" || !point.satisfied || point.observation === undefined) {
    throw new TypeError(`Cannot resolve admitted point ${value.declaration}`);
  }
  return point.observation;
}
