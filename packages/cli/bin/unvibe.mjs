#!/usr/bin/env node
import { parseArgs } from "node:util";

const help = `Usage: unvibe <command>

  validate [--root DIR] [--entry FILE ...] [--module-source MODULE=FILE ...]
  obligations list [--json] [--details]
  obligations status [--json] [--allow-unbound]
  obligations evaluate [--json]
  obligations review RELATION_ID OBLIGATION_ID [BINDING_ID] [--json]
  obligations scaffold MODULE.TERM --implementation FILE#EXPORT [--numbers] [--out FILE]

Typed terms and refinements in spec/**/*.uv carry reasoned obligations; review records the reasoning.
A test attaches a verified obligation to a declaration with an @unvibe-verifies annotation. An optional unvibe.json sets specificationRoot, specification, moduleSources and
verification. An obligations.config.{mjs,js,mts,ts} module, if present, replaces this derivation.`;

const [command, ...args] = process.argv.slice(2);
try {
  if (command === undefined || command === "--help" || command === "-h") console.log(help);
  else if (command === "validate") {
    const { values } = parseArgs({ args, options: {
      root: { type: "string" }, entry: { type: "string", multiple: true },
      "module-source": { type: "string", multiple: true }, help: { type: "boolean", short: "h" },
    } });
    if (values.help) console.log(help);
    else {
      const { validateProject } = await import("@archeonis/unvibe-language");
      const moduleSources = new Map();
      for (const mapping of values["module-source"] ?? []) {
        const separator = mapping.indexOf("=");
        const name = mapping.slice(0, separator);
        if (separator <= 0 || !mapping.slice(separator + 1) || moduleSources.has(name)) throw new Error(`Invalid or repeated --module-source: ${mapping}`);
        moduleSources.set(name, mapping.slice(separator + 1));
      }
      const graph = await validateProject({ projectRoot: values.root, entries: values.entry, moduleSources });
      console.log(`Validated ${graph.entries.length} specification entr${graph.entries.length === 1 ? "y" : "ies"} (syntax and supported static checks).`);
    }
  } else if (command === "obligations") {
    if (!args.length || args[0] === "--help" || args[0] === "-h") console.log(help);
    else await (await import("./obligations.mjs")).run(args, help);
  } else throw new Error(`Unknown command: ${command}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(command === "validate" ? message : `unvibe: ${message}`);
  process.exitCode = 1;
}
