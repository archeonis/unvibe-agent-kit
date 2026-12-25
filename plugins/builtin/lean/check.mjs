import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { types } from "node:util";
import { digest, fragment, generateStatement, imports, UnsupportedProof } from "./translate.mjs";
import { pinnedToolchain, runLean, version } from "./toolchain.mjs";

export const capability = "checked-induction";
const axioms = Object.freeze(["Classical.choice","Quot.sound","propext"]);
const theoremNames = ["checkedInvariant","checkedCorrespondence","checkedInitialWitness","checkedStepWitness"];
const allowedTactics = new Set(["omega","rfl"]);
const integer = value=>typeof value === "string" && /^(?:0|-?[1-9][0-9]{0,59})$/u.test(value);

function snapshot(value) {
  let remaining = 512;
  function read(input,depth) {
    if (--remaining < 0 || depth > 8) throw new TypeError("Proof data exceeds its structural budget");
    if (input === null || typeof input === "number" && Number.isSafeInteger(input) ||
        typeof input === "boolean" || typeof input === "string" && input.length <= 2048) return input;
    if (!input || typeof input !== "object" || types.isProxy(input)) throw new TypeError("Expected plain proof data");
    const keys = Reflect.ownKeys(input);
    function field(key) {
      const entry = Object.getOwnPropertyDescriptor(input,key);
      if (!entry || !Object.hasOwn(entry,"value") || !entry.enumerable) throw new TypeError("Expected dense proof data fields");
      return read(entry.value,depth+1);
    }
    if (Array.isArray(input)) {
      if (keys.length !== input.length+1 || input.length > 64) throw new TypeError("Expected a bounded proof data tuple");
      return Object.freeze(Array.from({length:input.length},(_,index)=>field(String(index))));
    }
    if (Object.getPrototypeOf(input) !== Object.prototype || keys.some(key=>typeof key !== "string")) {
      throw new TypeError("Expected a plain proof data record");
    }
    return Object.freeze(Object.fromEntries(keys.map(key=>[key,field(key)])));
  }
  return read(value,0);
}

function validRecipe(input) {
  return input && Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 4 &&
    allowedTactics.has(input.base) && allowedTactics.has(input.preservation) && Array.isArray(input.step) &&
    input.step.length === 2 && input.step.every(integer) && integer(input.initial);
}

function recipeDigest(recipe) {
  return digest(JSON.stringify([recipe.base,recipe.preservation,recipe.initial,recipe.step]));
}

export function statementIdentity(statement,toolchain) {
  return {version:1,scope:statement.scope,fragment,model:statement.model,semanticRevision:statement.semanticRevision,
    statement:statement.statement,claim:statement.claim,toolchain:{version,binary:toolchain.binary,runtime:toolchain.runtime},
    imports,axioms};
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
}
const equals = (first,second)=>JSON.stringify(canonical(first)) === JSON.stringify(canonical(second));

function materialize(statement,recipe) {
  const num = n=>`(${n} : Int)`;
  return statement.source.replace("%%BASE%%",recipe.base).replace("%%PRESERVATION%%",recipe.preservation)+`
theorem checkedInitialWitness : Initial ${num(recipe.initial)} := by
  unfold Initial
  omega
theorem checkedStepWitness : Next ${num(recipe.step[0])} ${num(recipe.step[1])} := by
  unfold Next
  omega
`+theoremNames.map(name=>`#print axioms ${name}\n`).join("");
}

export function auditedAxioms(output) {
  const seen = new Map();
  for (const line of output.trim().split("\n")) {
    const dependency = /^'([A-Za-z]+)' depends on axioms: \[(.*)\]$/u.exec(line);
    const independent = /^'([A-Za-z]+)' does not depend on any axioms$/u.exec(line);
    if (!dependency && !independent) return;
    const name = (dependency ?? independent)[1];
    if (!theoremNames.includes(name) || seen.has(name)) return;
    const required = dependency?.[2] ? dependency[2].split(", ") : [];
    if (!required.every(axiom=>axioms.includes(axiom))) return;
    seen.set(name,required.sort());
  }
  if (seen.size === theoremNames.length) return Object.fromEntries(seen);
}

export function inductionChecker({toolchain,artifact:provided} = {}) {
  let artifact;
  try { artifact = provided === undefined ? undefined : snapshot(provided); }
  catch { artifact = null; }
  async function resolve() {
    try { return await pinnedToolchain(toolchain); }
    catch { return undefined; }
  }
  const engine = {name:"Lean",version};
  const open = reason=>({status:"inconclusive",diagnostic:"proof-open",reason});
  const invalid = (reason,diagnostic="proof-invalid")=>({status:"invalid",diagnostic,reason});
  return {
    engine,
    async inputFingerprint() {
      const current = await resolve();
      return current ? digest(JSON.stringify([current.binary,current.runtime,version])) : null;
    },
    async check(request,_host,signal) {
      let linked;
      try { linked = await generateStatement(request); }
      catch (error) {
        if (error instanceof UnsupportedProof) return {status:"unsupported",diagnostic:"proof-open",reason:error.message};
        throw error;
      }
      const installed = await resolve();
      if (!installed) return open("The pinned proof toolchain is unavailable");
      const identity = statementIdentity(linked,installed);
      if (artifact === undefined) {
        return {...open("No saved proof recipe was supplied"),proofDraft:{identity,source:linked.source}};
      }
      if (!artifact || typeof artifact !== "object" || Object.keys(artifact).length !== 3 ||
          !artifact.identity || !validRecipe(artifact.recipe) || artifact.proof !== recipeDigest(artifact.recipe)) {
        return invalid("Invalid proof artifact or unsupported proof recipe");
      }
      if (!equals(artifact.identity,identity)) {
        return invalid("The saved proof uses a different model, statement, toolchain or policy","proof-stale");
      }
      const source = materialize(linked,artifact.recipe);
      const dir = await mkdtemp(join(tmpdir(),"unvibe-inductive-proof-"));
      try {
        const file = join(dir,"Proof.lean");
        await writeFile(file,source);
        let output;
        try {
          output = await runLean(installed,["--trust=0","-j","1","--root="+dir,file],dir,signal);
        } catch {
          return open(signal?.aborted ? "Proof checking was cancelled" : "The saved proof did not close the generated obligations");
        }
        const usedAxioms = auditedAxioms(output.stdout);
        if (!usedAxioms || output.stderr.trim()) return invalid("The checked theorem uses an unapproved or unverifiable axiom dependency");
        return {status:"verified",diagnostic:"proof-checked",checkedProof:{...identity,proof:artifact.proof,
          usedAxioms,witnesses:{initial:artifact.recipe.initial,step:artifact.recipe.step}}};
      } finally {
        await rm(dir,{recursive:true,force:true});
      }
    },
  };
}

export function attachRecipe(identity,recipe) {
  const bound = snapshot(recipe);
  if (!validRecipe(bound)) throw new TypeError("Invalid proof recipe");
  return {identity:snapshot(identity),recipe:bound,proof:recipeDigest(bound)};
}
