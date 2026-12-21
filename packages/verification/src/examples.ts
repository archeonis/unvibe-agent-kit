import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describeValue, encodePoint, type Point } from "@archeonis/unvibe-language";
import { bindNodeTest, type NodeTestBindingOptions } from "./bindings/node/node-test-binding.ts";
import { decode, encode } from "./bindings/host-points.ts";
import { pointOracleFromSpecification, type PointOracle } from "./specification/point-oracle.ts";
import type { Verifier, VerifierResult } from "./refinement/verifier-kernel.ts";

/** Run supplied examples against the point contract in the selected model snapshot. */
export function examples(cases: readonly (readonly Point[])[], { numbers = false }: Readonly<{numbers?:boolean}> = {}): Verifier {
  const inputs = cases.map((tuple)=>Object.freeze([...tuple]));
  const settings = Object.freeze({cases:Object.freeze(inputs.map((tuple)=>Object.freeze(tuple.map((point)=>encodePoint(point))))),numbers});
  return {
    descriptor:{id:"unvibe-examples",version:`1:${process.version}`,capabilities:[{target:"executable",bases:["empirical"]}],inputs:[],settings},
    async verify({claim,subject,projectRoot}): Promise<VerifierResult> {
      if (subject?.kind !== "executable") return {verdict:"inconclusive",basis:"none",reason:"Requires an executable export"};
      let oracle:PointOracle;
      try { oracle = pointOracleFromSpecification(claim.model.specification,{entry:claim.entry,declaration:JSON.parse(claim.declarationId) as string[]}); }
      catch { return {verdict:"inconclusive",basis:"none",reason:"No executable point oracle for this claim"}; }
      let implementation: ((...args:unknown[])=>unknown) | undefined, admitted = 0;
      let skipped = 0;
      for (const args of inputs) {
        let expected:Point, host:unknown[];
        try {
          if (!oracle.admits(args)) { skipped++; continue; }
          expected = oracle.expected(args);
          host = args.map((point)=>encode(point,numbers));
        } catch { return {verdict:"inconclusive",basis:"none",reason:"Example admission or expected point unavailable"}; }
        if (!implementation) {
          const module = await import(pathToFileURL(resolve(projectRoot,subject.path)).href);
          const selected:unknown = module[subject.export];
          if (typeof selected !== "function") return {verdict:"invalid",basis:"none",reason:"Selected export is not callable"};
          implementation = selected as (...args:unknown[])=>unknown;
        }
        let raw:unknown;
        try { raw = await Reflect.apply(implementation,undefined,host); }
        catch { return {verdict:"refuted",basis:"empirical",reason:"Implementation threw instead of returning the specified point",
          detail:{provenance:"specification-derived",args:args.map((point)=>encodePoint(point)),expected:encodePoint(expected)}}; }
        try {
          const actual = decode(raw,numbers), verdict = oracle.judge(args,actual);
          if (!verdict.ok) return {verdict:"refuted",basis:"empirical",reason:verdict.reason,
            detail:{provenance:"specification-derived",args:args.map((point)=>encodePoint(point)),expected:encodePoint(expected),actual:encodePoint(actual)}};
        } catch { return {verdict:"inconclusive",basis:"none",reason:`Example observation could not be compared to ${describeValue(expected)}`}; }
        admitted++;
      }
      if (!admitted || skipped) return {verdict:"inconclusive",basis:"none",reason:"Not all selected examples were admitted",
        detail:{provenance:"specification-derived",admitted,skipped}};
      return {verdict:"passed",basis:"empirical",detail:{provenance:"specification-derived",admitted}};
    },
  };
}

/** Attach existing Node tests as empirical, explicitly hand-authored evidence. */
export function nativeNodeTests(options: Omit<NodeTestBindingOptions,"id">): Verifier {
  const node = bindNodeTest({...options,id:"unvibe-native-node"});
  const run = node.run!;
  return {
    descriptor:{id:"unvibe-native-node",version:`1:${process.version}`,
      capabilities:[{target:"executable",bases:["empirical"]},{target:"source",bases:["empirical"]},{target:"pinned",bases:["empirical"]}],
      inputs:[...new Set([...node.files,...(options.subject ?? [])])],settings:{file:options.file,tests:[...(options.tests ?? [])].sort(),
        patterns:[...(options.patterns ?? [])].sort(),timeoutMs:options.timeoutMs ?? 30_000}},
    async verify({projectRoot}) {
      const outcome = await run({projectRoot});
      const verdict = outcome === "passed" ? "passed" : outcome === "violation" ? "refuted" : "inconclusive";
      return {verdict,basis:verdict === "inconclusive" ? "none" : "empirical",detail:{provenance:"hand-authored"}};
    },
  };
}
