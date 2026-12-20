import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadSpecification, loadV8Specification, type LoadOptions } from "./load.ts";
import { atStart, SpecificationError, type Specification } from "../core/model.ts";

export type ValidationOptions = Pick<LoadOptions, "moduleSources"> & {
  projectRoot?: string;
  entries?: readonly string[];
};

async function discover(root: string, extension: string, dir = "spec"): Promise<string[]> {
  const entries = await readdir(join(root, dir), { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await discover(root, extension, path));
    else if (entry.isFile() && entry.name.endsWith(extension)) result.push(path);
  }
  return result;
}

/** Load selected canonical entries and run the supported static checks. */
export function validateProject(options: ValidationOptions = {}): Promise<Specification> {
  return validate(options, "v7");
}

/** Validate v8 candidate syntax and name/contract linkage, not descriptor semantics. */
export function validateV8Project(options: ValidationOptions = {}): Promise<Specification> {
  return validate(options, "v8");
}

async function validate({ projectRoot = process.cwd(), entries, moduleSources }: ValidationOptions, revision: "v7" | "v8"): Promise<Specification> {
  const root = resolve(projectRoot);
  if (!entries) {
    try {
      entries = await discover(root, revision === "v8" ? ".uv8" : ".uv");
    } catch (error) {
      throw new SpecificationError("Cannot discover canonical entries under spec/", atStart("spec"), { cause: error });
    }
  }
  if (!entries.length) throw new SpecificationError("No specification entries selected", atStart("spec"));
  const load = revision === "v8" ? loadV8Specification : loadSpecification;
  return load({ projectRoot: root, specification: [...new Set(entries)].sort(), moduleSources });
}
