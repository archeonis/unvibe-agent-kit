import { capability as induction, inductionChecker } from "./lean/check.mjs";
const filename = (name) => {
  // Dots are structural delimiters when combining names.
  const encoded = encodeURIComponent(name).replace(/[.!'()*]/gu, (char) => "%" + char.codePointAt(0).toString(16).toUpperCase());
  return /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/iu.test(encoded) ? "_" + encoded : encoded;
};
const inline = (text) => String(text).replace(/[\\`*_{}\[\]<>#]/gu, "\\$&");
function code(source) {
  const size = Math.max(2, ...[...source.matchAll(/`+/gu)].map(([run]) => run.length)) + 1;
  const fence = "`".repeat(size);
  return `${fence}uv\n${source}\n${fence}`;
}

const markdown = {
  generate({ specification, modules }) {
    const pages = new Map(modules.map(({id, name}) => [id, `${filename(name.name)}.md`]));
    const owners = new Map(specification.files.flatMap(({declarations}) => declarations.map(({id, ownerId}) => [id, ownerId])));
    const sources = new Map(specification.files.map(({path, sourceText}) => [path, sourceText]));
    const contracts = new Map(specification.contracts.map((contract) => [contract.moduleId, contract]));
    const artifacts = modules.map((module) => {
      const lines = [`# ${inline(module.name.name)}`, "", module.description ?? ""];
      const contract = contracts.get(module.id);
      for (const [label, refs] of [["Requires", contract?.requires], ["Provides", contract?.provides]]) {
        if (!refs?.length) continue;
        lines.push("", `## ${label}`, "");
        for (const ref of refs) {
          const owner = pages.get(owners.get(ref.targetId));
          const title = inline(ref.segments.join("."));
          lines.push(owner ? `- [${title}](./${encodeURIComponent(owner)})` : `- ${title}`);
        }
      }
      for (const declaration of [...module.declarations, ...(module.refinements ?? [])]) {
        const {span} = declaration;
        lines.push("", `## ${inline(declaration.name.name)}`, "");
        if (declaration.description) lines.push(declaration.description, "");
        const source = sources.get(span.file)?.slice(span.start.offset, span.end.offset);
        if (source) lines.push(code(source));
      }
      return { path: pages.get(module.id), content: lines.join("\n") + "\n", mode: "overwrite" };
    });
    const used = new Set([...pages.values()].map((page) => page.toLowerCase()));
    let path = "index.md";
    while (used.has(path.toLowerCase())) path = "_" + path;
    artifacts.push({
      path,
      content: ["# Specification", "", ...modules.map((module) =>
        `- [${inline(module.name.name)}](./${encodeURIComponent(pages.get(module.id))})`), ""].join("\n"),
      mode: "overwrite",
    });
    return { artifacts };
  },
};

const typescript = {
  async generate({ modules, host }) {
    const artifacts = [];
    const diagnostics = [];
    for (const module of modules) for (const refinement of module.refinements ?? []) {
      if (refinement.concrete?.kind !== "concrete-artifact") continue;
      const name = `${filename(module.name.name)}.${filename(refinement.name.name)}`;
      try {
        const { kind, content } = await host.sutContract(refinement.id);
        artifacts.push({ path: `contracts/${name}.ts`, content, mode: "overwrite" });
        const scaffold = kind === "operation"
          ? `import type { Sut } from "../contracts/${name}.js";\n\nconst sut: Sut = () => {\n  throw new Error("Not implemented");\n};\n\nexport default sut;\n`
          : `import { observeState } from "@archeonis/unvibe-sut-api";\nimport type { CreateSut } from "../contracts/${name}.js";\n\nconst createSut: CreateSut = () => ({\n  [observeState]() { throw new Error("Not implemented"); },\n  step() { throw new Error("Not implemented"); },\n});\n\nexport default createSut;\n`;
        artifacts.push({ path: `implementations/${name}.ts`, content: scaffold, mode: "create-once" });
      } catch (error) {
        diagnostics.push({ severity: "error", message: error instanceof Error ? error.message : String(error), span: refinement.span });
      }
    }
    return { artifacts, diagnostics };
  },
};

export function createPlugin(settings) {
  return {
    generators: { "docs.markdown": markdown, "typescript.sut": typescript },
    modelChecks: {[induction]:inductionChecker(settings)},
  };
}
export default createPlugin();
