import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { decodePoint, loadModel, setPoint, verifySelection } from "@archeonis/unvibe-language";

export async function verify(args) {
  const { values } = parseArgs({ args, options: {
    root: { type: "string" }, entry: { type: "string" }, request: { type: "string" },
    "module-source": { type: "string", multiple: true },
  } });
  if (!values.entry || !values.request) throw new Error("verify requires --entry FILE.uv and --request FILE.json");
  const request = JSON.parse(await readFile(values.request, "utf8"));
  if (!request || typeof request.target !== "string" || !["truth", "inhabitation", "point-contract", "inclusion-contract"].includes(request.judgment)) {
    throw new Error("A verification request needs a declaration target and a supported judgment");
  }
  const moduleSources = new Map();
  for (const mapping of values["module-source"] ?? []) {
    const split = mapping.indexOf("=");
    if (split <= 0 || !mapping.slice(split + 1) || moduleSources.has(mapping.slice(0, split))) throw new Error(`Invalid module source: ${mapping}`);
    moduleSources.set(mapping.slice(0, split), mapping.slice(split + 1));
  }
  const loaded = await loadModel({ projectRoot: values.root ?? process.cwd(), specification: values.entry, moduleSources });
  if (loaded.status !== "loaded") {
    console.log(JSON.stringify(loaded));
    process.exitCode = 1;
    return;
  }
  const spec = loaded.model.specification;
  const point = (raw) => decodePoint(JSON.stringify(raw), { models: [loaded.model] });
  if (request.args !== undefined && !Array.isArray(request.args)) throw new Error("Verification arguments must be an array");
  let scope;
  if (request.scope !== undefined) {
    const { carrier, provenance, completeness } = request.scope ?? {};
    if (!Array.isArray(carrier) || typeof provenance !== "string" || !provenance.trim() ||
      ![undefined, "complete", "incomplete"].includes(completeness)) throw new Error("Expected an explicit carrier and nonempty scope provenance");
    scope = { carrier: setPoint(carrier.map((value) => point(value))), provenance, completeness };
  }
  const result = verifySelection(spec, { target: request.target, judgment: request.judgment, args: request.args?.map((value) => point(value)), scope });
  console.log(JSON.stringify(result));
  if (result.status !== "verified") process.exitCode = 1;
}
