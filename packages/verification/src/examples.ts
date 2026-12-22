import { CollectionPoint, compileDeclaration, describeValue, encodePoint, findAstDeclaration, isPoint, pointKey, pointsEqual, selectDeclaration, type Point } from "@archeonis/unvibe-language";
import { bindNodeTest, type NodeTestBindingOptions } from "./bindings/node/node-test-binding.ts";
import { decode, encode } from "./bindings/host-points.ts";
import { withSelectedExecutable, type Executable } from "./bindings/selected-executable.ts";
import { OracleError, pointOracleFromSpecification, type PointOracle } from "./specification/point-oracle.ts";
import { snapshotEvidenceData, type EvidenceValue, type Verifier, type VerifierRequest, type VerifierResult } from "./refinement/verifier-kernel.ts";
import { observerIdentity, pipelineVersion, validateObserver, type PointObserver } from "./observation.ts";

export type { PointObserver } from "./observation.ts";

export type ExampleCase = Readonly<{ name: string; args: readonly Point[]; expected?: Point }>;
/** Kept for compatibility; every observer is a `PointObserver`. */
export type ExampleObserver = PointObserver;
export type ExampleOptions = Readonly<{ numbers?: boolean; inputs?: readonly string[] }>;
/**
 * A finite case domain taken from the linked model: `domain` names a parameterless point declaration whose value is a set.
 * Each element is one case, in the order of its structural key. A claim with one parameter takes the element itself;
 * a claim with several parameters takes a list with one item per parameter. `regressions` are named cases that run first.
 * A domain larger than `maxCases` or with elements outside the claim's parameter domain never passes.
 */
export type CaseDomain = Readonly<{ domain: string; regressions?: readonly ExampleCase[]; maxCases?: number }>;
export type NamedExamples = ExampleOptions & Readonly<{ cases: readonly ExampleCase[] | CaseDomain; observe?: PointObserver }>;

const defaultMaxCases = 10_000;
// The evaluator itself stops at 100000 collection elements; a larger cap could never be reached.
const maxDomainCases = 100_000;

function domainPoints(request: VerifierRequest, domain: string): readonly Point[] {
  const { claim } = request, spec = claim.model.specification;
  try {
    const formed = compileDeclaration(spec, selectDeclaration(spec, domain, claim.entry).target.id);
    if (formed.kind !== "formed" || formed.annotationKind !== "point") throw new OracleError(`Case domain ${domain} needs an explicit point contract`);
    const result = formed.verifyAnnotation([]);
    if (result.kind !== "contract" || !result.satisfied || !(result.observation instanceof CollectionPoint) || result.observation.sort !== "Set") {
      throw new OracleError(`Case domain ${domain} must evaluate to a set that satisfies its contract`);
    }
    return [...result.observation.items].sort((left, right) => { const a = pointKey(left), b = pointKey(right); return a < b ? -1 : a > b ? 1 : 0; });
  } catch (error) {
    throw error instanceof OracleError ? error : new OracleError(`Case domain ${domain} could not be evaluated`, { cause: error });
  }
}

function argumentsFor(item: Point, arity: number): readonly Point[] | undefined {
  if (arity === 1) return [item];
  return item instanceof CollectionPoint && item.sort === "List" && item.items.length === arity ? item.items : undefined;
}

type PreparedCase = Readonly<{ name: string; args: readonly Point[]; authored: Point | undefined; point: Point; provenance: "specification-derived" | "hand-authored"; detail: { case: string; args: string[] } }>;

function namedExamples({cases,observe:observer,numbers=false,inputs=[]}:NamedExamples):Verifier {
  const names = new Set<string>();
  const domain = Array.isArray(cases) ? undefined : (cases as CaseDomain);
  const maxCases = domain?.maxCases ?? defaultMaxCases;
  if (domain && (typeof domain.domain !== "string" || !domain.domain.trim() || !Number.isSafeInteger(maxCases) || maxCases < 1 || maxCases > maxDomainCases)) {
    throw new TypeError(`A case domain needs a declaration name and a positive maxCases of at most ${maxDomainCases}`);
  }
  const selected = (domain ? domain.regressions ?? [] : cases as readonly ExampleCase[]).map(({name,args,expected})=>{
    if (typeof name !== "string" || !name.trim() || names.has(name)) throw new TypeError("Example names must be nonempty and unique");
    names.add(name);
    return Object.freeze({name,args:Object.freeze([...args]),expected});
  });
  const tracked = Object.freeze([...new Set([...inputs,...(observer?.inputs ?? [])])]);
  const observe = observer?.observe.bind(observer);
  const target = observer?.target ?? "executable";
  if (observer) validateObserver(observer);
  const settings = snapshotEvidenceData({cases:selected.map(({name,args,expected})=>({name,args:args.map((point)=>encodePoint(point)),
    ...(expected === undefined ? {} : {expected:encodePoint(expected)})})),numbers,domain:domain ? {declaration:domain.domain,maxCases} : null,
    pipeline:pipelineVersion,observer:observer ? observerIdentity(observer) : null});
  return {
    descriptor:{id:"unvibe-named-examples",version:`2:${pipelineVersion}:${process.version}`,capabilities:[{target,bases:["empirical"]}],inputs:tracked,settings},
    async verify(request):Promise<VerifierResult> {
      const {claim,subject}=request;
      if (subject?.kind !== target || (!selected.length && !domain)) return {verdict:"inconclusive",basis:"none",reason:"No named examples for the selected subject"};
      const spec=claim.model.specification;
      const hasPointContract=findAstDeclaration(spec,claim.declarationId)?.result?.kind === "point";
      const formed=compileDeclaration(spec,claim.declarationId);
      if (formed.kind !== "formed") return {verdict:"inconclusive",basis:"none",reason:"The selected declaration could not be formed"};
      const oracle=hasPointContract ? pointOracleFromSpecification(spec,{entry:claim.entry,declaration:JSON.parse(claim.declarationId) as string[]}) : undefined;
      let list:readonly (typeof selected[number])[]=selected, enumerated=0;
      if (domain) {
        if (!oracle || oracle.parameters.length < 1) return {verdict:"inconclusive",basis:"none",reason:"A case domain needs a claim with an explicit point contract and parameters"};
        let points:readonly Point[];
        try { points=domainPoints(request,domain.domain); }
        catch (error) {
          if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
          throw error;
        }
        if (!points.length) return {verdict:"inconclusive",basis:"none",reason:`Case domain ${domain.domain} is empty`};
        if (points.length > maxCases) return {verdict:"inconclusive",basis:"none",reason:`Case domain ${domain.domain} has ${points.length} elements; the limit is ${maxCases}`};
        const generated=points.map((point)=>{
          const args=argumentsFor(point,oracle.parameters.length);
          return args ? Object.freeze({name:describeValue(point),args:Object.freeze([...args]),expected:undefined}) : undefined;
        });
        if (generated.some((item)=>!item)) return {verdict:"inconclusive",basis:"none",reason:`Case domain ${domain.domain} has elements that do not match the claim's ${oracle.parameters.length} parameters`};
        const fromDomain=generated as typeof selected;
        if (fromDomain.some(({name})=>names.has(name)) || new Set(fromDomain.map(({name})=>name)).size !== fromDomain.length) return {verdict:"invalid",basis:"none",reason:"Domain case names collide with regression names or each other"};
        list=[...selected,...fromDomain]; enumerated=fromDomain.length;
      }
      // Validate every case before the first observation, so that no unadmitted or contradicted case is discovered after the subject has run.
      const prepared:PreparedCase[]=[];
      for (const {name,args,expected:authored} of list) {
        const detail={case:name,args:args.map((point)=>encodePoint(point))};
        const admission=formed.admits(args);
        if (admission.kind !== "admission" || !admission.admitted) return {verdict:"inconclusive",basis:"none",reason:"Named example inputs were not admitted",detail};
        const canonical=oracle?.expected(args);
        if (canonical !== undefined && authored !== undefined && !pointsEqual(canonical,authored)) return {
          verdict:"invalid",basis:"none",reason:"The explicit expectation disagrees with the specification",detail};
        const point=canonical === undefined ? authored : canonical;
        if (point === undefined) return {verdict:"inconclusive",basis:"none",reason:"No canonical or explicit expectation for the case",detail};
        prepared.push({name,args,authored,point,provenance:authored === undefined ? "specification-derived" : "hand-authored",detail});
      }
      async function run(implementation?:Executable):Promise<VerifierResult> {
        let derived=0, explicit=0;
        for (const {args,authored,point,provenance,detail} of prepared) {
          let actual:unknown;
          if (observe) actual=await observe(request,args);
          else if (implementation) {
            let host:unknown[];
            try { host=args.map((value)=>encode(value,numbers)); }
            catch { return {verdict:"inconclusive",basis:"none",reason:"Example inputs cannot be passed to the implementation",detail}; }
            let raw:unknown;
            try { raw=await Reflect.apply(implementation,undefined,host); }
            catch { return {verdict:"refuted",basis:"empirical",reason:"Implementation threw instead of returning the specified point",
              detail:{...detail,provenance,expected:encodePoint(point)}}; }
            try { actual=decode(raw,numbers); }
            catch { return {verdict:"inconclusive",basis:"none",reason:`Example observation could not be compared to ${describeValue(point)}`,detail}; }
          }
          if (!isPoint(actual)) return {verdict:"inconclusive",basis:"none",reason:"Observer did not produce an Unvibe point",detail};
          if (!(oracle ? oracle.judge(args,actual).ok : pointsEqual(point,actual))) return {verdict:"refuted",basis:"empirical",reason:"Named example observed a different point",
            detail:{...detail,provenance,expected:encodePoint(point),actual:encodePoint(actual)}};
          if (authored === undefined) derived++; else explicit++;
        }
        const coverage:EvidenceValue=domain ? {kind:"enumerated-domain",declaration:domain.domain,enumerated,regressions:selected.length,cases:prepared.length}
          : {kind:"named",cases:prepared.length};
        return {verdict:"passed",basis:"empirical",detail:{provenance:derived && explicit ? "mixed" : explicit ? "hand-authored" : "specification-derived",derived,explicit,coverage}};
      }
      try {
        if (observe) return await run();
        return await withSelectedExecutable(request,(implementation)=>implementation ? run(implementation) :
          {verdict:"invalid",basis:"none",reason:"Selected export is not callable"},tracked);
      } catch (error) {
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
    },
  };
}

/** Run supplied examples against the point contract in the selected model snapshot. */
export function examples(cases: readonly (readonly Point[])[], options?: ExampleOptions): Verifier;
export function examples(options: NamedExamples): Verifier;
export function examples(cases: readonly (readonly Point[])[] | NamedExamples, { numbers = false, inputs: support = [] }: ExampleOptions = {}): Verifier {
  if ("cases" in cases) return namedExamples(cases);
  const inputs = cases.map((tuple)=>Object.freeze([...tuple]));
  const tracked = Object.freeze([...support]);
  const settings = Object.freeze({cases:Object.freeze(inputs.map((tuple)=>Object.freeze(tuple.map((point)=>encodePoint(point))))),numbers});
  return {
    descriptor:{id:"unvibe-examples",version:`2:${process.version}`,capabilities:[{target:"executable",bases:["empirical"]}],inputs:tracked,settings},
    async verify(request): Promise<VerifierResult> {
      const {claim,subject} = request;
      if (subject?.kind !== "executable") return {verdict:"inconclusive",basis:"none",reason:"Requires an executable export"};
      let oracle:PointOracle;
      try { oracle = pointOracleFromSpecification(claim.model.specification,{entry:claim.entry,declaration:JSON.parse(claim.declarationId) as string[]}); }
      catch { return {verdict:"inconclusive",basis:"none",reason:"No executable point oracle for this claim"}; }
      let selected:readonly {args:readonly Point[];expected:Point;host:unknown[]}[];
      try {
        selected = inputs.filter((args)=>oracle.admits(args)).map((args)=>({args,expected:oracle.expected(args),host:args.map((point)=>encode(point,numbers))}));
      } catch { return {verdict:"inconclusive",basis:"none",reason:"Example admission or expected point unavailable"}; }
      const admitted = selected.length, skipped = inputs.length-admitted;
      if (!admitted) return {verdict:"inconclusive",basis:"none",reason:"No selected examples were admitted"};
      try { return await withSelectedExecutable(request,async (implementation):Promise<VerifierResult>=>{
        if (!implementation) return {verdict:"invalid",basis:"none",reason:"Selected export is not callable"};
        for (const {args,expected,host} of selected) {
          let raw:unknown;
          try { raw = await Reflect.apply(implementation,undefined,host); }
          catch { return {verdict:"refuted",basis:"empirical",reason:"Implementation threw instead of returning the specified point",
            detail:{provenance:"specification-derived",args:args.map((point)=>encodePoint(point)),expected:encodePoint(expected)}}; }
          try {
            const actual = decode(raw,numbers), verdict = oracle.judge(args,actual);
            if (!verdict.ok) return {verdict:"refuted",basis:"empirical",reason:verdict.reason,
              detail:{provenance:"specification-derived",args:args.map((point)=>encodePoint(point)),expected:encodePoint(expected),actual:encodePoint(actual)}};
          } catch { return {verdict:"inconclusive",basis:"none",reason:`Example observation could not be compared to ${describeValue(expected)}`}; }
        }
        if (skipped) return {verdict:"inconclusive",basis:"none",reason:"Not all selected examples were admitted",
          detail:{provenance:"specification-derived",admitted,skipped}};
        return {verdict:"passed",basis:"empirical",detail:{provenance:"specification-derived",admitted}};
      },tracked); }
      catch (error) {
        if (error instanceof OracleError) return {verdict:"inconclusive",basis:"none",reason:error.message};
        throw error;
      }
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
