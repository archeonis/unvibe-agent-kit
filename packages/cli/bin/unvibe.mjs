#!/usr/bin/env node
import { Command, CommanderError } from "commander";
import { ChallengeCommand } from "./commands/challenge.mjs";
import { GenerateCommand } from "./commands/generate.mjs";
import { GenerateSutCommand } from "./commands/generate-sut.mjs";
import { IntentCommand } from "./commands/intent.mjs";
import { LspCommand } from "./commands/lsp.mjs";
import { McpCommand } from "./commands/mcp.mjs";
import { InstallCommand, PublishCommand } from "./commands/packages.mjs";
import { ParseCommand } from "./commands/parse.mjs";
import { ValidateCommand } from "./commands/validate.mjs";
import { VerifyCommand } from "./commands/verify.mjs";

const program = new Command("unvibe")
  .description("Command-line tools for Unvibe specifications")
  .helpCommand(false)
  .exitOverride();

for (const command of [new ValidateCommand(), new VerifyCommand(), new IntentCommand(), new ChallengeCommand(), new GenerateCommand(), new GenerateSutCommand(), new ParseCommand(), new InstallCommand(), new PublishCommand(), new LspCommand(), new McpCommand()]) {
  program.addCommand(command.copyInheritedSettings(program));
}
program.on("command:*", ([command]) => { throw new Error(`Unknown command: ${command}`); });

try {
  if (process.argv.length === 2) program.outputHelp();
  else await program.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CommanderError) process.exitCode = process.argv[2] === "generate" && error.exitCode ? 2 : error.exitCode;
  else {
    console.error(`unvibe: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
