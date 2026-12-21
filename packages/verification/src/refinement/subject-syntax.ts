import { parseSync } from "oxc-parser";

/** Resolve explicit local TypeScript exports without importing the subject. */
export function requireLocalExport(file: string, text: string, name: string, executable: boolean): void {
  const parsed = parseSync(file,text);
  if (parsed.errors.length) throw new TypeError(`Invalid subject source ${file}: ${parsed.errors[0].message}`);
  const declarations = new Set<string>(), runtime = new Set<string>();
  for (const statement of parsed.program.body) {
    const node = statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration" ? statement.declaration : statement;
    if (!node) continue;
    if (node.type === "VariableDeclaration") {
      for (const item of node.declarations) if (item.id.type === "Identifier") {
        declarations.add(item.id.name);
        if (!node.declare) runtime.add(item.id.name);
      }
    } else if ("id" in node && node.id?.type === "Identifier") {
      declarations.add(node.id.name);
      if (node.type !== "TSInterfaceDeclaration" && node.type !== "TSTypeAliasDeclaration" &&
          !("declare" in node && node.declare) && node.type !== "TSDeclareFunction") runtime.add(node.id.name);
    }
  }
  const entries = parsed.module.staticExports.flatMap(({entries})=>entries).filter((entry)=>
    entry.exportName.kind === "Default" ? name === "default" : entry.exportName.name === name);
  if (!entries.some((entry) => !entry.moduleRequest && (!executable || !entry.isType) && (
    entry.localName.name ? (executable ? runtime : declarations).has(entry.localName.name) : entry.exportName.kind === "Default"
  ))) throw new TypeError(`Unresolved local ${executable ? "runtime export" : "exported declaration"} ${name} in ${file}`);
}
