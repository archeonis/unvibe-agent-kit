#!/usr/bin/env node
import { parseArgs } from "node:util";
import { validateProject } from "./index.ts";

const help = `Usage: unvibe-validate [--root DIR] [--entry FILE ...] [--module-source MODULE=FILE ...]

Without --entry, discover spec/**/*.unvibe. Paths are relative to the project root.
Validation checks syntax and supported static rules only.`;

try {
  const { values } = parseArgs({ options: {
    root: { type: "string" },
    entry: { type: "string", multiple: true },
    "module-source": { type: "string", multiple: true },
    help: { type: "boolean", short: "h" },
  } });
  if (values.help) console.log(help);
  else {
    const moduleSources = new Map<string, string>();
    for (const mapping of values["module-source"] ?? []) {
      const separator = mapping.indexOf("=");
      const name = mapping.slice(0, separator);
      if (separator <= 0 || !mapping.slice(separator + 1) || moduleSources.has(name)) {
        throw new Error(`Invalid or repeated --module-source: ${mapping}`);
      }
      moduleSources.set(name, mapping.slice(separator + 1));
    }
    const graph = await validateProject({ projectRoot: values.root, entries: values.entry, moduleSources });
    console.log(`Validated ${graph.entries.length} specification entr${graph.entries.length === 1 ? "y" : "ies"} (syntax and supported static checks).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
