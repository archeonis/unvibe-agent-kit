import { Command } from "commander";
import { addProjectOptions, parseModuleSources } from "../project-options.mjs";

export class LspCommand extends Command {
  constructor() {
    super("lsp");
    addProjectOptions(this)
      .description("Run the Unvibe language server over stdio")
      .action(async ({ root, moduleSource }) => {
        const moduleSources = parseModuleSources(moduleSource);
        const { runLanguageServer } = await import("../lsp.mjs");
        runLanguageServer({ root, moduleSources });
      });
  }
}
