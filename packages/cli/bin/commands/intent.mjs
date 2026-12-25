import { Command } from "commander";

export class IntentCommand extends Command {
  constructor() {
    super("intent");
    this.description("Inspect confirmed decisions, canonical links and existing verification evidence")
      .option("--root <dir>", "Project root directory")
      .option("--file <file>", "Decision register relative to the project root (default: intent.json)")
      .option("--json", "Write a versioned intent evidence report")
      .addHelpText("after", "\nBinding modules and acquisition hooks are trusted project code.")
      .action(async values => (await import("../intent.mjs")).intent(values));
  }
}
