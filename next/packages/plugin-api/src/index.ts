import { apiVersion, pointEncoding } from "./contracts.js";
import type {
    Capability, CheckRequest, ContractError, ContractResult, EvidenceClass, EvidenceIdentity,
    LinkedModel, LinkedSymbol, ModelRef, ObservationBatch, ObservationValue, PluginCandidate,
    SourceRef, SubjectRef, SymbolRef, VerificationObligation, VerificationScope,
} from "./contracts.js";

export * from "./contracts.js";

function object(value: unknown): value is Record<string,unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
    return typeof value === "string" && value.length > 0;
}

function arrayOf<T>(value: unknown, item: (entry: unknown) => entry is T): value is readonly T[] {
    return Array.isArray(value) && value.every(item);
}

function model(value: unknown): value is ModelRef {
    return object(value) && text(value.snapshot) && arrayOf(value.entrypoints,text)
        && text(value.languageVersion) && text(value.semanticsVersion);
}

function symbol(value: unknown): value is SymbolRef {
    return object(value) && text(value.snapshot) && text(value.symbol);
}

function source(value: unknown): value is SourceRef {
    return object(value) && text(value.snapshot) && text(value.file)
        && typeof value.start === "number" && Number.isSafeInteger(value.start) && value.start >= 0
        && typeof value.end === "number" && Number.isSafeInteger(value.end) && value.end >= value.start;
}

function scope(value: unknown): value is VerificationScope {
    if (!object(value)) return false;
    if (value.kind === "derived") return symbol(value.domain);
    return value.kind === "restricted" && symbol(value.parent) && symbol(value.restriction);
}

function subject(value: unknown): value is SubjectRef {
    if (!object(value)) return false;
    switch (value.kind) {
        case "model": return text(value.snapshot);
        case "artifact": return text(value.revision) && text(value.projection);
        case "sut": return text(value.profile) && text(value.setupVersion) && text(value.observationVersion);
        default: return false;
    }
}

function evidenceClass(value: unknown): value is EvidenceClass {
    return value === "observations" || value === "witness" || value === "proof"
        || value === "solver-result" || value === "assessment";
}

function observation(value: unknown): value is ObservationValue {
    if (!object(value) || !symbol(value.type) || value.encoding !== pointEncoding
        || !text(value.value) || value.value.length > 1_000_000) return false;
    try {
        const envelope: unknown = JSON.parse(value.value);
        return Array.isArray(envelope) && envelope.length === 2
            && envelope[0] === pointEncoding && Array.isArray(envelope[1]);
    } catch {
        return false;
    }
}

function obligation(value: unknown): value is VerificationObligation {
    return object(value) && text(value.id) && text(value.family) && symbol(value.origin) && text(value.clause)
        && text(value.judgment) && arrayOf(value.operands,symbol) && arrayOf(value.assumptions,symbol)
        && arrayOf(value.dependencies,text) && arrayOf(value.subgoals,text) && scope(value.scope)
        && subject(value.subject) && evidenceClass(value.requiredEvidence);
}

function batch(value: unknown): value is ObservationBatch {
    return object(value) && subject(value.subject) && text(value.projection)
        && (value.coverage === "complete" || value.coverage === "partial") && arrayOf(value.values,observation);
}

function versioned(value: unknown): boolean {
    return object(value) && text(value.id) && text(value.version);
}

function identity(value: unknown): value is EvidenceIdentity {
    return object(value) && text(value.obligation) && model(value.model) && subject(value.subject)
        && scope(value.scope) && text(value.assumptionsDigest) && versioned(value.translator)
        && versioned(value.provider) && versioned(value.tool) && object(value.replay)
        && text(value.replay.recipe) && text(value.replay.digest);
}

function failure(code: ContractError, field: string): Readonly<{ok:false; code:ContractError; field:string}> {
    return {ok:false,code,field};
}

export function freezeLinkedModel(view: LinkedModel): LinkedModel {
    const linked = structuredClone(view);
    const pending: object[] = [linked];
    const seen = new WeakSet<object>();
    for (let node = pending.pop(); node; node = pending.pop()) {
        if (seen.has(node)) continue;
        seen.add(node);
        Object.freeze(node);
        for (const value of Object.values(node)) {
            if (value !== null && typeof value === "object") pending.push(value);
        }
    }
    return linked;
}

export function resolveSymbol(view: LinkedModel, reference: SymbolRef): ContractResult<LinkedSymbol> {
    if (view.model.snapshot !== reference.snapshot) return failure("stale-snapshot","snapshot");
    for (const group of [view.declarations,view.binders,view.modules]) {
        const value = group.find(entry=>entry.id===reference.symbol);
        if (value) return {ok:true,value};
    }
    return failure("unknown-symbol","symbol");
}

function sameModel(left: ModelRef, right: ModelRef): boolean {
    return left.snapshot === right.snapshot && left.languageVersion === right.languageVersion
        && left.semanticsVersion === right.semanticsVersion && left.entrypoints.length === right.entrypoints.length
        && left.entrypoints.every((entry,index)=>entry===right.entrypoints[index]);
}

function sameSubject(left: SubjectRef, right: SubjectRef): boolean {
    if (left.kind === "model" && right.kind === "model") return left.snapshot === right.snapshot;
    if (left.kind === "artifact" && right.kind === "artifact") {
        return left.revision === right.revision && left.projection === right.projection;
    }
    return left.kind === "sut" && right.kind === "sut" && left.profile === right.profile
        && left.setupVersion === right.setupVersion && left.observationVersion === right.observationVersion;
}

function scopeRefs(scope: VerificationScope): readonly SymbolRef[] {
    return scope.kind === "derived" ? [scope.domain] : [scope.parent,scope.restriction];
}

function sameScope(left: VerificationScope, right: VerificationScope): boolean {
    const refs = scopeRefs(right);
    return left.kind === right.kind && scopeRefs(left).every((ref,index)=>
        ref.snapshot===refs[index]?.snapshot && ref.symbol===refs[index]?.symbol);
}

export function validateCapability(value: unknown): ContractResult<Capability> {
    if (!object(value)) return failure("invalid-payload","capability");
    if (value.apiVersion !== apiVersion) return failure("incompatible-version","apiVersion");
    const {kind} = value;
    if (kind !== "evaluation" && kind !== "proof" && kind !== "search" && kind !== "observation"
        && kind !== "sampling" && kind !== "generation" && kind !== "mutation" && kind !== "simulation") {
        return failure("invalid-tag","kind");
    }
    const {id,families,fragment,scopes,evidence} = value;
    if (!text(id) || !arrayOf(families,text) || !text(fragment)
        || !arrayOf(scopes,(entry): entry is VerificationScope["kind"]=>entry==="derived"||entry==="restricted")
        || !arrayOf(evidence,evidenceClass)) return failure("invalid-payload","capability");
    return {ok:true,value:{apiVersion,id,kind,families,fragment,scopes,evidence}};
}

export function validateCheckRequest(value: unknown, view: LinkedModel): ContractResult<CheckRequest> {
    if (!object(value)) return failure("invalid-payload","request");
    if (value.apiVersion !== apiVersion) return failure("incompatible-version","apiVersion");
    const {model:reference,obligation:claim,inputs,route} = value;
    if (!model(reference) || !obligation(claim) || !arrayOf(inputs,observation) || !text(route)) {
        return failure("invalid-payload","request");
    }
    if (!sameModel(reference,view.model) || (claim.subject.kind==="model"&&claim.subject.snapshot!==reference.snapshot)) {
        return failure("stale-snapshot","model");
    }
    const references = [claim.origin,...claim.operands,...claim.assumptions,...scopeRefs(claim.scope),...inputs.map(input=>input.type)];
    for (const ref of references) {
        const result = resolveSymbol(view,ref);
        if (!result.ok) return result;
    }
    return {ok:true,value:{apiVersion,model:reference,obligation:claim,inputs,route}};
}

export function validateCandidate(value: unknown, request: CheckRequest, view: LinkedModel): ContractResult<PluginCandidate> {
    if (!object(value)) return failure("invalid-payload","candidate");
    if (!sameModel(request.model,view.model)) return failure("stale-snapshot","request.model");
    const {kind} = value;
    if (kind === "declined" || kind === "incomplete" || kind === "failed") {
        const {diagnostic} = value;
        if (!object(diagnostic) || !text(diagnostic.code) || !text(diagnostic.message)
            || (diagnostic.source !== undefined && !source(diagnostic.source))) return failure("invalid-payload","diagnostic");
        if (diagnostic.source && diagnostic.source.snapshot !== view.model.snapshot) return failure("stale-snapshot","diagnostic.source");
        return {ok:true,value:{kind,diagnostic:{code:diagnostic.code,message:diagnostic.message,
            ...(diagnostic.source ? {source:diagnostic.source} : {})}}};
    }
    if (!evidenceClass(kind)) return failure("invalid-tag","kind");
    if (kind === "observations") {
        if (!batch(value.batch)) return failure("invalid-payload","batch");
        if (kind !== request.obligation.requiredEvidence) return failure("incompatible-evidence","kind");
        if (!sameSubject(value.batch.subject,request.obligation.subject)) return failure("mismatched-evidence","batch.subject");
        for (const point of value.batch.values) {
            const result = resolveSymbol(view,point.type);
            if (!result.ok) return result;
        }
        return {ok:true,value:{kind,batch:value.batch}};
    }
    const {evidence} = value;
    if (!object(evidence) || !identity(evidence.identity) || !text(evidence.format) || !text(evidence.payload)) {
        return failure("invalid-payload","evidence");
    }
    if (kind !== request.obligation.requiredEvidence) return failure("incompatible-evidence","kind");
    const {identity:submitted,format,payload} = evidence;
    if (!sameModel(submitted.model,view.model)) return failure("stale-snapshot","evidence.model");
    if (submitted.obligation !== request.obligation.id || !sameSubject(submitted.subject,request.obligation.subject)
        || !sameScope(submitted.scope,request.obligation.scope)) return failure("mismatched-evidence","evidence.identity");
    return {ok:true,value:{kind,evidence:{identity:submitted,format,payload}}};
}
