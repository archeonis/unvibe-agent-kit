import { freezeLinkedModel } from "@archeonis/unvibe-plugin-api";
import type { CheckContext, CheckRequest, LinkedModel, VerificationDisposition, VerificationReport } from "@archeonis/unvibe-plugin-api";
import { admitPluginEvidence, executePlugin, replayPluginDiagnostics } from "./plugin-loader.js";
import type { InstalledPlugin, PluginSelector, PluginTrust } from "./plugin-loader.js";

type Phase = "planned" | "running" | "rechecking" | "finished";
export type VerificationRun = Readonly<{report:VerificationReport; phases:readonly Phase[]}>;
type Replay = NonNullable<ReturnType<typeof replayPluginDiagnostics>>;
type LoaderOutcome = Awaited<ReturnType<typeof executePlugin>>["outcome"];
type Recheck = Parameters<typeof admitPluginEvidence>[3];
const provenance = new WeakMap<VerificationRun,Replay>();

// A trusted in-process plugin may finish after cancellation. Its late result is never admitted.
async function untilAborted<T>(action:()=>Promise<T>,signal:AbortSignal): Promise<T | undefined> {
    if (signal.aborted) return;
    let abort:()=>void = ()=>{};
    const stopped = new Promise<undefined>(resolve=>{abort=()=>resolve(undefined);});
    signal.addEventListener("abort",abort,{once:true});
    try {
        return await Promise.race([stopped,action()]);
    } finally {
        signal.removeEventListener("abort",abort);
    }
}

function loaderDiagnostic(code: Extract<LoaderOutcome,{kind:"open"}>["code"]):
    Readonly<{verdict:"open"|"rejected";diagnostic:string}> {
    switch (code) {
        case "cancelled": return {verdict:"open",diagnostic:"cancelled"};
        case "invalid-candidate":
        case "manifest-export-mismatch": return {verdict:"rejected",diagnostic:"invalid-result"};
        case "invalid-request": return {verdict:"rejected",diagnostic:"invalid-request"};
        case "backend-failed": return {verdict:"open",diagnostic:"backend-failed"};
        default: return {verdict:"open",diagnostic:"unavailable-plugin"};
    }
}

export async function runVerification(catalog: readonly InstalledPlugin[], request: CheckRequest, selector: PluginSelector,
    view: LinkedModel, context: CheckContext, trust: PluginTrust, recheck: Recheck): Promise<VerificationRun> {
    const original = structuredClone(request);
    const identity = {obligation:original.obligation.id,model:original.model,subject:original.obligation.subject,
        scope:original.obligation.scope};
    const phases: Phase[] = ["planned"];
    const finish = (outcome:VerificationDisposition,replay?:Replay): VerificationRun => {
        const run:VerificationRun = Object.freeze({report:Object.freeze({...identity,...outcome}),phases:Object.freeze([...phases,"finished" as const])});
        if (replay) provenance.set(run,replay);
        return run;
    };
    const cancelled = () => finish({verdict:"open",diagnostic:"cancelled"});
    if (context.signal.aborted) return cancelled();
    const budget = context.limits.wallTimeMs;
    if (!Number.isSafeInteger(budget) || budget<1 || budget>2**31-1) return finish({verdict:"rejected",diagnostic:"invalid-request"});
    const signal = AbortSignal.any([context.signal,AbortSignal.timeout(budget)]);
    const linked = freezeLinkedModel(view);
    const execution = await untilAborted(()=>executePlugin(catalog,original,selector,linked,{...context,signal},trust),signal);
    if (!execution || signal.aborted) return cancelled();
    const {outcome} = execution;
    if (outcome.kind === "open") {
        const result = loaderDiagnostic(outcome.code);
        if (result.diagnostic === "invalid-result" || result.diagnostic === "backend-failed") phases.push("running");
        return finish(result);
    }
    phases.push("running");
    const replay = replayPluginDiagnostics(execution,true);
    const {kind} = outcome.candidate;
    if (kind === "declined" || kind === "failed" || kind === "incomplete") {
        return finish({verdict:"open",diagnostic:"no-candidate"},replay);
    }
    phases.push("rechecking");
    const accepted = await untilAborted(()=>admitPluginEvidence(execution,original,linked,recheck),signal);
    if (signal.aborted) return cancelled();
    return accepted ? finish({verdict:"accepted",basis:kind},replay)
        : finish({verdict:"rejected",diagnostic:"evidence-rejected"},replay);
}

export function replayVerification(run: VerificationRun, authorized: boolean): Replay | undefined {
    const replay = provenance.get(run);
    if (authorized && replay) return structuredClone(replay);
}
