import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { encodePoint, isPoint, type Point } from "@archeonis/unvibe-language";
import { RefinementError, type AdapterRef, type ArtifactRef } from "./registration.ts";

export type BuildFile = Readonly<{ path: string; digest: string }>;
export type NodeBuild = Readonly<{
  root: string;
  artifact: ArtifactRef;
  source: readonly BuildFile[];
  output: readonly BuildFile[];
  /** Export name -> pinned entry module. */
  targets: Readonly<Record<string, string>>;
}>;
export type NodeAdapterContext = Readonly<{ artifact: ArtifactRef; adapter: AdapterRef }>;
export type NodeObservationAdapter = Readonly<{
  id: string; digest: string;
  arguments(input: Point, context: NodeAdapterContext): readonly unknown[];
  observe(input: Point, result: TargetOutcome, context: NodeAdapterContext): Point;
}>;
export type TargetOutcome = Readonly<{ kind: "returned"; value: unknown }> |
  /** Non-Error throws carry the thrown value; Errors carry their own data properties other than name, message and stack. */
  Readonly<{ kind: "target-threw"; value: Readonly<{ name: string; message: string; payload: unknown }> }>;
export type NodeObservation = Readonly<{ input: Point; kind: TargetOutcome["kind"]; concrete: Point; receipt: string; rawDigest: string }> |
  Readonly<{ input: Point; kind: "incomplete" | "execution-fault"; reason: string; rawDigest?: string; targetOutcome?: TargetOutcome["kind"] }>;
export type AcquisitionRequest = Readonly<{ artifact: ArtifactRef; adapter: AdapterRef; inputs: readonly Point[]; timeoutMs?: number }>;
export type AcquisitionResult = Readonly<{ artifactDigest: string; adapterDigest: string; observations: readonly NodeObservation[] }>;
const digest = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const canonical = (path: string) => typeof path === "string" && !!path && !isAbsolute(path) && !path.includes("\\") && !path.includes("\0") &&
  !path.startsWith("../") && posix.normalize(path) === path && path !== ".." && path !== ".";
const artifactError = (reason: string): never => { throw new RefinementError("artifact", reason); };
/** Acquisition could not confirm the pinned build; a later fingerprint cannot erase this observation. */
export class PinnedArtifactDrift extends RefinementError {
  constructor(reason: string) { super("artifact", reason); }
}
const sorted = (files: readonly BuildFile[]) => [...files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const adapterKey = ({id, digest}: { id: string; digest: string }) => JSON.stringify([id, digest]);

function receiptFor({ artifact, adapter }: NodeAdapterContext, index: number, input: string, kind: TargetOutcome["kind"], rawDigest: string, concrete: string): string {
  return `unvibe-node-receipt-v1:${digest(JSON.stringify([artifact.locator, artifact.revision, artifact.contentDigest, adapter.id,
    adapter.digest, adapter.target, process.version, index, input, kind, rawDigest, concrete]))}`;
}

/** Fail closed before using acquisitions as premises, including when a successful attempt lacks its receipt. */
export function validateAcquisitionResult(request: AcquisitionRequest, received: AcquisitionResult): void {
  if (received.artifactDigest !== request.artifact.contentDigest || received.adapterDigest !== request.adapter.digest || received.observations.length !== request.inputs.length) {
    artifactError("Acquisition identity or attempts do not match the registered artifact");
  }
  for (const [index, o] of received.observations.entries()) {
    const input = encodePoint(o.input);
    if (input !== encodePoint(request.inputs[index])) artifactError("Observation input differs from its acquisition request");
    if ("reason" in o) {
      if (o.kind !== "incomplete" && o.kind !== "execution-fault") artifactError("Unknown acquisition outcome");
      if ((o.rawDigest !== undefined || o.targetOutcome !== undefined) && (o.kind !== "execution-fault" ||
          (o.rawDigest !== undefined && !/^[0-9a-f]{64}$/.test(o.rawDigest)) || (o.targetOutcome !== "returned" && o.targetOutcome !== "target-threw"))) {
        artifactError("Invalid raw outcome metadata for failed observation");
      }
      continue;
    }
    if (o.kind !== "returned" && o.kind !== "target-threw") artifactError("Unknown acquisition outcome");
    if (!o.receipt) artifactError("Missing required observation receipt");
    if (!/^[0-9a-f]{64}$/.test(o.rawDigest) || o.receipt !== receiptFor(request, index, input, o.kind, o.rawDigest, encodePoint(o.concrete))) {
      artifactError("Observation receipt does not match the pinned attempt");
    }
  }
}

/** Identity includes source provenance, executable dependency contents and export mapping. */
export function nodeBuildDigest(build: Pick<NodeBuild, "source" | "output" | "targets">): string {
  const files = (list: readonly BuildFile[]) => sorted(list).map(({ path, digest }) => [path, digest]);
  return `unvibe-node-build-v1:${digest(JSON.stringify([files(build.source), files(build.output), Object.entries(build.targets).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)]))}`;
}
function validateInventory(files: readonly BuildFile[]): void {
  const paths = new Set<string>();
  for (const { path, digest } of files) {
    if (!canonical(path) || paths.has(path) || !/^[0-9a-f]{64}$/.test(digest)) artifactError("Invalid or duplicated pinned build file");
    paths.add(path);
  }
  if (!paths.size) artifactError("Empty pinned build inventory");
}
async function readPinned(root: string, file: BuildFile): Promise<Buffer> {
  try {
    const path = await realpath(resolve(root, file.path));
    const within = relative(root, path);
    if (within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within)) {
      throw new PinnedArtifactDrift(`Pinned file drift: ${file.path}`);
    }
    const bytes = await readFile(path);
    if (digest(bytes) !== file.digest) throw new PinnedArtifactDrift(`Pinned file drift: ${file.path}`);
    return bytes;
  } catch (error) {
    if (error instanceof RefinementError) throw error;
    throw new PinnedArtifactDrift(`Pinned file unavailable: ${file.path}`);
  }
}

type WorkerReply = (TargetOutcome & Readonly<{rawDigest: string}>) |
  Readonly<{kind: "invalid" | "incomplete" | "execution-fault"; reason: string; rawDigest?: string; targetOutcome?: TargetOutcome["kind"]}>;
async function execute(entry: string, allowed: string[], target: string, args: readonly unknown[], timeout: number): Promise<WorkerReply> {
  let worker: Worker;
  try { worker = new Worker(new URL("./node-worker.js", import.meta.url), {
    workerData: { entry, allowed, target, args }, execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: 128, stackSizeMb: 4 },
  }); }
  catch { return { kind: "execution-fault", reason: "Unable to start trusted Node worker" }; }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<WorkerReply>((done) => {
      timer = setTimeout(() => done({ kind: "incomplete", reason: "Node observation timed out" }), timeout);
      worker.once("message", done);
      worker.once("error", () => done({ kind: "execution-fault", reason: "Node worker failed" }));
      worker.once("exit", () => done({ kind: "execution-fault", reason: "Node worker exited without an observation" }));
    });
  } finally { clearTimeout(timer); await worker.terminate(); }
}

/** Trusted local Node execution with a fresh worker per attempt. Not a sandbox. */
export function createNodeAcquisition(settings: Readonly<{ mode: "trusted-local"; builds: readonly NodeBuild[]; adapters: readonly NodeObservationAdapter[] }>) {
  if (settings.mode !== "trusted-local") artifactError("Unsupported artifact isolation mode; only trusted local execution is available");
  const builds = new Map<string, NodeBuild>();
  for (const build of settings.builds) {
    validateInventory(build.source); validateInventory(build.output);
    if (builds.has(build.artifact.locator) || nodeBuildDigest(build) !== build.artifact.contentDigest) artifactError("Duplicate locator or invalid build identity");
    if (!Object.values(build.targets).length || Object.values(build.targets).some((path) => !path.endsWith(".mjs") || !build.output.some((file) => file.path === path))) {
      artifactError("Node targets must name pinned .mjs modules");
    }
    builds.set(build.artifact.locator, { root: resolve(build.root), artifact: {...build.artifact}, source: build.source.map((file) => ({...file})), output: build.output.map((file) => ({...file})), targets: {...build.targets} });
  }
  const adapters = new Map<string, NodeObservationAdapter>();
  for (const adapter of settings.adapters) {
    // Both callbacks see the same registered receiver, but neither can replace
    // the other callback or change the identity bound to its receipts.
    const pinned = Object.freeze({...adapter});
    const key = adapterKey(pinned);
    if (!pinned.id || !pinned.digest || adapters.has(key)) artifactError("Missing or duplicate trusted adapter identity");
    adapters.set(key, pinned);
  }
  async function fingerprint(artifact: ArtifactRef): Promise<{ identity: string; pinned: boolean }> {
    const build = builds.get(artifact.locator);
    if (!build) return {identity:digest(JSON.stringify([artifact.locator, "unregistered"])),pinned:false};
    const root = await realpath(build.root).catch(() => undefined);
    async function fileState(file: BuildFile): Promise<readonly [string, string]> {
      if (!root) return [file.path, "root-unavailable"];
      try {
        const path = await realpath(resolve(root, file.path));
        const within = relative(root, path);
        if (within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within)) return [file.path, "outside-root"];
        return [file.path, digest(await readFile(path))];
      } catch { return [file.path, "unavailable"]; }
    }
    const source = await Promise.all(sorted(build.source).map(fileState));
    const output = await Promise.all(sorted(build.output).map(fileState));
    const matches = (states: readonly (readonly [string,string])[], files: readonly BuildFile[]) => {
      const expected = new Map(files.map(({path,digest}) => [path,digest]));
      return states.every(([path, observed]) => observed === expected.get(path));
    };
    return {
      identity: digest(JSON.stringify(["unvibe-node-acquisition-v7", artifact.locator, artifact.revision, artifact.contentDigest, build.artifact.revision,
        build.artifact.contentDigest, process.version, source, output])),
      // Match against the manifest using the very reads that produced identity.
      pinned: artifact.revision === build.artifact.revision && artifact.contentDigest === build.artifact.contentDigest &&
        matches(source, build.source) && matches(output, build.output),
    };
  }
  return Object.freeze({ fingerprint,
    async matchesSource(artifact:ArtifactRef, target:string, absolute:string, selected:readonly string[]):Promise<boolean> {
      const build=builds.get(artifact.locator);
      if (!build || !Object.hasOwn(build.targets,target)) return false;
      try {
        const root=await realpath(build.root);
        const file=relative(root,absolute).split(sep).join("/");
        const pinned=new Set(build.source.map(({path})=>path));
        return file === artifact.locator && pinned.has(file) && selected.every((path)=>pinned.has(relative(root,path).split(sep).join("/")));
      } catch { return false; }
    },
    async acquire(request: AcquisitionRequest): Promise<AcquisitionResult> {
    const artifact = Object.freeze({ ...request.artifact }), adapter = Object.freeze({ ...request.adapter }), inputs = [...request.inputs];
    const context: NodeAdapterContext = Object.freeze({ artifact, adapter });
    const timeoutMs = request.timeoutMs ?? 1000;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30_000 || inputs.length > 10_000) artifactError("Invalid Node observation budget");
    const build = builds.get(artifact.locator) ?? artifactError("Artifact locator is not trusted");
    if (build.artifact.contentDigest !== artifact.contentDigest || build.artifact.revision !== artifact.revision) artifactError("Artifact revision or content changed");
    const observer = adapters.get(adapterKey(adapter)) ?? artifactError("Adapter identity is not trusted");
    const entry = Object.hasOwn(build.targets, adapter.target) ? build.targets[adapter.target] : artifactError("Export is not a trusted target");
    const root = await realpath(build.root).catch(() => { throw new PinnedArtifactDrift("Pinned build root is unavailable"); });
    for (const source of build.source) await readPinned(root, source);
    const snapshot = await mkdtemp(resolve(tmpdir(), "unvibe-node-build-"));
    const url = (path: string) => pathToFileURL(resolve(snapshot, path)).href;
    try {
      for (const output of build.output) {
        const bytes = await readPinned(root, output);
        const target = resolve(snapshot, output.path);
        await mkdir(dirname(target), {recursive: true});
        await writeFile(target, bytes);
      }
      const allowed = build.output.map(({ path }) => url(path));
      const observations: NodeObservation[] = [];
      for (const [index, input] of inputs.entries()) {
        try {
          if (!isPoint(input)) artifactError("Expected a canonical Node observation input");
          const bytes = encodePoint(input);
          const raw = await execute(url(entry), allowed, adapter.target, observer.arguments(input, context), timeoutMs);
          if (raw.kind === "invalid") artifactError(raw.reason);
          if (!("value" in raw)) {
            observations.push({ input, kind: raw.kind === "incomplete" ? "incomplete" : "execution-fault", reason: raw.reason,
              ...(raw.targetOutcome ? {targetOutcome:raw.targetOutcome,rawDigest:raw.rawDigest} : {}) });
            continue;
          }
          const {kind:targetOutcome,rawDigest} = raw;
          if (!/^[0-9a-f]{64}$/.test(rawDigest)) artifactError("Missing or invalid raw worker outcome digest");
          // Only the captured kind and digest bind receipts; the adapter sees
          // an immutable envelope for its conversion of the actual payload.
          const outcome: TargetOutcome = raw.kind === "target-threw"
            ? Object.freeze({kind:raw.kind,value:Object.freeze(raw.value)}) : Object.freeze({kind:raw.kind,value:raw.value});
          try {
            const concrete = observer.observe(input, outcome, context);
            const receipt = receiptFor(context, index, bytes, targetOutcome, rawDigest, encodePoint(concrete));
            observations.push({ input, concrete, kind: targetOutcome, receipt, rawDigest });
          } catch {
            observations.push({ input, kind: "execution-fault", reason: `Adapter could not represent ${targetOutcome}`, rawDigest, targetOutcome });
          }
        } catch (error) {
          if (error instanceof RefinementError) throw error;
          observations.push({ input, kind: "execution-fault", reason: "Node observation harness or adapter failed" });
        }
      }
      return Object.freeze({ artifactDigest: artifact.contentDigest, adapterDigest: adapter.digest,
        observations: Object.freeze(observations.map((observation) => Object.freeze(observation))) });
    } finally { await rm(snapshot, {recursive: true, force: true}); }
  } });
}
