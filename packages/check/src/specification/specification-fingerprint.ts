import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { loadSpecification, loadV8Specification, selectDeclaration, type DeclarationSelection, type DeclarationTarget, type Specification } from "@archeonis/unvibe-language";

export type SpecificationBinding = Readonly<{
  specification: string | readonly string[];
  /** Select the candidate v8 linker explicitly. Defaults to v7. */
  revision?: "v7" | "v8";
  moduleSources?: ReadonlyMap<string, string>;
  entry?: string;
  target: DeclarationTarget;
  projectRoot?: string;
}>;

export function specificationLoader(revision: SpecificationBinding["revision"]): typeof loadSpecification {
  if (revision === "v8") return loadV8Specification;
  if (revision === undefined || revision === "v7") return loadSpecification;
  throw new TypeError("Specification revision must be v7 or v8");
}

export function isSpecificationFingerprint(value: unknown): value is string {
  return typeof value === "string" && /^(?:uv|uv8)-source-v1:[0-9a-f]{64}$/.test(value) && value.trim() === value;
}

// Use the graph already loaded for this execution, not a second filesystem read.
export function fingerprintSelection(spec: Specification, { entry, target }: DeclarationSelection): string {
  const format = spec.revision === "v8" ? "uv8-source-v1" : "uv-source-v1";
  const files = new Map(spec.files.map((file) => [file.path, file]));
  const closure = new Map<string, { digest: string; imports: string[] }>();
  const pending = [entry];
  while (pending.length) {
    const path = pending.pop()!;
    if (closure.has(path)) continue;
    const file = files.get(path);
    if (file?.sourceDigest === undefined) throw new Error(`Missing loaded source digest for ${JSON.stringify(path)}`);
    const imports = file.imports.map(({ file }) => file);
    closure.set(path, { digest: file.sourceDigest, imports });
    for (const imported of imports) pending.push(imported);
  }
  const snapshot = [...closure.keys()].sort().map((path) => [path, closure.get(path)]);
  const digest = createHash("sha256").update(JSON.stringify([format, entry, target.id, snapshot])).digest("hex");
  return `${format}:${digest}`;
}

export async function resolveSpecificationBinding(binding: SpecificationBinding) {
  const projectRoot = resolve(binding.projectRoot ?? process.cwd());
  const spec = await specificationLoader(binding.revision)({ projectRoot, specification: binding.specification, moduleSources: binding.moduleSources });
  const selection = selectDeclaration(spec, binding.target, binding.entry);
  return { ...selection, projectRoot, fingerprint: fingerprintSelection(spec, selection) };
}

/** Read the current fingerprint without executing a test or writing review metadata. */
export async function readSpecificationFingerprint(binding: SpecificationBinding): Promise<string> {
  return (await resolveSpecificationBinding(binding)).fingerprint;
}
