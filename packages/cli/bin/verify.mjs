import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { compileDeclaration, listPoint, mapPoint, recordPoint, selectDeclaration, setPoint, unit, validateProject, variantPoint, verifySelection } from "@archeonis/unvibe-language";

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
  const spec = await validateProject({ projectRoot: values.root, entries: [values.entry], moduleSources });
  const point = (raw, depth = 0) => {
    if (depth >= 96) throw new Error("Verification point depth budget exhausted");
    const child = (value) => point(value, depth + 1);
    if (raw === null || typeof raw === "string" || typeof raw === "boolean") return raw;
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).length !== 1) throw new Error("Expected a canonical tagged verification point");
    if (typeof raw.int === "string" && /^-?(?:0|[1-9][0-9]*)$/.test(raw.int) && raw.int.length <= 1235) return BigInt(raw.int);
    if (raw.unit === true) return unit;
    if (Array.isArray(raw.list)) return listPoint(raw.list.map(child));
    if (Array.isArray(raw.set)) return setPoint(raw.set.map(child));
    if (raw.record && typeof raw.record === "object" && !Array.isArray(raw.record)) return recordPoint(Object.entries(raw.record).map(([name, value]) => [name, child(value)]));
    if (Array.isArray(raw.map)) return mapPoint(raw.map.map((entry) => {
      if (!Array.isArray(entry) || entry.length !== 2) throw new Error("Expected a two-element map entry");
      return [child(entry[0]), child(entry[1])];
    }));
    if (Array.isArray(raw.variant) && raw.variant.length === 2 && typeof raw.variant[0] === "string") return variantPoint(raw.variant[0], child(raw.variant[1]));
    if (typeof raw.code === "string") {
      const { target } = selectDeclaration(spec, raw.code);
      const declaration = compileDeclaration(spec, target.id);
      const result = declaration.kind === "formed" ? declaration.point([]) : declaration;
      if (result.kind !== "point" || !Object.hasOwn(result.value ?? {}, "level")) throw new Error(`${raw.code} did not return a quoted descriptor`);
      return result.value;
    }
    throw new Error("Invalid verification point encoding");
  };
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
