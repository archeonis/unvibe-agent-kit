import { createHash } from "node:crypto";
import { link, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const hash = data => createHash("sha256").update(data).digest("hex");
const digest = value => hash(JSON.stringify(value));
const ordering = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const identifier = value => typeof value === "string" && /^[a-z][a-z0-9-]{0,80}$/u.test(value);
const omitted = value => [".git","node_modules","proof-obligations.lock",".proof-obligations.lock.write",
  "unvibe-verification.lock.json"].includes(value) || value.startsWith(".unvibe-verification-tmp-");
const pathParts = path => typeof path === "string" && /^(?:[\w.-]+\/)*[\w.-]+$/u.test(path) &&
  path.split("/").every(part=>part !== "." && part !== ".." && !omitted(part));
const within = (container,path) => {
  const local = relative(container,path);
  return local !== ".." && !local.startsWith(".."+sep) && !isAbsolute(local);
};

async function snapshot(root) {
  const files = new Map();
  let bytes = 0;
  async function visit(folder,path = "") {
    for (const name of (await readdir(folder)).sort(ordering)) {
      if (omitted(name)) continue;
      const child = join(folder,name), local = path ? path+"/"+name : name;
      if (!pathParts(local)) throw new TypeError(`Unsupported fixture path: ${local}`);
      const info = await lstat(child);
      if (info.isDirectory()) await visit(child,local);
      else if (info.isFile()) {
        bytes += info.size;
        if (files.size >= 1000 || bytes > 8_000_000) throw new RangeError("Mutation fixture exceeds snapshot limits");
        files.set(local,await readFile(child));
      } else throw new TypeError(`Mutation fixture requires ordinary files and directories: ${local}`);
    }
  }
  await visit(root);
  return {files,digest:digest([...files].map(([path,data])=>[path,hash(data)]))};
}

function prepare(raw) {
  if (raw?.version !== 1 || !Array.isArray(raw.cases) || !raw.cases.length || raw.cases.length > 200 ||
      !Number.isSafeInteger(raw.seed) || !identifier(raw.profile)) throw new TypeError("Invalid version 1 mutation experiment");
  const ids = new Set();
  return raw.cases.map(item=>{
    if (!identifier(item?.id) || ids.has(item.id) || !pathParts(item.project) || !pathParts(item.file) ||
      !identifier(item.operator) || !Number.isSafeInteger(item.budgetMs) || item.budgetMs < 1 || item.budgetMs > 120_000 ||
      typeof item.before !== "string" || !item.before || typeof item.after !== "string" || item.before === item.after ||
      !item.scope || typeof item.scope !== "object" || Array.isArray(item.scope)) {
      throw new TypeError(`Invalid or duplicate mutant: ${item?.id ?? "<unknown>"}`);
    }
    ids.add(item.id);
    return item;
  });
}

function mutation(item,file) {
  if (!file) throw new TypeError(`Mutation target is absent: ${item.file}`);
  const source = new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(file);
  const offset = source.indexOf(item.before);
  if (offset < 0 || source.indexOf(item.before,offset+1) >= 0) throw new TypeError(`Mutation anchor is not unique: ${item.id}`);
  const lines = source.slice(0,offset).split("\n");
  return {offset,line:lines.length,column:lines.at(-1).length+1,output:Buffer.from(source.slice(0,offset)+item.after+source.slice(offset+item.before.length))};
}

async function readOptional(path) {
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.size > 2_000_000) throw new TypeError("Invalid mutation checkpoint file");
    return JSON.parse(await readFile(path,"utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

// Link a complete file into the checkpoint without replacing a completed result.
async function install(folder,name,value) {
  const scratch = await mkdtemp(join(folder,".pending-"));
  const file = join(scratch,"record.json"), destination = join(folder,name);
  try {
    await writeFile(file,JSON.stringify(value)+"\n",{flag:"wx",mode:0o600});
    try { await link(file,destination); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
    return await readOptional(destination);
  } finally { await rm(scratch,{recursive:true,force:true}); }
}

async function withProject(folder,files,edit,operation) {
  const root = await mkdtemp(join(folder,".trial-"));
  try {
    for (const [path,data] of files) {
      const file = join(root,path);
      const parent = dirname(file);
      await mkdir(parent,{recursive:true});
      await writeFile(file,path === edit?.file ? edit.output : data,{flag:"wx"});
    }
    return await operation(root);
  } finally { await rm(root,{recursive:true,force:true}); }
}

export async function runMutationExperiment({fixtures,definition,state,sourceRevision,execute,stopAfter=Infinity}) {
  const items = prepare(definition);
  if (!(stopAfter === Infinity || Number.isSafeInteger(stopAfter) && stopAfter >= 0)) throw new TypeError("Invalid mutation run limit");
  if (typeof sourceRevision !== "string" || !/^[a-f0-9]{40}$/u.test(sourceRevision)) throw new TypeError("Expected the checked-out Git revision");
  const fixtureRoot = await realpath(fixtures);
  const selectedState = resolve(state);
  const journal = join(await realpath(dirname(selectedState)),basename(selectedState));
  if (within(fixtureRoot,journal) || within(journal,fixtureRoot)) throw new TypeError("Mutation state and fixture roots must be disjoint");
  await mkdir(journal,{recursive:true});
  if (await realpath(journal) !== journal) throw new TypeError("Mutation checkpoint must use an ordinary journal directory");
  const projects = new Map();
  const cases = [];
  for (const item of items) {
    if (!projects.has(item.project)) {
      const input = join(fixtureRoot,item.project);
      const canonical = await realpath(input);
      if (!within(fixtureRoot,canonical) || canonical !== input) throw new TypeError(`Project is not a confined fixture: ${item.project}`);
      projects.set(item.project,await snapshot(canonical));
    }
    const project = projects.get(item.project);
    const edit = mutation(item,project.files.get(item.file));
    const key = digest([1,definition.seed,definition.profile,project.digest,item,edit.offset]);
    cases.push({item,project,edit,identity:key});
  }
  cases.sort((a,b)=>ordering(digest([definition.seed,a.item.id]),digest([definition.seed,b.item.id])));
  const selection = cases.map(({item,project,edit,identity})=>({id:item.id,identity,
    source:project.digest,operator:item.operator,location:{file:item.file,line:edit.line,column:edit.column},
    scope:item.scope,budgetMs:item.budgetMs}));
  const identity = digest([1,sourceRevision,definition.profile,definition.seed,selection]);
  const header = await install(journal,"experiment.json",{version:1,identity,seed:definition.seed,profile:definition.profile,sourceRevision,selection});
  if (header?.identity !== identity || digest(header.selection) !== digest(selection)) {
    throw new TypeError("Checkpoint belongs to another mutation experiment");
  }
  let executed = 0;
  const results = [];
  for (const current of cases) {
    const name = `mutant-${current.item.id}.json`;
    let saved = await readOptional(join(journal,name));
    if (!saved && executed < stopAfter) {
      const started = performance.now();
      const result = await execute({
        item:current.item,identity:current.identity,seed:definition.seed,profile:definition.profile,
        withProject: (mutated,operation) => withProject(journal,current.project.files,
          mutated ? {file:current.item.file,output:current.edit.output} : undefined,operation),
      });
      const elapsedMs = Math.round(performance.now()-started);
      saved = await install(journal,name,{identity:current.identity,result,elapsedMs});
      executed++;
    }
    if (!saved) break;
    if (saved.identity !== current.identity || !Object.hasOwn(saved,"result")) {
      throw new TypeError(`Checkpoint does not match mutant: ${current.item.id}`);
    }
    results.push({id:current.item.id,...saved});
  }
  return {...header,completed:results.length,executed,results};
}
