import { copyFile, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = join(root, "packages/agents");
const metadata = JSON.parse(await readFile(join(pkg, "package.json"), "utf8"));
const definitions = join(pkg, "agent-definitions");
const manifest = JSON.parse(await readFile(join(definitions, "manifest.json"), "utf8"));
const json = value => JSON.stringify(value, null, 2) + "\n";
const plugin = "unvibe";
for (const runtime of ["pi", "claude", "codex"]) {
  const target = join(pkg, "runtime", runtime, "agents");
  // Only regenerate the documented agent output directories.
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  for (const [name, definition] of Object.entries(manifest)) {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error("Invalid agent name: " + name);
    const source = await readFile(join(definitions, name + ".md"), "utf8");
    const [, body] = source.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n([\s\S]*)$/) ?? [];
    if (!body) throw new Error("Missing agent body: " + name);
    if (runtime === "codex") {
      const instructions = `Use the ${definition.skill} skill.\n\n${body}`;
      await writeFile(join(target, name + ".toml"), [
        "name = " + JSON.stringify(name),
        "description = " + JSON.stringify(definition.description),
        "developer_instructions = " + JSON.stringify(instructions),
        "",
      ].join("\n"));
      continue;
    }
    const fields = [
      "---",
      "name: " + name,
      "description: " + JSON.stringify(definition.description),
      ...(runtime === "pi"
        ? ["skills: " + definition.skill,
           ...(definition.readonly ? ["tools: read, grep, find, ls"] : [])]
        : ["skills:", "  - " + plugin + ":" + definition.skill,
           ...(definition.readonly ? ["tools: Read, Grep, Glob"] : []),
           "model: inherit"]),
      "---",
    ].join("\n");
    await writeFile(join(target, name + ".md"), fields + "\n" + body);
  }
}
await writeFile(join(pkg, "plugin.json"), json({
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  name: plugin,
  version: metadata.version,
  description: metadata.description,
  license: metadata.license,
  extensions: { "com.openai": { interface: { displayName: "Unvibe" } } },
}));
await mkdir(join(pkg, ".claude-plugin"), { recursive: true });
await writeFile(join(pkg, ".claude-plugin/plugin.json"), json({
  name: plugin, version: metadata.version, description: metadata.description,
  agents: Object.keys(manifest).map(name => "./runtime/claude/agents/" + name + ".md"),
}));
await mkdir(join(root, ".claude-plugin"), { recursive: true });
await writeFile(join(root, ".claude-plugin/marketplace.json"), json({
  name: "archeonis", owner: { name: "Archeonis" },
  plugins: [{
    name: plugin,
    source: {
      source: "npm", package: metadata.name, version: metadata.version,
      registry: metadata.publishConfig.registry,
    },
  }],
}));
await copyFile(join(root, "packages/language/grammar/Unvibe.g4"), join(pkg, "skills/unvibe-specification/references/Unvibe.g4"));
for (const [source, target] of [["language.md", "language-reference.md"], ["semantics.md", "semantics.md"]]) {
  await copyFile(join(root, "packages/language/reference", source), join(pkg, "skills/unvibe-specification/references", target));
}
console.log("Generated native agent profiles and plugin manifests for " + metadata.name + "@" + metadata.version);
