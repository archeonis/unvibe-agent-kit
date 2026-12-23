import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFiniteCounter, runFiniteHandshake, runFiniteSimulation } from "./finite-model-scenario.mjs";
import { runSamplingScenario } from "./sampling-scenario.mjs";
import { runConcreteCounterScenario, verifyTrustedCounter } from "./concrete-counter-scenario.mjs";
import { runCommunicationScenario } from "./communication-scenario.mjs";
import { runConcreteOperationScenario } from "./concrete-operation-scenario.mjs";

const workspaceManifest = (name) => JSON.parse(readFileSync(new URL(`../packages/${name}/package.json`, import.meta.url), "utf8"));
const cli = workspaceManifest("cli");
const verification = workspaceManifest("verification");
const sampler = workspaceManifest("plugin-fast-check");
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

  assert.equal(neutral[`node_modules/${sampler.name}`], undefined);
  install(`${sampler.name}@${sampler.version}`);
  const installed = lock();
  for (const { name, version } of [
    cli,
    verification,
    sampler,
    { name: "@archeonis/unvibe-language", version: verification.dependencies["@archeonis/unvibe-language"] },
    { name: "@archeonis/unvibe-plugin-api", version: verification.dependencies["@archeonis/unvibe-plugin-api"] },
  ]) {
    const entry = installed[`node_modules/${name}`];
    assert.equal(entry.version, version);
    assert.equal(new URL(entry.resolved).origin, "https://npm.pkg.github.com");
    assert.ok(entry.integrity, `Missing npm integrity for ${name}`);
    console.log(`Installed ${name}@${version} from GitHub Packages (${entry.integrity})`);
  }
  assert.equal(installed["node_modules/fast-check"].version, sampler.dependencies["fast-check"]);

  const env = { ...process.env };
  delete env.NODE_AUTH_TOKEN;
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  const executable = join(consumer, "node_modules", cli.name, "bin", "unvibe.mjs");
  const verifyFrom = (cwd) => (...args) => spawnSync(process.execPath, [executable, "verify", "--json", ...args], {
    cwd, encoding: "utf8", env, timeout: 60_000,
  });
  const stdlib = join(consumer, "node_modules", "@archeonis/unvibe-language", "stdlib");
  runSamplingScenario({ root: consumer, verify: verifyFrom(consumer), stdlib });
  const counter = join(consumer, "counter");
  runConcreteCounterScenario({ root: counter, verify: verifyFrom(counter),
    verifyWithAuthority: (source) => verifyTrustedCounter({root:counter,verifier:verification.name,source,env}) });
  const machine = join(consumer, "machine-counter");
  runConcreteCounterScenario({root:machine,behavior:"machine",verify:verifyFrom(machine)});
  const handshake = join(consumer, "handshake");
  runCommunicationScenario(handshake, (cwd)=>verifyFrom(cwd)(), join(stdlib,"../examples/handshake.uv"));
  const verifyFinite = (cwd, ...args) => verifyFrom(cwd)(...args);
  runFiniteCounter(join(consumer, "finite-counter"), verifyFinite);
  runFiniteHandshake(join(consumer, "finite-handshake"), verifyFinite, join(stdlib, "../examples/handshake.uv"));
  runFiniteSimulation(join(consumer, "finite-simulation"), verifyFinite);
  const operation = join(consumer, "operation");
  await runConcreteOperationScenario({root:operation,verify:verifyFrom(operation)});
  console.log("Published PBT and MBT passed the coverage, replay, spec-change and lock-freshness checks.");
  console.log("Published concrete manifests passed the counter and operation scenarios, including independent trace coverage.");
  console.log("Published ValidMachine counter replays and the bundled handshake passed.");
  console.log("Published finite counter, handshake and simulation passed, including saved witness and counterexample rechecks.");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
