import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSamplingScenario } from "./sampling-scenario.mjs";

const workspaceManifest = (name) => JSON.parse(readFileSync(new URL(`../packages/${name}/package.json`, import.meta.url), "utf8"));
const cli = workspaceManifest("cli");
const verification = workspaceManifest("verification");
assert.equal(cli.dependencies[verification.name], verification.version);

const scratch = mkdtempSync(join(tmpdir(), "unvibe-published-sampling-"));
const consumer = join(scratch, "consumer");
const cache = join(scratch, "npm-cache");
try {
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"published-sampling-consumer","private":true,"type":"module"}');
  const install = (...packages) => execFileSync("npm", [
    "install", "--ignore-scripts", "--no-audit", "--no-fund", "--save-exact", "--cache", cache, ...packages,
  ], { cwd: consumer, stdio: "inherit" });
  const lock = () => JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8")).packages;
  install(`${cli.name}@${cli.version}`, `${verification.name}@${verification.version}`);
  const neutral = lock();
  assert.ok(!Object.keys(neutral).some((path) => path.endsWith("node_modules/fast-check")), "Neutral install unexpectedly includes fast-check");

  install("fast-check@4.11.0");
  const installed = lock();
  for (const { name, version } of [
    cli,
    verification,
    { name: "@archeonis/unvibe-language", version: verification.dependencies["@archeonis/unvibe-language"] },
  ]) {
    const entry = installed[`node_modules/${name}`];
    assert.equal(entry.version, version);
    assert.equal(new URL(entry.resolved).origin, "https://npm.pkg.github.com");
    assert.ok(entry.integrity, `Missing npm integrity for ${name}`);
    console.log(`Installed ${name}@${version} from GitHub Packages (${entry.integrity})`);
  }
  assert.equal(installed["node_modules/fast-check"].version, "4.11.0");

  const env = { ...process.env };
  delete env.NODE_AUTH_TOKEN;
  const executable = join(consumer, "node_modules", cli.name, "bin", "unvibe.mjs");
  const verify = (...args) => spawnSync(process.execPath, [executable, "verify", "--json", ...args], {
    cwd: consumer, encoding: "utf8", env, timeout: 60_000,
  });
  const stdlib = join(consumer, "node_modules", "@archeonis/unvibe-language", "stdlib");
  runSamplingScenario({ root: consumer, verify, stdlib });
  console.log("Published PBT and MBT passed the coverage, replay, spec-change and lock-freshness checks.");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
