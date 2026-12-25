import { Command } from "commander";
import { addProjectOptions, collect, parseModuleSources } from "../project-options.mjs";

export class GenerateCommand extends Command {
  constructor() {
    super("generate");
    addProjectOptions(this)
      .description("Generate artifacts from a UV specification")
      .option("--entry <file>", "Specification entry (repeatable)", collect)
      .option("--only <generator>", "Run only configured targets for this generator")
      .option("--list", "List generators without loading their code")
      .option("--dry-run", "Display planned file changes")
      .option("--check", "Check generated files without writing")
      .option("--sut <module.name>", "Write one TypeScript SUT contract to stdout")
      .action(generate);
  }
}

async function generate(values) {
  try {
    const kernel = await import("@archeonis/unvibe-kernel");
    if (values.sut !== undefined) {
      const conflicts = [
        [values.list, "--list"], [values.dryRun, "--dry-run"], [values.check, "--check"],
        [values.only !== undefined, "--only"], [values.moduleSource, "--module-source"],
      ].filter(([present]) => present).map(([, flag]) => flag);
      if (conflicts.length) throw new TypeError(`--sut cannot be combined with ${conflicts.join(", ")}`);
      if (values.entry?.length !== 1) throw new TypeError("--sut requires exactly one --entry");
      process.stdout.write(await kernel.generateSutContract({
        root: values.root, entry: values.entry[0], refinement: values.sut,
      }));
    } else if (values.list) {
      if (values.only || values.entry || values.moduleSource || values.dryRun || values.check) {
        throw new TypeError("--list can only be combined with --root");
      }
      for (const {id, plugin} of await kernel.listGenerators(values.root)) console.log(`${id} (${plugin})`);
    } else {
      if (values.check && values.dryRun) throw new TypeError("--check cannot be combined with --dry-run");
      const report = await kernel.generate({
        projectRoot: values.root,
        entries: values.entry,
        moduleSources: parseModuleSources(values.moduleSource),
        only: values.only,
        mode: values.check ? "check" : values.dryRun ? "dry-run" : "write",
      });
      for (const {message, span} of report.diagnostics) {
        const location = span ? `${span.file}:${span.start.line}:${span.start.column}: ` : "";
        console.error(`${location}warning: ${message}`);
      }
      for (const {path, action} of report.files) console.log(`${action} ${path}`);
      if (values.check && report.stale) process.exitCode = 1;
    }
  } catch (error) {
    console.error(`unvibe: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
