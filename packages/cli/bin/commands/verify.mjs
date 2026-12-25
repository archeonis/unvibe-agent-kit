import { Command } from "commander";
import { addProjectOptions, collect } from "../project-options.mjs";

export class VerifyCommand extends Command {
  constructor() {
    super("verify");
    addProjectOptions(this)
      .description("List or run project verification obligations")
      .option("--entry <file>", "Specification entry for semantic verification")
      .option("--request <file>", "JSON request for semantic verification")
      .option("--changed", "Run new, stale and technically failed checks")
      .option("--list", "Inspect obligations without running checks")
      .option("--json", "Write a machine-readable verification report")
      .option("--binding <file>", "Trusted binding source (repeatable)", collect)
      .option("--obligation <key-or-id>", "Select an obligation (repeatable)", collect)
      .option("--seed <n>", "Replay seed")
      .option("--path <path>", "Replay path")
      .option("--trace-coverage <file>", "Exhaustive trace coverage attestations")
      .option("--coverage-replay <file>", "Re-execute saved sampling coverage for one obligation")
      .option("--scope-proof <obligation>", "Require current model evidence from the same sampling scope (repeatable)", collect)
      .option("--model-replay <file>", "Replay saved model evidence for one obligation")
      .option("--model-case-from <key-or-id>", "Use rechecked model evidence as a case for the selected concrete refinement")
      .addHelpText("after", "\nBinding modules are trusted project code.")
      .action(async (values) => (await import("../verify.mjs")).verify(values));
  }
}
