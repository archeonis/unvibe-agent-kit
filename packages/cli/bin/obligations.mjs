import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { formatObligationList, formatObligationStatus } from "@archeonis/unvibe-check";

export async function run([command, ...args], help) {
  try {
    if (!["list", "status", "evaluate", "review"].includes(command)) throw new Error(`Unknown obligations command: ${command}`);
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
      json: { type: "boolean" }, help: { type: "boolean", short: "h" },
      ...(command === "list" ? { details: { type: "boolean" } } : {}),
    } });
    if (values.help) return console.log(help);
    if (positionals.length !== (command === "review" ? 3 : 0)) throw new Error(command === "review"
      ? "Expected RELATION_ID OBLIGATION_ID BINDING_ID" : "Unexpected positional arguments");
    const candidates = ["mjs", "js", "mts", "ts"].map((extension) => resolve(`obligations.config.${extension}`)).filter(existsSync);
    if (candidates.length !== 1) throw new Error(candidates.length ? `Ambiguous obligations configuration: ${candidates.join(", ")}`
      : "Missing obligations.config.mjs, .js, .mts or .ts in the current directory");
    const [config] = candidates;
    const { default: workflow } = await import(pathToFileURL(config).href);
    if (!workflow || !["list", "status", "evaluate", "review"].every((method) => typeof workflow[method] === "function")) {
      throw new Error(`${config} must default-export a createObligationWorkflow() instance`);
    }
    if (command === "list") {
      const inventory = workflow.list();
      console.log(values.json ? JSON.stringify(inventory, null, 2) : formatObligationList(inventory, { details: values.details }));
      return;
    }
    const [relationId, obligationId, bindingId] = positionals;
    const status = command === "status" ? await workflow.status()
      : { inventoryChanged: false, obligations: command === "evaluate" ? await workflow.evaluate() : await workflow.review([{ relationId, obligationId, bindingId }]) };
    console.log(values.json ? JSON.stringify(status, null, 2) : formatObligationStatus(status));
    if (command === "status" && (status.inventoryChanged || status.obligations.some(({ assessment }) => assessment !== "corroborated"))) process.exitCode = 1;
  } catch (error) {
    console.error(`unvibe obligations ${command}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
