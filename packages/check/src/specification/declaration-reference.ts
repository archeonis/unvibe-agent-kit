import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { semanticEvaluatorRevision, semanticIdentityVersion, loadSpecification, selectDeclaration, findAstDeclaration, type AstDeclaration, type Declaration, type Specification } from "@archeonis/unvibe-language";
import { renderExpression } from "./render-expression.ts";
import type { SpecificationBinding } from "./specification-fingerprint.ts";

/** A selected canonical declaration that an obligation refers to. */
export type DeclarationReference = SpecificationBinding;
export type ResolvedDeclaration = Readonly<{
  specification: Specification;
  entry: string;
  id: string;
  segments: readonly [string, string];
  name: string;
  kind: Declaration["kind"];
  /** Covers the declaration, its description and the declarations it transitively references; not comments or layout. */
  fingerprint: string;
  /** The comparison that the declaration itself defines, rendered from its source. */
  comparison: string;
}>;

/** Describe the reference without depending on source formatting. */
export function describeComparison(declaration: AstDeclaration): string {
  return `Compare the observation against the descriptor ${declaration.name.name} = ${renderExpression(declaration.body)} using the supplied verifier.`;
}

function fingerprintDeclaration(spec: Specification, target: AstDeclaration): string {
  const format = "unvibe-declaration-ast-v2";
  const declarations = new Map(spec.files.flatMap(({ ast }) => ast.modules.flatMap(({ declarations }) =>
    declarations.map((declaration) => [declaration.id, declaration] as const))));
  const closure = new Map<string, AstDeclaration>();
  const pending = [target];
  while (pending.length) {
    const declaration = pending.pop()!;
    if (closure.has(declaration.id)) continue;
    closure.set(declaration.id, declaration);
    const { file, start, end } = declaration.span;
    for (const reference of spec.references) {
      const inside = reference.span.file === file && reference.span.start.offset >= start.offset && reference.span.end.offset <= end.offset;
      const referenced = inside ? declarations.get(reference.targetId) : undefined;
      if (referenced && !closure.has(referenced.id)) pending.push(referenced);
    }
  }
  const entries = [...closure.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const canonical = JSON.stringify([format, semanticEvaluatorRevision, semanticIdentityVersion, target.id, entries], (key, value) => key === "span" || key === "labelSpan" ? undefined : value);
  return `${format}:${createHash("sha256").update(canonical).digest("hex")}`;
}

/** Load once per specification selection, then resolve any number of declarations from it. */
export function createDeclarationResolver() {
  const loaded = new Map<string, Promise<Specification>>();
  return async (reference: DeclarationReference): Promise<ResolvedDeclaration> => {
    const projectRoot = resolve(reference.projectRoot ?? process.cwd());
    const key = JSON.stringify([projectRoot, reference.specification, [...(reference.moduleSources ?? [])].sort()]);
    if (!loaded.has(key)) {
      loaded.set(key, loadSpecification({ projectRoot, specification: reference.specification, moduleSources: reference.moduleSources }));
    }
    const spec = await loaded.get(key)!;
    const { entry, target } = selectDeclaration(spec, reference.target, reference.entry);
    if (target.kind === "module") throw new TypeError(`Obligations cannot target module ${target.id}`);
    const declaration = findAstDeclaration(spec, target.id);
    if (!declaration) throw new TypeError(`Missing AST declaration ${target.id}`);
    const comparison = describeComparison(declaration);
    return { specification: spec, entry, id: target.id, segments: target.segments, name: target.segments.join("."), kind: target.kind,
      fingerprint: fingerprintDeclaration(spec, declaration), comparison };
  };
}
