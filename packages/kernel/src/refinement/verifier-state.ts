import { hasSamplingManifestSnapshot } from "../bindings/fast-check-runtime.ts";
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, mkdtemp, open, readFile, realpath, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { parseStrictJson } from "../core/strict-json.ts";
import { expandTrackedPaths } from "../core/tracked-paths.ts";
import { expandSubjectFiles, resolveSubjectExport, type PlannedObligation, type PlannedVerifier, type VerificationPlanInventory } from "./binding-plan.ts";
import { modelCheckText } from "./model-check.ts";
import { isVerificationOutput as output, verificationStateFile, verificationWriteMutex as mutexName, verificationTempPrefix as tempPrefix } from "./verification-output.ts";
import { describeVerifier, hasVerifierSnapshot, identifyVerifier, evidenceBases, runVerifier, snapshotEvidenceData, snapshotVerifierInputs, type EvidenceValue, type VerifierResult } from "./verifier-kernel.ts";

export { verificationStateFile } from "./verification-output.ts";
const format = "unvibe-verification-v1";
const fingerprint = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
import { FileUnavailable, isUnavailablePath } from "./file-availability.ts";

const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";
const digestPattern = /^[0-9a-f]{64}$/u;
const verdicts = new Set(["passed","refuted","inconclusive","invalid","execution-fault"]);
const bases = new Set<string>([...evidenceBases,"none"]);
const plain = (value:unknown): value is Record<string,unknown> => !!value && typeof value === "object" && !Array.isArray(value);

type StateRecord = Readonly<{fingerprint:string; result:VerifierResult}>;
export type VerificationCheckState = Readonly<{
  id:string; obligationId:string; freshness:"not-run"|"current"|"stale";
  result?:VerifierResult;
  execution?: "ran"|"reused"|"unavailable";
  executionReason?: "new"|"stale"|"execution-fault"|"uncacheable"|"current"|"inputs-unavailable";
}>;
type Prepared = Readonly<{obligation:PlannedObligation; check:PlannedVerifier; fingerprint:string; descriptor:string; ready:boolean; observations:EvidenceValue; sourceDigests?: Readonly<Record<string, string>>}>;

function checkId(id:string): boolean {
  try {
    const parts:unknown = JSON.parse(id);
    return Array.isArray(parts) && parts.length === 4 && parts.every((part)=>typeof part === "string" && !!part) && JSON.stringify(parts) === id;
  } catch { return false; }
}
function validRecord(raw:unknown): raw is StateRecord {
  if (!plain(raw) || Object.keys(raw).length !== 2 || typeof raw.fingerprint !== "string" || !digestPattern.test(raw.fingerprint) || !plain(raw.result)) return false;
  const {verdict,basis,reason} = raw.result;
  if (Object.hasOwn(raw.result,"detail")) snapshotEvidenceData(raw.result.detail);
  return Object.keys(raw.result).every((key)=>["verdict","basis","reason","detail"].includes(key)) &&
    typeof verdict === "string" && verdicts.has(verdict) && typeof basis === "string" && bases.has(basis) &&
    (basis !== "none" || (verdict !== "passed" && verdict !== "refuted")) && (reason === undefined || typeof reason === "string");
}

function hideStoredModelBackend(result: VerifierResult): VerifierResult {
  const {detail} = result;
  if (!plain(detail) || !plain(detail.engine) || typeof detail.engine.name !== "string" ||
      typeof detail.plugin !== "string" || typeof detail.capability !== "string" || !plain(detail.result)) return result;

  function report({engine,plugin:_plugin,capability:_capability,result,...rest}: Record<string,unknown>) {
    const name = plain(engine) && typeof engine.name === "string" ? engine.name : undefined;
    if (!plain(result)) return result === undefined ? rest : {...rest,result};
    const text = (value: string) => modelCheckText(value,name);
    const counterexample = result.counterexample;
    return {...rest,result:{...result,
      ...(typeof result.evidence === "string" ? {evidence:text(result.evidence)} : {}),
      ...(typeof result.reason === "string" ? {reason:result.status === "execution-fault" ? "The model check could not complete" : text(result.reason)} : {}),
      ...(plain(counterexample) && counterexample.kind === "absence" && typeof counterexample.evidence === "string"
        ? {counterexample:{...counterexample,evidence:text(counterexample.evidence)}} : {}),
    }};
  }

  const {prerequisites,...main} = detail;
  const summary = report(main);
  return {...result,
    ...(result.reason === undefined ? {} : {reason:result.verdict === "execution-fault" ? "The model check could not complete" : modelCheckText(result.reason,detail.engine.name)}),
    detail:snapshotEvidenceData({...summary,
      ...(Array.isArray(prerequisites) ? {prerequisites:prerequisites.map((step)=>plain(step) ? report(step) : step)} : {}),
    }),
  };
}
async function readState(root:string): Promise<{text:string|undefined; records:Map<string,StateRecord>}> {
  const path = resolve(root,verificationStateFile);
  let bytes:Buffer;
  try {
    if (!(await lstat(path)).isFile()) throw new TypeError("Verification state must be a regular file");
    bytes = await readFile(path);
  } catch(error) {
    if (missing(error)) return {text:undefined,records:new Map()};
    throw error;
  }
  try {
    const text = new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
    const data = parseStrictJson(text);
    if (!plain(data) || Object.keys(data).length !== 3 || data.format !== format ||
      typeof data.revision !== "string" || !/^[0-9a-f-]{36}$/u.test(data.revision) || !plain(data.records)) throw new TypeError();
    const records = new Map<string,StateRecord>();
    for (const [id,entry] of Object.entries(data.records)) {
      if (!checkId(id) || !validRecord(entry)) throw new TypeError();
      records.set(id,{...entry,result:hideStoredModelBackend(entry.result)});
    }
    return {text,records};
  } catch (error) { throw new TypeError("Invalid or unsupported verification state",{cause:error}); }
}

async function prepare(plan:VerificationPlanInventory, selected?:ReadonlySet<string>, snapshots = true): Promise<Prepared[]> {
  const root = plan.projectRoot;
  const cache = new Map<string,Promise<readonly [string,string|null,string|null]>>();
  function within(absolute:string) {
    const name = relative(root,absolute);
    if (!name || name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) throw new TypeError(`Tracked input escapes project: ${absolute}`);
    const path = name.split(sep).join("/");
    if (output(path)) {
      throw new TypeError(`Cannot track verification output: ${path}`);
    }
    return path;
  }
  function file(path:string, limit?: number, overBudget = false) {
    const key = JSON.stringify([path,limit,overBudget]);
    let pending = cache.get(key);
    if (!pending) {
      pending = (async()=>{
        const absolute = resolve(root,path);
        const name = within(absolute);
        try {
          const canonical = await realpath(absolute), destination = within(canonical);
          const info = await stat(canonical);
          if (!info.isFile()) return [name,destination,null] as const;
          if (limit !== undefined) {
            if (overBudget || info.size > limit) return [name,destination,`oversized:${info.size}`] as const;
            const handle = await open(canonical,"r");
            try {
              const bytes = Buffer.alloc(info.size + 1);
              let count = 0;
              while (count < bytes.length) {
                const {bytesRead} = await handle.read(bytes,count,bytes.length-count,count);
                if (!bytesRead) break;
                count += bytesRead;
              }
              const digest = count === info.size ? fingerprint(bytes.subarray(0,count)) : `changed-size:${count}`;
              return [name,destination,digest] as const;
            } finally { await handle.close(); }
          }
          return [name,destination,fingerprint(await readFile(canonical))] as const;
        } catch (error) {
          if (!isUnavailablePath(error)) throw error;
          return [name,null,null] as const;
        }
      })();
      cache.set(key,pending);
    }
    return pending;
  }
  return Promise.all(plan.obligations.flatMap((obligation)=>obligation.verifiers.map(async (check)=>{
    const descriptor = describeVerifier(check.verifier);
    const unmatched:string[] = [];
    const inputs = expandTrackedPaths(root,descriptor.inputs,true,output,(pattern)=>unmatched.push(pattern));
    const selectedFiles = new Set(obligation.subject?.files ?? []);
    const limit = obligation.subjectByteLimit;
    const sizes = limit === undefined ? [] : await Promise.all([...selectedFiles].map(async (path) => {
      try { return (await stat(resolve(root,path))).size; }
      catch (error) { if (isUnavailablePath(error)) return 0; throw error; }
    }));
    const overBudget = limit !== undefined && sizes.reduce((total,size)=>total+size,0) > limit;
    const materialFile = (path: string) => selectedFiles.has(path) ? file(path,limit,overBudget) : file(path);
    const files = await Promise.all([...new Set([...selectedFiles,...(obligation.bindingInputs ?? []).map(([path])=>path),...inputs])].sort().map(materialFile));
    const sourceDigests = !obligation.trackObservedSources && obligation.subjectByteLimit === undefined ? undefined : Object.freeze(Object.fromEntries(
      files.filter(([path,,digest]) => digest !== null && (selectedFiles.has(path) ||
        obligation.subject?.kind === "executable" && inputs.includes(path))).map(([path,,digest]) => [path,digest as string])));
    const sources = await Promise.all(obligation.claim.model.sources.map(async ({id,text}) => {
      const external = obligation.claim.externalSources?.[id];
      const origin = obligation.claim.sourceOrigins?.[id];
      const actual = external ? await (async () => {
        try {
          if (await realpath(external) === external) return [id,id,fingerprint(await readFile(external))] as const;
        } catch (error) {
          if (!isUnavailablePath(error)) throw error;
        }
        return [id,null,null] as const;
      })() : await file(id);
      const sameOrigin = !origin || await realpath(resolve(root,id)).catch(() => undefined) === origin;
      return { actual, expected: fingerprint(text), sameOrigin };
    }));
    const lookups = await Promise.all([...(obligation.claim.lookups ?? []),...(obligation.bindingLookups ?? []),...(obligation.subject?.lookups ?? [])].map(async ([requested,expected])=>({actual:await materialFile(requested),expected})));
    const subject = obligation.subject;
    const currentSubject = !subject ? undefined : await (subject.kind === "source"
      ? expandSubjectFiles(root,subject.path)
      : resolveSubjectExport(root,subject.requested ?? subject.path,subject.export,subject.kind !== "declaration",subject.discoverInputs)).catch((error:unknown)=>{
        if (error instanceof FileUnavailable || isUnavailablePath(error)) return undefined;
        throw error;
      });
    const binding = await file(obligation.file);
    const omittedSnapshot = (!snapshots || (selected !== undefined && !selected.has(check.id))) &&
      !hasSamplingManifestSnapshot(check.verifier) && hasVerifierSnapshot(obligation,check);
    const ready = !omittedSnapshot && !subject?.unavailable && !!binding[2] && (!obligation.bindingDigest || binding[2] === obligation.bindingDigest) &&
      currentSubject?.file === subject?.path && JSON.stringify(currentSubject?.files) === JSON.stringify(subject?.files) && (!subject?.lookups || JSON.stringify(currentSubject?.lookups) === JSON.stringify(subject.lookups)) &&
      lookups.every(({actual,expected})=>actual[1] === expected && actual[2] !== null) &&
      sources.every(({actual,expected,sameOrigin})=>actual[2] === expected && sameOrigin) && !unmatched.length && files.every(([, ,digest])=>digest !== null) &&
      (obligation.bindingInputs ?? []).every(([path,digest])=>files.some(([name,,actual])=>name === path && actual === digest));
    const identity = identifyVerifier(check.verifier);
    const observations = ready ? await snapshotVerifierInputs(obligation,check,root) : null;
    return {obligation,check,ready,observations,sourceDigests,descriptor:identity,fingerprint:fingerprint(JSON.stringify([format,check.id,obligation.kind,
      obligation.claim.model.digest,obligation.claim.entry,obligation.claim.declarationId,obligation.subject ?? null,
      check.required,check.requireBasis ?? null,identity,binding,files,sources.map(({actual})=>actual),lookups.map(({actual})=>actual),currentSubject ?? null,unmatched,...(observations === null ? [] : [observations]),...(check.scopeProofs ? [{scopeProofs:check.scopeProofs}] : [])]))};
  })));
}
function view(prepared:readonly Prepared[], records:ReadonlyMap<string,StateRecord>): VerificationCheckState[] {
  return prepared.map(({check,obligation,fingerprint,ready})=>{
    const record = records.get(check.id);
    return {id:check.id,obligationId:obligation.id,freshness:!record ? "not-run" : ready && record.fingerprint === fingerprint ? "current" : "stale",
      ...(record ? {result:record.result} : {})};
  });
}

/** Read stored results without dispatching or writing. Disable snapshots for a hook-free view. */
export async function readVerificationState(plan:VerificationPlanInventory, {snapshots=true}:Readonly<{snapshots?:boolean}> = {}): Promise<readonly VerificationCheckState[]> {
  const {records} = await readState(plan.projectRoot);
  return view(await prepare(plan,undefined,snapshots),records);
}

/** Evaluate selected checks and commit against the original state revision. */
export async function executeVerificationPlan({plan: build,checkIds,persist = true,changed = false,signal}: Readonly<{
  plan:()=>Promise<VerificationPlanInventory>; checkIds?:readonly string[]; persist?:boolean; changed?:boolean; signal?:AbortSignal;
}>): Promise<readonly VerificationCheckState[]> {
  signal?.throwIfAborted();
  const plan = await build(), root = plan.projectRoot;
  const before = await readState(root);
  const requested = checkIds === undefined ? undefined : new Set(checkIds);
  const prepared = await prepare(plan,requested);
  const candidates = prepared.filter(({check})=>!requested || requested.has(check.id));
  if (requested && candidates.length !== requested.size) throw new TypeError("Unknown verification check selection");
  const decisions = new Map<string,Pick<VerificationCheckState,"execution"|"executionReason">>();
  const selected = candidates.filter(({obligation,check,ready,fingerprint})=>{
    if (!changed) return true;
    const record = before.records.get(check.id);
    const reason = !ready ? "inputs-unavailable" : !record ? "new" :
      record.fingerprint !== fingerprint ? "stale" : obligation.sut?.reusable === false ? "uncacheable" :
      record.result.verdict === "execution-fault" ? "execution-fault" : "current";
    const execution = reason === "inputs-unavailable" ? "unavailable" : reason === "current" ? "reused" : "ran";
    decisions.set(check.id,{execution,executionReason:reason});
    return execution === "ran";
  });
  const resultRows = (rows:readonly Prepared[]) => view(rows.map(row=>
    decisions.get(row.check.id)?.execution === "unavailable" ? {...row,ready:false} : row),before.records)
    .map(row=>({...row,...decisions.get(row.id)}));
  if (!selected.length) return resultRows(prepared);
  signal?.throwIfAborted();
  if (selected.some(({ready})=>!ready)) throw new Error("Selected verification inputs are unavailable or no longer match their plan");
  for (const {obligation,check,fingerprint,descriptor,observations,sourceDigests} of selected) {
    const assertDescriptor = () => {
      let observed: string | undefined;
      try { observed = identifyVerifier(check.verifier); } catch { /* No valid descriptor remains. */ }
      if (observed !== descriptor) throw new Error("Tracked inputs changed during verification; state not updated");
    };
    assertDescriptor();
    let mismatched = false;
    function reportInputDrift(): never {
      mismatched = true;
      throw new Error("Consumed inputs did not match prepared verification inputs");
    }
    const result = await runVerifier(obligation,check,{projectRoot:root,sourceDigests,reportInputDrift,signal,confirmInputs(observed) {
      if (JSON.stringify(snapshotEvidenceData(observed)) !== JSON.stringify(observations)) reportInputDrift();
    }});
    signal?.throwIfAborted();
    if (mismatched) throw new Error("Tracked inputs changed during verification; state not updated");
    assertDescriptor();
    before.records.set(check.id,{fingerprint,result});
  }
  if (!persist) return resultRows(await confirmCurrent());
  const mutex = resolve(root,mutexName);
  try { await mkdir(mutex); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Error("Conflicting verification state writer",{cause:error});
    throw error;
  }
  let temp:string|undefined;
  try {
    if ((await readState(root)).text !== before.text) throw new Error("Verification state write conflict");
    temp = await mkdtemp(resolve(root,tempPrefix));
    const pending = resolve(temp,"state.json");
    const records = Object.fromEntries([...before.records].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0));
    await writeFile(pending,JSON.stringify({format,revision:randomUUID(),records},null,2)+"\n",{flag:"wx"});
    const current = await confirmCurrent();
    signal?.throwIfAborted();
    await rename(pending,resolve(root,verificationStateFile));
    return resultRows(current);
  } finally {
    try { if (temp) await rm(temp,{recursive:true,force:true}); }
    finally { await rmdir(mutex); }
  }

  async function confirmCurrent() {
    const current = await build().then((next)=>next.projectRoot === root ? prepare(next,requested) : undefined).catch(()=>undefined);
    const byId = new Map(current?.map((row)=>[row.check.id,row]));
    if (!current || candidates.some(({check,fingerprint,obligation})=>{
      if (decisions.get(check.id)?.execution === "unavailable") return false;
      const row = byId.get(check.id);
      return !row?.ready || row.fingerprint !== fingerprint || row.obligation.bindingDigest !== obligation.bindingDigest;
    })) {
      throw new Error("Tracked inputs changed during verification; state not updated");
    }
    return current;
  }
}
