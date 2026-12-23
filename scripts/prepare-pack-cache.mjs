import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { consumerTools, consumerWorkspaces, pluginWorkspaces } from "./pack-consumer-inputs.mjs";

const root = new URL("../", import.meta.url);
const scratch = mkdtempSync(join(tmpdir(), "unvibe-pack-cache-"));
const packs = join(scratch, "packs");
const consumer = join(scratch, "consumer");
const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {cwd, stdio:"inherit"});
try {
  mkdirSync(packs);
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), '{"name":"unvibe-cache-consumer","private":true,"type":"module"}');
  npm(root,"pack","--offline","--ignore-scripts","--pack-destination",packs,...consumerWorkspaces,...pluginWorkspaces);
  // Resolve the same graph as the offline test, including platform-specific packages.
  npm(consumer,"install","--ignore-scripts","--no-audit","--no-fund","--save-dev",
    ...readdirSync(packs).map((name)=>join(packs,name)),...consumerTools);
} finally { rmSync(scratch,{recursive:true,force:true}); }
