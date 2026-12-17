import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { packages } = JSON.parse(readFileSync(new URL("package-lock.json", root), "utf8"));
const specs = ["antlr4ng", "fast-check", "pure-rand"].map((name) => {
  const version = packages[`node_modules/${name}`]?.version;
  if (!version) throw new Error(`Missing ${name} in the workspace lockfile`);
  return `${name}@${version}`;
});
execFileSync(process.execPath, [process.env.npm_execpath, "cache", "add", ...specs], { cwd: root, stdio: "inherit" });
