import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, matchesGlob, posix, relative, resolve, sep } from "node:path";
import { parseSync } from "oxc-parser";
import { projectGraph } from "archunit";
import { resolveStaticClaim } from "./refinement/static-claim.ts";
import type { Verifier, VerifierResult } from "./refinement/verifier-kernel.ts";

const version = (createRequire(import.meta.url)("archunit/package.json") as {version:string}).version;
const supported = /\.[cm]?[jt]sx?$/u;
const substitutions = new Map<string,readonly string[]>([[".js",[".ts",".tsx"]],[".mjs",[".mts"]],[".cjs",[".cts"]]]);

function destination(source:string, specifier:string, files:ReadonlySet<string>):string | undefined {
  const path = posix.normalize(posix.join(posix.dirname(source),specifier)), extension = extname(path);
  const candidates = extension ? [...(substitutions.get(extension) ?? []).map((suffix)=>path.slice(0,-extension.length)+suffix),path]
    : [path,...[".ts",".tsx",".js",".jsx"].map((suffix)=>path+suffix),...["index.ts","index.tsx","index.js","index.jsx"].map((suffix)=>`${path}/${suffix}`)];
  return candidates.find((candidate)=>files.has(candidate));
}
const pair = (from:string,to:string) => JSON.stringify([from,to]);

/** Use ArchUnitTS as the dependency observer for a supported .uv claim. */
export function archunit():Verifier {
  return {
    descriptor:{id:"unvibe-archunit",version:`1:${version}`,inputs:[],capabilities:[{target:"source",bases:["static"]}]},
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
          const to = destination(file,ref,files);
          if (!to) return {verdict:"inconclusive",basis:"none",reason:`Dependency missing from selected source set: ${file} → ${ref}`};
          expected.add(pair(file,to));
        }
      }
      const work = await mkdtemp(resolve(tmpdir(),"uv-archunit-"));
      try {
        for (const [file,bytes] of data) {
          const target = resolve(work,file);
          await mkdir(dirname(target),{recursive:true});
          await writeFile(target,bytes);
        }
        const config = resolve(work,"tsconfig.json");
        await writeFile(config,JSON.stringify({compilerOptions:{module:"ESNext",moduleResolution:"Bundler",allowJs:true,noLib:true,types:[]},files:[...files]}));
        const graph = await projectGraph(config).withCheckOptions({clearCache:true}).includeSelfDependencies().snapshot();
        const seen = new Set(graph.nodes.map(({label})=>label));
        const edges = graph.edges.filter(({source,target,external})=>!external && files.has(source) && files.has(target) && matchesGlob(source,claim.from));
        const observed = new Set(edges.map(({source,target})=>pair(source,target)));
        if ([...files].some((file)=>!seen.has(file)) || [...expected].some((edge)=>!observed.has(edge))) {
          return {verdict:"inconclusive",basis:"none",reason:"ArchUnitTS omitted required files or dependency edges"};
        }
        const violations = edges.filter(({source,target})=>(source !== target || expected.has(pair(source,target))) && matchesGlob(target,claim.forbidden))
          .map(({source,target})=>[source,target]);
        return {verdict:violations.length ? "refuted" : "passed",basis:"static",detail:{files:[...files].sort(),toolVersion:version,violations}};
      } finally { await rm(work,{recursive:true,force:true}); }
    },
  };
}
