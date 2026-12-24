import { Command } from "commander";

export class GenerateSutCommand extends Command {
  constructor() {
    super("generate-sut");
    this.description("Generate a TypeScript contract for a concrete artifact refinement")
      .requiredOption("--entry <file>", "Specification entry")
      .requiredOption("--refinement <module.name>", "Qualified refinement name")
      .option("--root <dir>", "Project root")
      .action(async (values) => {
        const { generateSutContract } = await import("@archeonis/unvibe-verification");
        process.stdout.write(await generateSutContract(values));
      });
  }
}
