#!/usr/bin/env node
import { parseArgs } from "node:util";

const help = `Usage: unvibe <command>

  validate [--semantics] [--json] [--root DIR] [--entry FILE ...] [--module-source MODULE=FILE ...]
  verify [--list] [--json] [--root DIR] [--binding FILE ...] [--obligation KEY_OR_ID ...]
  verify --entry FILE --request FILE.json [--root DIR] [--module-source MODULE=FILE ...]
  parse FILE ...  (syntax only)
  refinement list --config FILE [--root DIR]
  refinement register ID --config FILE [--root DIR]
  refinement verify ID --config FILE [--root DIR]
  obligations list [--json] [--details]
  obligations status [--json] [--allow-unbound]
  obligations evaluate [--json]
  obligations review RELATION_ID OBLIGATION_ID [BINDING_ID] [--json]
  obligations scaffold MODULE.TERM --implementation FILE#EXPORT [--numbers] [--out FILE]

Annotated result contracts in spec/**/*.uv carry reasoned obligations; review records the reasoning.
Refinement configurations are explicitly trusted host code. Only refinement verify acquires implementation observations.
A test attaches a verified obligation to a declaration with an @unvibe-verifies annotation. An optional unvibe.json sets specificationRoot, specification, moduleSources and
verification. Use truthClaims to select truth claims.
An obligations.config.{mjs,js,mts,ts} module, if present, replaces this derivation.`;

const [command, ...args] = process.argv.slice(2);
let validationFailure;
try {
  if (command === undefined || command === "--help" || command === "-h") console.log(help);
  else if (command === "validate") {
    const { values } = parseArgs({ args, options: {
      semantics: { type: "boolean" }, json: { type: "boolean" }, root: { type: "string" }, entry: { type: "string", multiple: true },
      "module-source": { type: "string", multiple: true }, help: { type: "boolean", short: "h" },
    } });
    if (values.help) console.log(help);
    else {
      const { validateProject, validateFormation, SpecificationError, SpecificationSyntaxError } = await import("@archeonis/unvibe-language");
      const moduleSources = new Map();
      for (const mapping of values["module-source"] ?? []) {
        const separator = mapping.indexOf("=");
        const name = mapping.slice(0, separator);
        if (separator <= 0 || !mapping.slice(separator + 1) || moduleSources.has(name)) throw new Error(`Invalid or repeated --module-source: ${mapping}`);
        moduleSources.set(name, mapping.slice(separator + 1));
      }
      let graph;
      try { graph = await validateProject({ projectRoot: values.root, entries: values.entry, moduleSources }); }
      catch (error) {
        if (values.json) validationFailure = { phase: error instanceof SpecificationSyntaxError ? "syntax" : "load-or-link", status: "error",
          diagnostic: { kind: error instanceof SpecificationError ? "invalid-source" : "execution-fault",
            reason: error instanceof Error ? error.message : String(error), ...(error instanceof SpecificationError ? { span: error.span } : {}) } };
        throw error;
      }
      if (values.semantics) {
        const { formed, diagnostics } = validateFormation(graph);
        if (values.json) {
          console.log(JSON.stringify({ phase: "formation", status: diagnostics.length ? "diagnostics" : "formed", entries: graph.entries, formed, diagnostics }));
          if (diagnostics.length) process.exitCode = 1;
        } else {
          for (const { diagnostic: { kind, reason, span } } of diagnostics) {
            console.error(`${span.file}:${span.start.line}:${span.start.column}: ${kind}: ${reason}`);
          }
          if (diagnostics.length) throw new Error(`formation incomplete: ${formed} formed, ${diagnostics.length} diagnostic(s).`);
          console.log(`Formed ${formed} declaration(s) in the supported fragment (contracts and claims not evaluated).`);
        }
      } else if (values.json) console.log(JSON.stringify({ phase: "linkage", status: "linked", entries: graph.entries }));
      else {
        const checks = "syntax, linkage and structural checks only";
        console.log(`Validated ${graph.entries.length} specification entr${graph.entries.length === 1 ? "y" : "ies"} (${checks}).`);
      }
    }
  } else if (command === "verify") {
    if (args.includes("--help") || args.includes("-h")) console.log(help);
    else await (await import("./verify.mjs")).verify(args);
  } else if (command === "refinement") {
    if (args.includes("--help") || args.includes("-h")) console.log(help);
    else await (await import("./refinement.mjs")).runRefinement(args);
  } else if (command === "parse") {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { help: { type: "boolean", short: "h" } } });
    if (values.help) console.log(help);
    else {
      if (!positionals.length || positionals.some((file) => !file.endsWith(".uv"))) throw new Error("parse requires one or more .uv files");
      const { readFile } = await import("node:fs/promises");
      const { parseSpecification } = await import("@archeonis/unvibe-language");
      for (const file of positionals) parseSpecification(await readFile(file, "utf8"), file);
      console.log(`Parsed ${positionals.length} Unvibe candidate file(s) (syntax only).`);
    }
  } else if (command === "obligations") {
    if (!args.length || args[0] === "--help" || args[0] === "-h") console.log(help);
    else await (await import("./obligations.mjs")).run(args, help);
  } else throw new Error(`Unknown command: ${command}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (validationFailure) console.log(JSON.stringify(validationFailure));
  else console.error(command === "validate" ? message : `unvibe: ${message}`);
  process.exitCode = 1;
}
