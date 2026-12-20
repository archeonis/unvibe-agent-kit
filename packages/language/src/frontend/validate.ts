import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadSpecification, type LoadOptions } from "./load.ts";
import { atStart, SpecificationError, type Specification } from "../core/model.ts";

export type ValidationOptions = Pick<LoadOptions, "moduleSources"> & {
  projectRoot?: string;
  entries?: readonly string[];
};

async function discover(root: string, dir = "spec"): Promise<string[]> {
  const entries = await readdir(join(root, dir), { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await discover(root, path));
    else if (entry.isFile() && entry.name.endsWith(".uv8")) result.push(path);
  }
  return result;
}

/** Load selected canonical entries and run the supported static checks. */
export async function validateProject({ projectRoot = process.cwd(), entries, moduleSources }: ValidationOptions = {}): Promise<Specification> {
  const root = resolve(projectRoot);
  if (!entries) {
    try {
      entries = await discover(root);
    } catch (error) {
      throw new SpecificationError("Cannot discover canonical entries under spec/", atStart("spec"), { cause: error });
    }
  }
  if (!entries.length) throw new SpecificationError("No specification entries selected", atStart("spec"));
  return loadSpecification({ projectRoot: root, specification: [...new Set(entries)].sort(), moduleSources });
}
