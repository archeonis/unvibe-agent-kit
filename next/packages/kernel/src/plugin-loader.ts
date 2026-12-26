import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { apiVersion, freezeLinkedModel, validateCandidate, validateCapability, validateCheckRequest } from "@archeonis/unvibe-plugin-api";
import type { Capability, CheckContext, CheckRequest, LinkedModel, PluginCandidate, RequestKind, VersionedIdentity } from "@archeonis/unvibe-plugin-api";
import { executeBackend } from "./plugin-backend.js";
import type { BackendCall, BackendReply } from "./plugin-backend.js";
import { runIsolated } from "./plugin-isolation.js";
import type { DockerPolicy } from "./plugin-isolation.js";

type Manifest = Readonly<{apiVersion:number; entry:string; tool:VersionedIdentity; capabilities:readonly Capability[]}>;
export type InstalledPlugin = Readonly<{name:string; version:string; directory:string; manifest:Manifest}>;
export type PluginSelector = Readonly<{kind:RequestKind; fragment:string}>;
export type PluginTrust = Readonly<{
    packages: Readonly<Record<string,Readonly<{mode:"host"|"isolated"; version:string}>>>;
    docker?: DockerPolicy;
}>;

type EvidenceCandidate = Extract<PluginCandidate,{evidence:unknown}|{batch:unknown}>;
type OpenCode = Extract<BackendReply,{kind:"open"}>["code"] | "no-eligible-route" | "incompatible-version"
    | "untrusted-route" | "isolation-unavailable" | "invalid-request" | "invalid-candidate";
export type PluginExecution = Readonly<{outcome:
    | Readonly<{kind:"open"; obligation:string; code:OpenCode}>
    | Readonly<{kind:"candidate"; authority:"host"|"isolated"; candidate:PluginCandidate}>
}>;
type Replay = Readonly<{backend:VersionedIdentity; tool:VersionedIdentity}>;
const executions = new WeakMap<PluginExecution,Readonly<{request:CheckRequest; replay:Replay; candidate:PluginCandidate}>>();

function record(value: unknown): value is Record<string,unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function below(root: string, path: string): boolean {
    const name = relative(root,path);
    return name !== "" && name !== ".." && !name.startsWith(".."+sep) && !isAbsolute(name);
}

function manifest(value: unknown): Manifest | undefined {
    if (!record(value) || typeof value.apiVersion !== "number" || !Number.isSafeInteger(value.apiVersion)
        || typeof value.entry !== "string" || !value.entry || value.entry.includes("\\") || isAbsolute(value.entry)
        || value.entry.split("/").some(component=>!component || component===".." || component===".")
        || !record(value.tool) || typeof value.tool.id !== "string" || !value.tool.id
        || typeof value.tool.version !== "string" || !value.tool.version || !Array.isArray(value.capabilities)) return;
    const capabilities = [];
    for (const capability of value.capabilities) {
        if (!record(capability) || capability.apiVersion !== value.apiVersion) return;
        const parsed = validateCapability({...capability,apiVersion});
        if (!parsed.ok) return;
        capabilities.push(Object.freeze({...parsed.value,families:Object.freeze([...parsed.value.families]),
            scopes:Object.freeze([...parsed.value.scopes]),evidence:Object.freeze([...parsed.value.evidence])}));
    }
    if (new Set(capabilities.map(item=>item.id)).size !== capabilities.length) return;
    return Object.freeze({apiVersion:value.apiVersion,entry:value.entry,
        tool:Object.freeze({id:value.tool.id,version:value.tool.version}),capabilities:Object.freeze(capabilities)});
}

export async function discoverPlugins(projectRoot: string, names: readonly string[]): Promise<readonly InstalledPlugin[]> {
    const installRoot = await realpath(join(projectRoot,"node_modules")).catch(()=>undefined);
    if (!installRoot) return [];
    const discovered = [];
    for (const name of [...new Set(names)].sort()) {
        if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(name)) continue;
        try {
            const directory = await realpath(join(installRoot,name));
            if (!below(installRoot,directory)) continue;
            const metadata = await realpath(join(directory,"package.json"));
            if (!below(directory,metadata) || (await stat(metadata)).size > 1024*1024) continue;
            const value: unknown = JSON.parse(await readFile(metadata,"utf8"));
            if (!record(value) || value.name !== name || typeof value.version !== "string" || !value.version) continue;
            const declared = manifest(value.unvibe);
            if (declared) discovered.push(Object.freeze({name,version:value.version,directory,manifest:declared}));
        } catch (error) {
            if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
    }
    return Object.freeze(discovered);
}

function authorization(plugin: InstalledPlugin, trust: PluginTrust) {
    if (!Object.hasOwn(trust.packages,plugin.name)) return;
    const policy = trust.packages[plugin.name];
    if (policy.version === plugin.version) return policy;
}

export function selectPlugin(catalog: readonly InstalledPlugin[], request: CheckRequest, selector: PluginSelector,
    trust: PluginTrust): InstalledPlugin | undefined {
    const eligible = catalog.filter(plugin=>plugin.manifest.capabilities.some(capability=>
        capability.id === request.route && capability.kind === selector.kind && capability.fragment === selector.fragment
        && capability.families.includes(request.obligation.family) && capability.scopes.includes(request.obligation.scope.kind)
        && capability.evidence.includes(request.obligation.requiredEvidence)));
    eligible.sort((left,right)=>left.name < right.name ? -1 : Number(left.name > right.name));
    return eligible.find(plugin=>plugin.manifest.apiVersion === apiVersion && authorization(plugin,trust)) ?? eligible[0];
}

async function backendPath(plugin: InstalledPlugin): Promise<string | undefined> {
    try {
        const file = await realpath(join(plugin.directory,plugin.manifest.entry));
        if (below(plugin.directory,file) && (await stat(file)).isFile()) return file;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
}

function closedCandidate(value: PluginCandidate): value is EvidenceCandidate {
    return "evidence" in value || "batch" in value;
}

export async function executePlugin(catalog: readonly InstalledPlugin[], request: CheckRequest, selector: PluginSelector,
    view: LinkedModel, context: CheckContext, trust: PluginTrust): Promise<PluginExecution> {
    const open = (code:OpenCode): PluginExecution => ({outcome:{kind:"open",obligation:request.obligation.id,code}});
    const linked = freezeLinkedModel(view);
    const checked = validateCheckRequest(request,linked);
    if (!checked.ok) return open(checked.code === "incompatible-version" ? checked.code : "invalid-request");
    const original = structuredClone(checked.value);
    const selected = selectPlugin(catalog,original,selector,trust);
    if (!selected) return open("no-eligible-route");
    if (selected.manifest.apiVersion !== apiVersion) return open("incompatible-version");
    const policy = authorization(selected,trust);
    if (!policy) return open("untrusted-route");
    if (policy.mode === "isolated" && !trust.docker) return open("isolation-unavailable");
    const entry = await backendPath(selected);
    if (!entry) return open("missing-backend");
    const {attempt,limits} = context;
    if (!Number.isSafeInteger(limits.wallTimeMs) || limits.wallTimeMs < 1 || limits.wallTimeMs > 2**31-1) return open("invalid-request");
    const signal = AbortSignal.any([context.signal,AbortSignal.timeout(limits.wallTimeMs)]);
    if (signal.aborted) return open("cancelled");
    const call: BackendCall = {entry,manifest:selected.manifest,request:structuredClone(original),view:linked,
        context:{attempt,limits:structuredClone(limits)}};
    const reply = policy.mode === "host" ? await executeBackend(call,signal)
        : await runIsolated(trust.docker!,selected.directory,relative(selected.directory,entry),call,signal);
    if (!reply) return open("isolation-unavailable");
    if (reply.kind === "open") return open(reply.code);
    if (signal.aborted) return open("cancelled");
    try {
        const candidate = validateCandidate(structuredClone(reply.value),original,linked);
        if (!candidate.ok) return open("invalid-candidate");
        const execution: PluginExecution = Object.freeze({outcome:Object.freeze({kind:"candidate",authority:policy.mode,
            candidate:candidate.value})});
        executions.set(execution,{request:original,candidate:structuredClone(candidate.value),replay:{backend:{id:selected.name,version:selected.version},tool:selected.manifest.tool}});
        return execution;
    } catch {
        return open("invalid-candidate");
    }
}

export async function admitPluginEvidence(result: PluginExecution, request: CheckRequest, view: LinkedModel,
    recheck: (request: CheckRequest, candidate: EvidenceCandidate) => boolean | Promise<boolean>): Promise<boolean> {
    const execution = executions.get(result);
    if (!execution || result.outcome.kind !== "candidate" || !isDeepStrictEqual(execution.request,request)) return false;
    const checked = validateCandidate(structuredClone(execution.candidate),execution.request,view);
    if (!checked.ok || !closedCandidate(checked.value)) return false;
    if ("evidence" in checked.value) {
        const identity = checked.value.evidence.identity;
        if (!isDeepStrictEqual(identity.provider,execution.replay.backend) || !isDeepStrictEqual(identity.tool,execution.replay.tool)) return false;
    }
    try {
        return await recheck(structuredClone(execution.request),checked.value) === true;
    } catch {
        return false;
    }
}

export function replayPluginDiagnostics(result: PluginExecution, authorized: boolean): Replay | undefined {
    const execution = executions.get(result);
    if (authorized && execution) return structuredClone(execution.replay);
}
