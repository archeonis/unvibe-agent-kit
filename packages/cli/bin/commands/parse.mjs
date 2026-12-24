import { readFile } from "node:fs/promises";
import { Command } from "commander";

export class ParseCommand extends Command {
  constructor() {
    super("parse");
    this.description("Parse Unvibe files (syntax only)")
      .argument("<files...>", "Specification files")
      .action(parse);
  }
}

async function parse(files) {
  if (files.some((file) => !file.endsWith(".uv"))) throw new Error("parse requires one or more .uv files");
  const { parseSpecification } = await import("@archeonis/unvibe-language");
  for (const file of files) parseSpecification(await readFile(file, "utf8"), file);
  console.log(`Parsed ${files.length} Unvibe candidate file(s) (syntax only).`);
}
