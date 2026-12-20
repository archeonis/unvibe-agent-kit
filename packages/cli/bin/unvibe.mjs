#!/usr/bin/env node
import { parseArgs } from "node:util";

const help = `Usage: unvibe <command>

  validate [--language v7|v8] [--root DIR] [--entry FILE ...] [--module-source MODULE=FILE ...]
  parse-v8 FILE ...  (syntax only)
  obligations list [--json] [--details]
  obligations status [--json] [--allow-unbound]
  obligations evaluate [--json]
  obligations review RELATION_ID OBLIGATION_ID [BINDING_ID] [--json]
  obligations scaffold MODULE.TERM --implementation FILE#EXPORT [--numbers] [--out FILE]

Typed terms and refinements in spec/**/*.uv carry reasoned obligations; review records the reasoning.
A test attaches a verified obligation to a declaration with an @unvibe-verifies annotation. An optional unvibe.json sets specificationRoot, specification, moduleSources and
verification. Set revision to v8 to discover .uv8 point contracts, and truthClaims to select truth claims.
An obligations.config.{mjs,js,mts,ts} module, if present, replaces this derivation.`;

const [command, ...args] = process.argv.slice(2);
try {
  if (command === undefined || command === "--help" || command === "-h") console.log(help);
  else if (command === "validate") {
    const { values } = parseArgs({ args, options: {
      language: { type: "string" }, root: { type: "string" }, entry: { type: "string", multiple: true },
      "module-source": { type: "string", multiple: true }, help: { type: "boolean", short: "h" },
    } });
    if (values.help) console.log(help);
    else {
      const revision = values.language ?? "v7";
      if (revision !== "v7" && revision !== "v8") throw new Error("--language must be v7 or v8");
      const { validateProject, validateV8Project } = await import("@archeonis/unvibe-language");
      const validate = revision === "v8" ? validateV8Project : validateProject;
      const moduleSources = new Map();
      for (const mapping of values["module-source"] ?? []) {
        const separator = mapping.indexOf("=");
        const name = mapping.slice(0, separator);
        if (separator <= 0 || !mapping.slice(separator + 1) || moduleSources.has(name)) throw new Error(`Invalid or repeated --module-source: ${mapping}`);
        moduleSources.set(name, mapping.slice(separator + 1));
      }
      const graph = await validate({ projectRoot: values.root, entries: values.entry, moduleSources });
      const checks = revision === "v8" ? "v8 candidate syntax, linkage and structural checks only" : "syntax and supported static checks";
      console.log(`Validated ${graph.entries.length} specification entr${graph.entries.length === 1 ? "y" : "ies"} (${checks}).`);
    }
  } else if (command === "parse-v8") {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { help: { type: "boolean", short: "h" } } });
    if (values.help) console.log(help);
    else {
      if (!positionals.length || positionals.some((file) => !file.endsWith(".uv8"))) throw new Error("parse-v8 requires one or more .uv8 files");
      const { readFile } = await import("node:fs/promises");
      const { parseV8Specification } = await import("@archeonis/unvibe-language");
      for (const file of positionals) parseV8Specification(await readFile(file, "utf8"), file);
      console.log(`Parsed ${positionals.length} Unvibe 8 candidate file(s) (syntax only).`);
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
