import { Command } from "commander";

export class InstallCommand extends Command {
  constructor() {
    super("install");
    this.description("Install locked or selected Unvibe specification packages")
      .option("--root <dir>", "Project root")
      .option("--locked", "Require an up-to-date uv.lock")
      .action(async ({ root, locked }) => {
        const { installPackages } = await import("../packages.mjs");
        await installPackages(root, locked);
      });
  }
}

export class PublishCommand extends Command {
  constructor() {
    super("publish");
    this.description("Publish a versioned Unvibe specification package")
      .option("--root <dir>", "Package root")
      .action(async ({ root }) => {
        const { publishPackage } = await import("../packages.mjs");
        await publishPackage(root);
      });
  }
}
