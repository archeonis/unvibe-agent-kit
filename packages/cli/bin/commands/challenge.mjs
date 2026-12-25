import { Command } from "commander";

export class ChallengeCommand extends Command {
  constructor() {
    super("challenge");
    this.description("Find two model-admitted traces that distinguish a pending or approved decision")
      .option("--root <dir>", "Project root directory")
      .requiredOption("--request <file>", "Finite challenge query relative to the project root")
      .option("--decisions <file>", "Decision register relative to the project root (default: intent.json)")
      .option("--save <file>", "Save a newly found witness pair without overwriting an existing file")
      .option("--replay <file>", "Recheck a saved witness pair against the pinned model and query")
      .option("--timeout <ms>", "Stop search when its wall-clock budget expires")
      .option("--json", "Write a machine-readable challenge report")
      .action(async values => (await import("../challenge.mjs")).challenge(values));
  }
}
