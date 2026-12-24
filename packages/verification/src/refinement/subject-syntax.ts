import { readFile } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { parseSync } from "oxc-parser";
import type { Node } from "oxc-parser";
import { FileUnavailable, isUnavailablePath } from "./file-availability.ts";

function names(node: Node, result: Set<string>): void {
  switch (node.type) {
    case "Identifier": result.add(node.name); break;
    case "ObjectPattern":
      for (const part of node.properties) names(part.type === "RestElement" ? part.argument : part.value,result);
      break;
    case "ArrayPattern": for (const part of node.elements) if (part) names(part,result); break;
    case "AssignmentPattern": names(node.left,result); break;
    case "RestElement": names(node.argument,result); break;
  }
}

function emits(node: Node): boolean {
  if ("declare" in node && node.declare) return false;
  switch (node.type) {
    case "ExportNamedDeclaration":
      return node.exportKind !== "type" && !!node.declaration && emits(node.declaration);
    case "TSModuleDeclaration": return !!node.body && emits(node.body);
    case "TSModuleBlock": return node.body.some(emits);
    case "TSInterfaceDeclaration": case "TSTypeAliasDeclaration": case "TSDeclareFunction": case "EmptyStatement":
      return false;
    case "TSEnumDeclaration": return !node.const;
    default: return true;
  }
}

const sourceExtensions = new Map<string,readonly string[]>([
  [".js",[".ts",".tsx",".d.ts"]], [".mjs",[".mts",".d.mts"]], [".cjs",[".cts",".d.cts"]],
]);

/** Resolve project-local ESM dependencies for an executable without loading it. */
export async function resolveExecutableGraph(root:string, entry:string,
  canonical:(root:string,absolute:string)=>Promise<string>): Promise<readonly string[]> {
  const files = new Set<string>();
  const pending = [entry];
  while (pending.length) {
    const file = pending.pop()!;
    if (files.has(file)) continue;
    if (files.size >= 4096) throw new TypeError("Executable source graph exceeds the verification budget");
    files.add(file);
    const parsed = parseSync(file,await readFile(resolve(root,file),"utf8"));
    if (parsed.errors.length) throw new TypeError(`Invalid subject source ${file}: ${parsed.errors[0].message}`);
    const imports = parsed.module.staticImports.filter(({entries}) => !entries.length || entries.some(({isType}) => !isType))
      .map(({moduleRequest}) => moduleRequest.value);
    const exports = parsed.module.staticExports.flatMap(({entries}) => entries)
      .filter(({isType,moduleRequest}) => !isType && moduleRequest).map(({moduleRequest}) => moduleRequest!.value);
    for (const path of new Set([...imports,...exports])) {
      if (/^\.\.?\//u.test(path)) pending.push(await canonical(root,resolve(root,dirname(file),path)));
    }
  }
  return [...files].sort();
}

/** Resolve explicit exports in project files without evaluating subject modules. */
export async function resolveExport(root: string, entry: string, name: string, executable: boolean,
    canonical: (root:string,absolute:string)=>Promise<string>, onSubstitution?:()=>void): Promise<readonly string[]> {
  const active = new Set<string>();
  async function resolveModule(file: string, path: string): Promise<string> {
    const absolute = resolve(root,dirname(file),path), extension = extname(absolute);
    const alternatives = (sourceExtensions.get(extension) ?? []).map((suffix)=>absolute.slice(0,-extension.length)+suffix);
    for (const candidate of [...alternatives,absolute]) {
      try {
        const selected = await canonical(root,candidate);
        if (candidate !== absolute) onSubstitution?.();
        return selected;
      }
      catch (error) { if (!(error instanceof FileUnavailable) && !isUnavailablePath(error)) throw error; }
    }
    throw new FileUnavailable(`Unresolved local export source ${path} in ${file}`);
  }
  async function visit(file:string, requested:string): Promise<string[]> {
    const key = JSON.stringify([file,requested]);
    if (active.has(key) || active.size >= 64) throw new TypeError(`Unresolved export chain for ${requested} in ${file}`);
    active.add(key);
    try {
      if (executable && /\.d\.[cm]?ts$/u.test(file)) throw new TypeError(`Erased runtime export ${requested} in ${file}`);
      const parsed = parseSync(file,await readFile(resolve(root,file),"utf8"));
      if (parsed.errors.length) throw new TypeError(`Invalid subject source ${file}: ${parsed.errors[0].message}`);
      const declarations = new Set<string>(), runtime = new Set<string>();
      for (const statement of parsed.program.body) {
        const node = statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration" ? statement.declaration : statement;
        if (!node) continue;
        const local = new Set<string>();
        if (node.type === "VariableDeclaration") {
          for (const item of node.declarations) names(item.id,local);
        } else if ("id" in node && node.id?.type === "Identifier") local.add(node.id.name);
        for (const localName of local) {
          declarations.add(localName);
          if (emits(node)) runtime.add(localName);
        }
      }
      const entries = parsed.module.staticExports.flatMap(({entries})=>entries).filter((entry)=>
        entry.exportName.kind === "Default" ? requested === "default" : entry.exportName.name === requested);
      for (const exported of entries) {
        if (executable && exported.isType) continue;
        if (exported.moduleRequest) {
          const path = exported.moduleRequest.value;
          const imported = exported.importName.name;
          if (!imported || !/^\.\.?\//u.test(path)) continue;
          const next = await resolveModule(file,path);
          return [file,...await visit(next,imported)];
        }
        if (exported.localName.name && (executable ? runtime : declarations).has(exported.localName.name)) return [file];
        if (!exported.localName.name && exported.exportName.kind === "Default" && parsed.program.body.some((node)=>
          node.type === "ExportDefaultDeclaration" && (!executable || emits(node.declaration)))) return [file];
      }
      throw new TypeError(`Unresolved ${executable ? "runtime export" : "exported declaration"} ${requested} in ${file}`);
    } finally { active.delete(key); }
  }
  return Object.freeze([...new Set(await visit(entry,name))].sort());
}
