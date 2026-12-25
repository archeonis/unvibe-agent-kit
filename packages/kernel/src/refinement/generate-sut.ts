import { realpath } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { formRefinement, RecordPoint, type PointShape, type ResolvedModel, type AstRefinement } from "@archeonis/unvibe-language";
import { loadConcreteModel } from "./concrete-model.ts";
import { resolveLinkedPoint } from "./linked-point.ts";

const scalars = new Map([
  ["Int","bigint"],["String","string"],["Bool","boolean"],["Null","null"],["Unit","undefined"],
]);

function typescript(shape: PointShape | undefined, numbers = false): string {
  if (!shape) throw new TypeError("The refinement does not specify a TypeScript point shape");
  if (shape.sort === "Int" && numbers) return "number";
  const scalar = scalars.get(shape.sort);
  if (scalar) return scalar;
  switch (shape.sort) {
    case "Record": return `{ ${(shape.fields ?? []).map(({name,shape}) =>
      `readonly ${JSON.stringify(name)}: ${typescript(shape,numbers)};`).join(" ")} }`;
    case "List": return `ReadonlyArray<${typescript(shape.element,numbers)}>`;
    case "Set": return `ReadonlySet<${typescript(shape.element,numbers)}>`;
    case "Map": return `ReadonlyMap<${typescript(shape.key,numbers)}, ${typescript(shape.element,numbers)}>`;
    // A union with no single public host shape is represented as unknown.
    case "Dynamic":
    case "Sum":
    case "Quote": return "unknown";
    default: throw new TypeError(`Unsupported TypeScript point shape: ${shape.sort}`);
  }
}

function commandType(shape: PointShape) {
  if (shape.sort !== "Sum" || !shape.fields?.length) throw new TypeError("Expected a finite set of command variants");
  return shape.fields.map(({name,shape}) =>
    `{ readonly tag: ${JSON.stringify(name)}; readonly payload: ${typescript(shape)} }`).join("\n  | ");
}

const field = (shape: PointShape | undefined, name: string) =>
  shape?.fields?.find((field) => field.name === name)?.shape;

function statefulInterface({command,state,output,poll}: {
  command: string; state: string; output: string; poll?: string;
}) {
  return `import type { StateObservable } from "@archeonis/unvibe-sut-api";

export type Command = ${command};
export type State = ${state};
export type Output = ${output};

export interface Sut extends StateObservable<State> {
  step(command: Command): Output | Promise<Output>;${poll ? `\n  poll?(): ${poll};` : ""}
}

export type CreateSut = () => Sut | Promise<Sut>;
`;
}

export async function generateSutContract({root = process.cwd(),entry,refinement}: {root?:string;entry:string;refinement:string}) {
  const path = relative(root,resolve(root,entry)).split(sep).join("/");
  const {model} = await loadConcreteModel(await realpath(root),path);
  const {specification} = model;
  const matches = specification.files.flatMap(({ast}) =>
    ast.modules.flatMap((module) => (module.refinements ?? []).filter(({name}) => `${module.name.name}.${name.name}` === refinement)));
  if (matches.length !== 1) throw new TypeError(`${matches.length ? "Ambiguous" : "Unknown"} refinement: ${refinement}`);
  return renderSutContract(model, matches[0]).content;
}

export function renderSutContract(model: ResolvedModel, declaration: AstRefinement) {
  const { specification } = model;
  if (!("concrete" in declaration) || declaration.concrete.kind !== "concrete-artifact") {
    throw new TypeError("generate-sut requires a direct artifact refinement");
  }
  const formed = formRefinement(specification,declaration);
  if (formed.kind !== "formed") throw new TypeError(formed.reason);
  if (formed.mode === "operation" && formed.claim) {
    const scope = resolveLinkedPoint(model,declaration.span.file,{declaration:declaration.concrete.scope.segments.join(".")});
    const numbers = scope instanceof RecordPoint && scope.fields.integers === "number";
    const args = formed.claim.parameters.map((shape,index) => `arg${index}: ${typescript(shape,numbers)}`).join(", ");
    const output = typescript(formed.claim.resultShape,numbers);
    return { kind: "operation" as const, content: `export type Sut = (${args}) => ${output} | Promise<${output}>;\n` };
  }
  if (formed.mode === "behavior" && formed.claim && formed.gluing) {
    const shape = formed.claim.resultShape;
    const actions = field(shape,"actions");
    const contract = field(actions?.element,"contract");
    const visible = field(field(field(shape,"edges")?.element,"observation"),"Visible");
    const label = typescript(actions?.key ?? field(visible,"label"));
    const payload = typescript(field(field(contract,"domain")?.element,"input") ?? field(visible,"input"));
    const output = typescript(field(field(field(contract,"outcomes")?.element,"second"),"output") ?? field(visible,"output"));
    const passive = `{ readonly label: ${label}; readonly input: ${payload}; readonly output: ${output} }`;
    return { kind: "behavior" as const, content: statefulInterface({
      command:`{ readonly tag: string; readonly label: ${label}; readonly payload: ${payload} }`,
      state:typescript(formed.gluing.parameters[1]),output,poll:`${passive} | undefined | Promise<${passive} | undefined>`,
    }) };
  }
  if (formed.mode !== "traces" || !formed.step || !formed.gluing) throw new TypeError("generate-sut requires a callable or stateful artifact refinement");
  const {gluing,step} = formed;
  const result = step.resultShape?.sort === "Set" ? step.resultShape.element : step.resultShape;
  return { kind: "traces" as const, content: statefulInterface({command:`\n  | ${commandType(step.parameters[1])}`,
    state:typescript(gluing.parameters[1]),output:typescript(field(result,"output"))}) };
}
