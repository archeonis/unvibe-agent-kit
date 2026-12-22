import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pkg = fileURLToPath(new URL("../packages/agents/", import.meta.url));
const plugin = JSON.parse(await readFile(join(pkg, "plugin.json"), "utf8"));
const out = join(pkg, "dist");
const temp = await mkdtemp(join(tmpdir(), "unvibe-codex-"));
try {
  const stage = join(temp, "plugin");
  const catalog = join(stage, ".agents", "plugins");
  await mkdir(catalog, { recursive: true });
  for (const path of ["plugin.json", "LICENSE", "README.md"]) {
    await copyFile(join(pkg, path), join(stage, path));
  }
  await cp(join(pkg, "skills"), join(stage, "skills"), { recursive: true });
  await cp(join(pkg, "runtime/codex/agents"), join(stage, "agents"), { recursive: true });
  await writeFile(join(catalog, "marketplace.json"), JSON.stringify({
    name: "archeonis-unvibe",
    interface: { displayName: "Archeonis Unvibe" },
    plugins: [{
      name: plugin.name,
      source: { source: "local", path: "./" },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
      category: "Productivity",
    }],
  }, null, 2) + "\n");
  const portable = ["plugin.json", "skills", "LICENSE"];
  const archives = [
    ["codex", [...portable, "agents", ".agents", "README.md"]],
    ["chatgpt", portable],
  ];
  await mkdir(out, { recursive: true });
  for (const [platform, paths] of archives) {
    const filename = `unvibe-${platform}-${plugin.version}.zip`;
    const zip = join(temp, filename);
    execFileSync("zip", ["-q", "-X", "-D", "-r", zip, ...paths], { cwd: stage, stdio: "inherit" });
    await copyFile(zip, join(out, filename));
    console.log(`Created packages/agents/dist/${filename}`);
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
