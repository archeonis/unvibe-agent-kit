import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runSamplingScenario } from "./sampling-scenario.mjs";
import { runConcreteCounterScenario, runExhaustiveTraceScenario, verifyTrustedCounter } from "./concrete-counter-scenario.mjs";
import { runCommunicationScenario } from "./communication-scenario.mjs";
import { runConcreteOperationScenario } from "./concrete-operation-scenario.mjs";

const workspaceManifest = (name) => JSON.parse(readFileSync(new URL(`../${name === "plugin-fast-check" ? "plugins" : "packages"}/${name}/package.json`, import.meta.url), "utf8"));
const cli = workspaceManifest("cli");
const kernel = workspaceManifest("kernel");
const verification = workspaceManifest("verification");
const sampler = workspaceManifest("plugin-fast-check");
assert.equal(cli.dependencies[kernel.name], kernel.version);
for (const name of ["UNVIBE_ALLOY_JAR","UNVIBE_TLC_JAR"]) {
  assert.ok(process.env[name],name+" must point to a compatible JAR");
}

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
    kernel,
    sampler,
    { name: "@archeonis/unvibe-language", version: kernel.dependencies["@archeonis/unvibe-language"] },
    { name: "@archeonis/unvibe-plugin-api", version: kernel.dependencies["@archeonis/unvibe-plugin-api"] },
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
  const exhaustive = join(consumer,"exhaustive-counter");
  runExhaustiveTraceScenario(exhaustive,verifyFrom(exhaustive));
  console.log("Published CLI exhausts the admitted prefixes with --trace-coverage.");
  const backends = ["plugin-alloy","plugin-tlc"].map(workspaceManifest);
  install(...backends.map(({name,version})=>`${name}@${version}`));
  for (const {name,version} of backends) {
    const entry = lock()[`node_modules/${name}`];
    assert.equal(entry.version,version);
    assert.equal(new URL(entry.resolved).origin,"https://npm.pkg.github.com");
    assert.ok(entry.integrity);
  }
  // The merge gate runs the full engine suite against tarballs. Repeat the
  // installed-contract and end-to-end checks here for the registry artifacts.
  const modelSmoke = "installed plugin manifests dispatch|real backends classify scoped inhabitation|rechecked model path|installed model plugins verify and replay";
  const engines = spawnSync(process.execPath,["--test","--test-name-pattern",modelSmoke,
    fileURLToPath(new URL("model-check-engines.test.mjs",import.meta.url))],{
    cwd:consumer,encoding:"utf8",env:{...env,UNVIBE_MODEL_PLUGIN_CONSUMER:consumer},timeout:840_000,
  });
  assert.ifError(engines.error);
  assert.equal(engines.status,0,engines.stdout+engines.stderr);
  console.log("Published model plugins passed counter, handshake, simulation and replay checks.");
  const operation = join(consumer, "operation");
  await runConcreteOperationScenario({root:operation,verify:verifyFrom(operation)});
  console.log("Published PBT and MBT passed the coverage, replay, spec-change and lock-freshness checks.");
  console.log("Published direct refinements passed the counter and operation scenarios, including independent trace coverage.");
  console.log("Published ValidMachine counter replays and the bundled handshake passed.");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
