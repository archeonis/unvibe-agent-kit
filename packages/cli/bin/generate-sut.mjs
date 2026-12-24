import { formRefinement, loadModel } from "@archeonis/unvibe-language";

const scalars = new Map([
  ["Int","bigint"],["String","string"],["Bool","boolean"],["Null","null"],["Unit","undefined"],
]);

function typescript(shape) {
  if (!shape) throw new TypeError("The refinement does not specify a TypeScript point shape");
  const scalar = scalars.get(shape.sort);
  if (scalar) return scalar;
  switch (shape.sort) {
    case "Record": return `{ ${(shape.fields ?? []).map(({name,shape}) =>
      `readonly ${JSON.stringify(name)}: ${typescript(shape)};`).join(" ")} }`;
    case "List": return `ReadonlyArray<${typescript(shape.element)}>`;
    case "Set": return `ReadonlySet<${typescript(shape.element)}>`;
    case "Map": return `ReadonlyMap<${typescript(shape.key)}, ${typescript(shape.element)}>`;
    default: throw new TypeError(`Unsupported TypeScript point shape: ${shape.sort}`);
  }
}

function commandType(shape) {
  if (shape.sort !== "Sum" || !shape.fields?.length) throw new TypeError("Expected a finite set of command variants");
  return shape.fields.map(({name,shape}) =>
    `{ readonly tag: ${JSON.stringify(name)}; readonly payload: ${typescript(shape)} }`).join("\n  | ");
}

export async function generateSut({root,entry,refinement}) {
  const loaded = await loadModel({projectRoot:root ?? process.cwd(),specification:entry});
  if (loaded.status !== "loaded") throw new TypeError(loaded.reason ?? "Could not load the refinement specification");
  const {specification} = loaded.model;
  const matches = specification.files.flatMap(({ast}) =>
    ast.modules.flatMap((module) => (module.refinements ?? []).filter(({name}) => `${module.name.name}.${name.name}` === refinement)));
  if (matches.length !== 1) throw new TypeError(`${matches.length ? "Ambiguous" : "Unknown"} refinement: ${refinement}`);
  const declaration = matches[0];
  if (declaration.mode !== "traces" || declaration.concrete.kind !== "concrete-artifact") {
    throw new TypeError("generate-sut requires a direct initial/step artifact refinement");
  }
  const formed = formRefinement(specification,declaration);
  if (formed.kind !== "formed") throw new TypeError(formed.reason);
  const {gluing,step} = formed;
  const result = step.resultShape?.sort === "Set" ? step.resultShape.element : step.resultShape;
  const output = result?.fields?.find(({name}) => name === "output")?.shape;
  return `import type { StateObservable } from "@archeonis/unvibe-sut-api";

export type Command =
  | ${commandType(step.parameters[1])};
export type State = ${typescript(gluing.parameters[1])};
export type Output = ${typescript(output)};

export interface Sut extends StateObservable<State> {
  step(command: Command): Output | Promise<Output>;
}

export type CreateSut = () => Sut | Promise<Sut>;
`;
}
