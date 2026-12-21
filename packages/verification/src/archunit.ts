import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, matchesGlob, relative, resolve, sep } from "node:path";
import { parseSync } from "oxc-parser";
import { projectGraph } from "archunit";
import { resolveStaticClaim } from "./refinement/static-claim.ts";
import type { Verifier, VerifierResult } from "./refinement/verifier-kernel.ts";

const adapterRequire = createRequire(import.meta.url);
const version = (adapterRequire("archunit/package.json") as {version:string}).version;
// Use the very compiler instance ArchUnitTS uses, not the workspace's TS version
// or a second guessed extension search order.
const compiler = createRequire(adapterRequire.resolve("archunit/package.json"))("typescript") as {
  version:string; ModuleKind:{ESNext:number}; ModuleResolutionKind:{Bundler:number}; sys:unknown;
  resolveModuleName(ref:string,from:string,options:object,host:unknown):{resolvedModule?:{resolvedFileName:string}};
};
const supported = /\.[cm]?[jt]sx?$/u;
const compilerOptions = {module:"ESNext",moduleResolution:"Bundler",allowJs:true,noLib:true,types:[]};

async function destination(root:string,source:string,specifier:string):Promise<string|undefined> {
  const result = compiler.resolveModuleName(specifier,resolve(root,source),{...compilerOptions,
    module:compiler.ModuleKind.ESNext,moduleResolution:compiler.ModuleResolutionKind.Bundler},compiler.sys).resolvedModule;
  if (!result) return undefined;
  const file = relative(root,await realpath(result.resolvedFileName));
  return file && file !== ".." && !file.startsWith(`..${sep}`) && !isAbsolute(file) ? file.split(sep).join("/") : undefined;
}
const pair = (from:string,to:string) => JSON.stringify([from,to]);

/** Use ArchUnitTS as the dependency observer for a supported .uv claim. */
export function archunit():Verifier {
  return {
    descriptor:{id:"unvibe-archunit",version:`2:${version}:${compiler.version}`,inputs:["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,json}"],capabilities:[{target:"source",bases:["static"]}]},
    async verify(request):Promise<VerifierResult> {
      const claim = resolveStaticClaim(request), {projectRoot,subject} = request;
      if (claim?.kind !== "forbid-dependency" || subject?.kind !== "source") return {verdict:"inconclusive",basis:"none",reason:"Unsupported architecture claim"};
      const files = new Set(subject.files);
      if (![...files].some((file)=>matchesGlob(file,claim.from))) return {verdict:"inconclusive",basis:"none",reason:"No selected source matches the claim"};
      const data = new Map<string,Buffer>(), expected = new Set<string>();
      for (const file of files) {
        if (!supported.test(file)) return {verdict:"inconclusive",basis:"none",reason:`Unsupported source: ${file}`};
        const absolute = await realpath(resolve(projectRoot,file));
        if (relative(projectRoot,absolute).split(sep).join("/") !== file) return {verdict:"inconclusive",basis:"none",reason:`Changed source identity: ${file}`};
        const bytes = await readFile(absolute);
        data.set(file,bytes);
        const parsed = parseSync(file,bytes.toString("utf8"));
        if (parsed.errors.length || parsed.module.dynamicImports.length || parsed.program.body.some((node)=>node.type === "TSImportEqualsDeclaration")) {
          return {verdict:"inconclusive",basis:"none",reason:`Only static ECMAScript imports and re-exports are supported: ${file}`};
        }
        if (!matchesGlob(file,claim.from)) continue;
        const reexports = new Set(parsed.module.staticExports.flatMap(({entries})=>entries.flatMap(({moduleRequest})=>moduleRequest ? [moduleRequest.value] : [])));
        const requests = new Set([...parsed.module.staticImports.map(({moduleRequest})=>moduleRequest.value),...reexports]);
        // ArchUnitTS extracts imports, not re-exports. Add their equivalent
        // dependency edges only in the private analysis snapshot.
        if (reexports.size) data.set(file,Buffer.concat([bytes,Buffer.from(`\n${[...reexports].map((path)=>`import ${JSON.stringify(path)};`).join("\n")}\n`)]));
        for (const ref of requests) {
          if (!/^\.\.?\//u.test(ref)) return {verdict:"inconclusive",basis:"none",reason:`Non-relative import is outside the supported claim fragment: ${file}`};
          const to = await destination(projectRoot,file,ref);
          if (!to || !files.has(to)) return {verdict:"inconclusive",basis:"none",reason:`Dependency missing from selected source set: ${file} → ${ref}`};
          expected.add(pair(file,to));
        }
      }
      const work = await mkdtemp(resolve(tmpdir(),"uv-archunit-"));
      try {
        const prefix = "sources/";
        for (const [file,bytes] of data) {
          const target = resolve(work,prefix,file);
          await mkdir(dirname(target),{recursive:true});
          await writeFile(target,bytes);
        }
        const config = resolve(work,"tsconfig.json");
        await writeFile(config,JSON.stringify({compilerOptions,files:[...files].map((file)=>prefix+file)}));
        const graph = await projectGraph(config).withCheckOptions({clearCache:true}).includeSelfDependencies().snapshot();
        const restored = (path:string)=>path.startsWith(prefix) ? path.slice(prefix.length) : "";
        const seen = new Set(graph.nodes.map(({label})=>restored(label)));
        const edges = graph.edges.map((edge)=>({...edge,source:restored(edge.source),target:restored(edge.target)}))
          .filter(({source,target,external})=>!external && files.has(source) && files.has(target) && matchesGlob(source,claim.from));
        // ArchUnitTS adds one self-edge per file to describe isolated nodes.
        const concrete = edges.filter(({source,target,count})=>source !== target || count > 1);
        const observed = new Set(concrete.map(({source,target})=>pair(source,target)));
        if ([...files].some((file)=>!seen.has(file)) || expected.size !== observed.size || [...expected].some((edge)=>!observed.has(edge))) {
          return {verdict:"inconclusive",basis:"none",reason:"ArchUnitTS graph did not match resolved project files and dependency edges"};
        }
        const violations = concrete.filter(({target})=>matchesGlob(target,claim.forbidden))
          .map(({source,target})=>[source,target]);
        return {verdict:violations.length ? "refuted" : "passed",basis:"static",detail:{files:[...files].sort(),toolVersion:version,violations}};
      } finally { await rm(work,{recursive:true,force:true}); }
    },
  };
}
