// Install published packages from GitHub Packages into an empty directory, check that the neutral install holds no optional tool, install the
// tools explicitly and run the shared-paths scenario against the registry packages. Needs a registry login in the user's .npmrc.
// Usage: node scripts/registry-consumer-check.mjs <empty-directory> <cli> <verification> <agents> [record.json]
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { consumerTools } from "./pack-consumer-inputs.mjs";
import { runSharedPaths } from "./shared-paths-scenario.mjs";

const [directory, cli, verification, agents, recordPath] = process.argv.slice(2);
assert.ok(directory && cli && verification && agents, "Usage: registry-consumer-check.mjs <empty-directory> <cli> <verification> <agents> [record.json]");
const consumer = resolve(directory);
mkdirSync(consumer, { recursive: true });
assert.deepEqual(readdirSync(consumer), [], "The directory must be empty");
copyFileSync(join(homedir(), ".npmrc"), join(consumer, ".npmrc"));
writeFileSync(join(consumer, "package.json"), '{"name":"registry-consumer","private":true,"type":"module"}');
const npm = (...args) => execFileSync("npm", args, { cwd: consumer, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
const install = (...specs) => npm("install", "--no-audit", "--no-fund", "--save-dev", "--save-exact", ...specs);
const lock = () => JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8")).packages;

install(`@archeonis/unvibe-cli@${cli}`, `@archeonis/unvibe-verification@${verification}`, `@archeonis/unvibe-agents@${agents}`);
const neutral = lock();
const optional = [...consumerTools.map((spec) => spec.slice(0, spec.lastIndexOf("@"))), "@earendil-works/pi-coding-agent", "pure-rand", "typescript"];
for (const tool of optional) assert.ok(!Object.keys(neutral).some((path) => path.endsWith(`node_modules/${tool}`)), `The neutral install holds ${tool}`);
const neutralPackages = Object.keys(neutral).filter((path) => path.includes("@archeonis/")).sort();

install(...consumerTools);
const installed = lock();
const registry = Object.fromEntries(["cli", "verification", "agents", "language"].map((name) => {
  const entry = installed[`node_modules/@archeonis/unvibe-${name}`];
  assert.match(entry.resolved, /^https:\/\/npm\.pkg\.github\.com\//u, `${name} is not from GitHub Packages`);
  return [`@archeonis/unvibe-${name}`, { version: entry.version, resolved: entry.resolved, integrity: entry.integrity }];
}));
assert.equal(registry["@archeonis/unvibe-cli"].version, cli);
assert.equal(registry["@archeonis/unvibe-verification"].version, verification);
assert.equal(registry["@archeonis/unvibe-agents"].version, agents);

const compiler = ["node_modules/typescript", "node_modules/archunit/node_modules/typescript"].map((path) => join(consumer, path))
  .find((path) => { try { return Number(JSON.parse(readFileSync(join(path, "package.json"), "utf8")).version.split(".")[0]) < 7; } catch { return false; } });
assert.ok(compiler, "A compiler with a program API is installed with ArchUnitTS");
const unified = (...args) => spawnSync(process.execPath, ["./node_modules/@archeonis/unvibe-cli/bin/unvibe.mjs", "verify", "--json", ...args], { cwd: consumer, encoding: "utf8" });
const scenario = runSharedPaths({ consumer, unified, compiler });
const record = { checkedAt: new Date().toISOString(), node: process.version, registry, neutralInstallArchonisPackages: neutralPackages, optionalToolsAbsentFromNeutralInstall: optional,
  explicitTools: consumerTools, compiler: JSON.parse(readFileSync(join(compiler, "package.json"), "utf8")).version, command: "unvibe verify --json --binding refinements/shared.refinement.ts",
  obligations: scenario.obligations, refutedByDeviation: "every obligation was also run against a deviating implementation or expectation and refuted" };
if (recordPath) writeFileSync(resolve(recordPath), `${JSON.stringify(record, null, 2)}\n`);
console.log(JSON.stringify(record, null, 2));
