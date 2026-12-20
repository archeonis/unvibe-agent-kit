import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { formatObligationList, formatObligationStatus } from "@archeonis/unvibe-verification";

const settingsKeys = new Set(["specificationRoot", "specification", "moduleSources", "verification", "truthClaims"]);
const methods = ["list", "status", "evaluate", "review"];
const commands = [...methods, "scaffold"];

function readSettings() {
  const path = resolve("unvibe.json");
  if (!existsSync(path)) return {};
  const settings = JSON.parse(readFileSync(path, "utf8"));
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error(`${path} must contain a JSON object`);
  const unknown = Object.keys(settings).filter((key) => !settingsKeys.has(key));
  if (unknown.length) throw new Error(`${path}: unknown setting ${unknown.join(", ")}`);
  return { ...settings, ...(settings.specificationRoot === undefined ? {} : { specificationRoot: resolve(settings.specificationRoot) }) };
}

/** An explicit configuration module wins; otherwise specifications and test annotations define the workflow. */
async function loadWorkflow() {
  const candidates = ["mjs", "js", "mts", "ts"].map((extension) => resolve(`obligations.config.${extension}`)).filter(existsSync);
  if (candidates.length > 1) throw new Error(`Ambiguous obligations configuration: ${candidates.join(", ")}`);
  if (!candidates.length) {
    const { createAutoWorkflow } = await import("@archeonis/unvibe-verification");
    return createAutoWorkflow({ projectRoot: process.cwd(), ...readSettings() });
  }
  const [config] = candidates;
  const { default: workflow } = await import(pathToFileURL(config).href);
  if (!workflow || !methods.every((method) => typeof workflow[method] === "function")) {
    throw new Error(`${config} must default-export a createObligationWorkflow() instance`);
  }
  return workflow;
}

export async function run([command, ...args], help) {
  try {
    if (!commands.includes(command)) throw new Error(`Unknown obligations command: ${command}`);
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
      json: { type: "boolean" }, help: { type: "boolean", short: "h" },
      ...(command === "list" ? { details: { type: "boolean" } } : {}),
      ...(command === "status" ? { "allow-unbound": { type: "boolean" } } : {}),
      ...(command === "scaffold" ? { implementation: { type: "string" }, numbers: { type: "boolean" }, out: { type: "string" } } : {}),
    } });
    if (values.help) return console.log(help);
    if (command === "scaffold") {
      if (positionals.length !== 1 || !values.implementation) throw new Error("Expected MODULE.TERM --implementation path/to/file.ts#exportName [--numbers] [--out FILE]");
      const { scaffoldPropertyTest } = await import("@archeonis/unvibe-verification");
      const { path } = await scaffoldPropertyTest({ projectRoot: process.cwd(), ...readSettings(), declaration: positionals[0],
        implementation: values.implementation, numbers: values.numbers, output: values.out });
      console.log(`Wrote ${path}. Review the implementation mapping, then run: unvibe obligations evaluate`);
      return;
    }
    if (command === "review" ? positionals.length < 2 || positionals.length > 3 : positionals.length) throw new Error(command === "review"
      ? "Expected RELATION_ID OBLIGATION_ID [BINDING_ID]; a reasoned obligation needs no binding" : "Unexpected positional arguments");
    const workflow = await loadWorkflow();
    if (command === "list") {
      const inventory = typeof workflow.inventory === "function" ? await workflow.inventory() : workflow.list();
      console.log(values.json ? JSON.stringify(inventory, null, 2) : formatObligationList(inventory, { details: values.details }));
      return;
    }
    const [relationId, obligationId, bindingId = "reasoning"] = positionals;
    const status = command === "status" ? await workflow.status()
      : { inventoryChanged: false, obligations: command === "evaluate" ? await workflow.evaluate() : await workflow.review([{ relationId, obligationId, bindingId }]) };
    console.log(values.json ? JSON.stringify(status, null, 2) : formatObligationStatus(status));
    if (command === "status") {
      const open = status.obligations.some(({ assessment, bindings }) => assessment !== "corroborated" && assessment !== "verified-selection" && assessment !== "verified-artifact" && assessment !== "reasoned" && (bindings.length > 0 || !values["allow-unbound"]));
      if (status.inventoryChanged || open) process.exitCode = 1;
    }
  } catch (error) {
    console.error(`unvibe obligations ${command}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
