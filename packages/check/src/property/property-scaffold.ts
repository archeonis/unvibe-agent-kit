import { existsSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { compileV8Declaration, loadSpecification, rules } from "@archeonis/unvibe-language";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import type { AnnotatedSettings } from "../discovery/annotated-obligations.ts";

export type PropertyScaffoldOptions = AnnotatedSettings & Readonly<{
  /** The point contract to verify, as `Module.name`. */
  declaration: string;
  /** The implementation as `path/to/file.ts#exportName`, relative to the project root. */
  implementation: string;
  /** Map specification Int values to JavaScript numbers. */
  numbers?: boolean;
  /** Output file relative to the project root. Default: tests/unvibe/<module>-<name>.test.ts */
  output?: string;
}>;

const kebab = (text: string) => text.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const portable = (path: string) => path.split(sep).join("/");

/**
 * Write a test that derives its cases and oracle from the specification when it runs. The file names the point contract
 * it verifies and the implementation it exercises; reviewing the implementation mapping is the author's job.
 */
export async function scaffoldPropertyTest(options: PropertyScaffoldOptions): Promise<Readonly<{ path: string; source: string }>> {
  const root = resolve(options.projectRoot ?? process.cwd());
  const specificationRoot = resolve(options.specificationRoot ?? root);
  if (specificationRoot !== root) throw new Error("Generated property tests resolve specifications from the project root; move the specifications or run from their root");
  const names = options.declaration.split(".");
  if (names.length !== 2 || names.some((name) => !/^[A-Za-z_]\w*$/.test(name))) throw new TypeError(`Expected Module.name, received ${options.declaration}`);
  const [file, exported, ...rest] = options.implementation.split("#");
  if (!file || !exported || rest.length || !/^[A-Za-z_$][\w$]*$/.test(exported) || isAbsolute(file) || file.split("/").includes("..") || !/\.[cm]?[jt]sx?$/.test(file)) {
    throw new TypeError("Expected --implementation path/to/file.ts#exportName inside the project");
  }
  if (!existsSync(join(root, file)) || !statSync(join(root, file)).isFile()) throw new Error(`Implementation file not found: ${file}`);
  const entries = expandTrackedPaths(root, options.specification ?? ["spec/**/*.uv8"]);
  const moduleSources = new Map(Object.entries(options.moduleSources ?? {}));
  const model = await loadSpecification({ projectRoot: root, specification: entries, moduleSources });
  const entry = new Set(model.entries);
  const found = model.files.filter(({ path }) => entry.has(path)).flatMap(({ declarations }) => declarations)
    .find((declaration) => declaration.kind !== "module" && declaration.segments.join(".") === options.declaration);
  if (!found) throw new Error(`${options.declaration} is not declared in the specification entries`);
  if (!rules(found.syntax, "valueExpression").length) throw new Error(`${options.declaration} has no point contract`);
  const compiled = compileV8Declaration(model, found.id);
  if (compiled.kind !== "formed") throw new Error(`${options.declaration}: ${compiled.kind}: ${compiled.reason}`);

  const output = options.output ?? `tests/unvibe/${kebab(names[0])}-${kebab(names[1])}.test.ts`;
  const target = resolve(root, output);
  if (relative(root, target).startsWith("..") || isAbsolute(relative(root, target))) throw new Error("The output must be inside the project");
  if (existsSync(target)) throw new Error(`${output} already exists; remove it to regenerate`);
  const importPath = (() => { const path = portable(relative(dirname(target), join(root, file))); return path.startsWith(".") ? path : `./${path}`; })();
  const sources = [...moduleSources].map(([name, path]) => `[${JSON.stringify(name)}, ${JSON.stringify(path)}]`);
  const source = [
    'import { test } from "node:test";',
    'import { propertyTest } from "@archeonis/unvibe-check/property";',
    `import { ${exported} } from ${JSON.stringify(importPath)};`,
    "",
    "/**",
    ` * @unvibe-verifies ${options.declaration}`,
    ` * @unvibe-subject ${portable(file)}`,
    ` * @unvibe-observes the value returned by ${exported}`,
    " */",
    `test(${JSON.stringify(`${options.declaration} conforms to its specification`)}, () => propertyTest({`,
    `  specification: ${JSON.stringify(entries)},`,
    ...(sources.length ? [`  moduleSources: new Map([${sources.join(", ")}]),`] : []),
    `  declaration: ${JSON.stringify(names)},`,
    `  implementation: ${exported},`,
    ...(options.numbers ? ["  numbers: true,"] : []),
    "}));",
    "",
  ].join("\n");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, source, { flag: "wx" });
  return { path: portable(posix.normalize(relative(root, target))), source };
}
