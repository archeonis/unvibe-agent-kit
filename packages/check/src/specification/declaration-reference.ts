import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { rules, selectDeclaration, tokens, type Declaration, type RuleNode, type Specification, type SyntaxNode } from "@archeonis/unvibe-language";
import { specificationLoader, type SpecificationBinding } from "./specification-fingerprint.ts";

/** A selected canonical declaration that an obligation refers to. */
export type DeclarationReference = SpecificationBinding;
export type ResolvedDeclaration = Readonly<{
  entry: string;
  revision?: "v8";
  id: string;
  name: string;
  kind: Declaration["kind"];
  /** Covers the declaration, its description and the declarations it transitively references; not comments or layout. */
  fingerprint: string;
  /** The comparison that the declaration itself defines, rendered from its source. */
  comparison: string;
}>;

const render = (node: SyntaxNode): string => node.kind === "token" ? node.text : node.children.map(render).join(" ");
const flatten = (node: SyntaxNode): string[] => node.kind === "token" ? [node.text] : node.children.flatMap(flatten);

function body(declaration: Declaration, rule: string): string {
  const [node] = rules(declaration.syntax, rule);
  return node ? render(node) : "";
}

/** Describe what comparing an artifact with this declaration means, using only the declaration's own source. */
export function describeComparison(declaration: Declaration, revision?: Specification["revision"]): string {
  if (revision === "v8") return `Compare the observation against the v8 descriptor ${declaration.name} = ${body(declaration, "expression")} using the supplied verifier.`;
  const syntax: RuleNode = declaration.syntax;
  switch (declaration.kind) {
    case "term": return `For inputs admitted by the term parameters, the result belongs to ${body(declaration, "valueExpression")}.`;
    case "type": return `The observed value belongs to the type ${declaration.name} = ${body(declaration, "expression")}.`;
    case "predicate": return `The observation satisfies the predicate ${declaration.name} = ${body(declaration, "expression")}.`;
    case "refinement": {
      const [abstract, concrete] = rules(syntax, "valueExpression");
      const interpretation = tokens(syntax).some((token) => token.text === "abstraction")
        ? `The abstraction term ${body(declaration, "expression")} is defined for every concrete value and its result belongs to the abstract type`
        : `Every concrete value has an abstract counterpart under the gluing ${body(declaration, "expression")}`;
      return `${interpretation} (concrete ${abstract && concrete ? render(concrete) : "?"}, abstract ${abstract ? render(abstract) : "?"}).`;
    }
    default: throw new TypeError(`Declaration ${declaration.id} has no comparison to attach to an obligation`);
  }
}

function fingerprintDeclaration(spec: Specification, target: Declaration): string {
  const format = spec.revision === "v8" ? "uv8-declaration-v1" : "uv-declaration-v1";
  const declarations = new Map(spec.files.flatMap((file) => file.declarations).map((declaration) => [declaration.id, declaration]));
  const closure = new Map<string, Declaration>();
  const pending = [target];
  while (pending.length) {
    const declaration = pending.pop()!;
    if (closure.has(declaration.id)) continue;
    closure.set(declaration.id, declaration);
    const { file, start, end } = declaration.syntax.span;
    for (const reference of spec.references) {
      const inside = reference.span.file === file && reference.span.start.offset >= start.offset && reference.span.end.offset <= end.offset;
      const referenced = inside ? declarations.get(reference.targetId) : undefined;
      if (referenced && !closure.has(referenced.id)) pending.push(referenced);
    }
  }
  const entries = [...closure.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map((declaration) => [declaration.id, declaration.kind, declaration.description ?? null, flatten(declaration.syntax)]);
  return `${format}:${createHash("sha256").update(JSON.stringify([format, target.id, entries])).digest("hex")}`;
}

/** Load once per specification selection, then resolve any number of declarations from it. */
export function createDeclarationResolver() {
  const loaded = new Map<string, Promise<Specification>>();
  return async (reference: DeclarationReference): Promise<ResolvedDeclaration> => {
    const projectRoot = resolve(reference.projectRoot ?? process.cwd());
    const key = JSON.stringify([projectRoot, reference.revision ?? "v7", reference.specification, [...(reference.moduleSources ?? [])].sort()]);
    if (!loaded.has(key)) {
      loaded.set(key, specificationLoader(reference.revision)({ projectRoot, specification: reference.specification, moduleSources: reference.moduleSources }));
    }
    const spec = await loaded.get(key)!;
    const { entry, target } = selectDeclaration(spec, reference.target, reference.entry);
    if (target.kind === "module") throw new TypeError(`Obligations cannot target module ${target.id}`);
    const comparison = describeComparison(target, spec.revision);
    return { entry, ...(spec.revision ? { revision: spec.revision } : {}), id: target.id, name: target.segments.join("."), kind: target.kind,
      fingerprint: fingerprintDeclaration(spec, target), comparison };
  };
}
