import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import type { CheckContext, CheckRequest, LinkedModel, Plugin } from "@archeonis/unvibe-plugin-api";

export type BackendCall = Readonly<{
    entry: string;
    manifest: unknown;
    view: LinkedModel;
    request: CheckRequest;
    context: Omit<CheckContext,"signal">;
}>;

export type BackendReply =
    | Readonly<{kind:"candidate"; value:unknown}>
    | Readonly<{kind:"open"; code:"missing-backend"|"manifest-export-mismatch"|"backend-failed"|"cancelled"}>;

export async function executeBackend(call: BackendCall, signal: AbortSignal): Promise<BackendReply> {
    try {
        signal.throwIfAborted();
        const entryUrl = pathToFileURL(call.entry).href;
        const backend = await import(entryUrl);
        if (!isDeepStrictEqual(backend.manifest,call.manifest) || typeof backend.check !== "function") {
            return {kind:"open",code:"manifest-export-mismatch"};
        }
        signal.throwIfAborted();
        const check: Plugin["check"] = backend.check;
        const reference = structuredClone(call.request.model);
        const value = await check(call.request,{...call.context,signal},Object.freeze({
            resolveModel(model) {
                if (!isDeepStrictEqual(model,reference)) throw new Error("Model reference is outside this request");
                return call.view;
            },
        }));
        return {kind:"candidate",value};
    } catch (error) {
        if (signal.aborted) return {kind:"open",code:"cancelled"};
        return {kind:"open",code: (error as NodeJS.ErrnoException)?.code === "ERR_MODULE_NOT_FOUND"
            ? "missing-backend" : "backend-failed"};
    }
}

if (import.meta.main) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of process.stdin) {
        size += chunk.length;
        if (size > 8 * 1024 * 1024) throw new Error("Plugin request exceeds the isolated transport bound");
        chunks.push(chunk);
    }
    const call: BackendCall = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const pending: object[] = [call.view];
    for (const value of pending) {
        Object.freeze(value);
        for (const child of Object.values(value)) {
            if (child && typeof child === "object") pending.push(child);
        }
    }
    const result = await executeBackend(call,AbortSignal.timeout(call.context.limits.wallTimeMs));
    process.stdout.write(JSON.stringify(result));
}
