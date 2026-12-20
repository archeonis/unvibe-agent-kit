import { realpath } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { describeRefinement, verificationJSON } from "@archeonis/unvibe-verification";

/** This configuration is an explicitly selected trusted host module. It is not a DSL input. */
export async function runRefinement(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    root: { type: "string" }, config: { type: "string" },
  } });
  const [action, id, ...extra] = positionals;
  if (!values.config || !["list", "register", "verify"].includes(action) || extra.length || (action === "list" ? id !== undefined : !id)) {
    throw new TypeError("Expected refinement list | register ID | verify ID with --config FILE");
  }
  const projectRoot = await realpath(resolve(values.root ?? "."));
  const config = await realpath(resolve(projectRoot, values.config));
  const inside = relative(projectRoot, config);
  if (!inside || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside) || ![".mjs", ".js", ".mts", ".ts"].includes(extname(config))) {
    throw new TypeError("Refinement configuration must be an explicit local module inside the project root");
  }
  const host = (await import(pathToFileURL(config).href)).default;
  if (typeof host !== "function") throw new TypeError("Refinement configuration must export a default project factory");
  const { runtime, refinements } = await host({ projectRoot });
  const seen = new Set();
  for (const { declaration } of refinements) {
    if (seen.has(declaration.id)) throw new TypeError(`Duplicate refinement ${declaration.id}`);
    seen.add(declaration.id);
  }
  if (action === "list") {
    console.log(JSON.stringify(refinements.map(({ declaration }) => describeRefinement(runtime.refinement(declaration)))));
    return;
  }
  const selected = refinements.find(({ declaration }) => declaration.id === id);
  if (!selected) throw new TypeError(`Unknown configured refinement ${id}`);
  const registered = runtime.refinement(selected.declaration);
  if (action === "register") {
    console.log(JSON.stringify(describeRefinement(registered)));
    return;
  }
  const result = await runtime.verify(registered, selected.request);
  console.log(JSON.stringify(verificationJSON(result)));
  if (result.status !== "verified" && result.status !== "not-falsified") process.exitCode = 1;
}
