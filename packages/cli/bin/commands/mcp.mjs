import { Command } from "commander";
import { addProjectOptions, parseModuleSources } from "../project-options.mjs";

export class McpCommand extends Command {
  constructor() {
    super("mcp");
    addProjectOptions(this)
      .description("Run the Unvibe MCP server over stdio")
      .option("--enable-obligations", "Enable read-only tools that load trusted project bindings")
      .action(async ({ root, moduleSource, enableObligations }) => {
        const moduleSources = parseModuleSources(moduleSource);
        const { runMcpServer } = await import("../mcp.mjs");
        await runMcpServer({ root, moduleSources, enableObligations });
      });
  }
}
