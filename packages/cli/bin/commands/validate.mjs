import { Command } from "commander";
import { addProjectOptions, collect, parseModuleSources } from "../project-options.mjs";

export class ValidateCommand extends Command {
  constructor() {
    super("validate");
    addProjectOptions(this)
      .description("Check syntax, linkage and structural rules")
      .option("--entry <file>", "Specification entry (repeatable)", collect)
      .option("--semantics", "Check supported formation rules")
      .option("--json", "Write a machine-readable validation result")
      .action(validate);
  }
}

async function validate(values) {
  try {
    const { validateProject, validateFormation, SpecificationError, SpecificationSyntaxError } = await import("@archeonis/unvibe-language");
    const moduleSources = parseModuleSources(values.moduleSource);
    let graph;
    try { graph = await validateProject({ projectRoot: values.root, entries: values.entry, moduleSources }); }
    catch (error) {
      if (!values.json) throw error;
      const failure = { phase: error instanceof SpecificationSyntaxError ? "syntax" : "load-or-link", status: "error",
        diagnostic: { kind: error instanceof SpecificationError ? "invalid-source" : "execution-fault",
          reason: error instanceof Error ? error.message : String(error), ...(error instanceof SpecificationError ? { span: error.span } : {}) } };
      console.log(JSON.stringify(failure));
      process.exitCode = 1;
      return;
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
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
