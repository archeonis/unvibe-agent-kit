import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import * as fc from "fast-check";
import {
  compileExecutable, evaluateExecutable, loadSpecification, rules, selectDeclaration, tokens, tokenValue,
  type Declaration, type DeclarationTarget, type Executable, type RuleNode, type SemanticValue, type Specification, type SyntaxNode,
} from "@archeonis/unvibe-language";

export type PropertyTestOptions = Readonly<{
  /** Project root; defaults to the working directory. */
  projectRoot?: string;
  specification: string | readonly string[];
  moduleSources?: ReadonlyMap<string, string>;
  /** Canonical entry when several are loaded. */
  entry?: string;
  /** The term to verify, such as `["Accounts", "Deposit"]`. */
  declaration: DeclarationTarget;
  /** The implementation of the term. It receives the arguments in specification encoding unless mapped. */
  implementation: (...args: never[]) => unknown;
  /** Map specification Int values to numbers and numbers back. Overflow and non-integers are errors. */
  numbers?: boolean;
  /** Custom mapping of each argument to the implementation's representation. */
  input?: (value: SemanticValue, index: number) => unknown;
  /** Custom mapping of the implementation's result to a specification value. */
  output?: (observed: unknown) => unknown;
  /** Number of generated cases. Default 200. */
  runs?: number;
  /** Seed. Defaults to a fixed value derived from the declaration, so that an evaluation is reproducible. */
  seed?: number;
  /** Range for Int candidates besides the boundary values read from the specification. Default -1000..1000. */
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  /** Candidates sampled per parameter before filtering by the type's constraints. Default 2000. */
  samples?: number;
}>;

type Sort = "Int" | "String" | "Bool" | "Null";
type TypeInfo = Readonly<{ name: string; sort: Sort; member?: (value: SemanticValue) => boolean; seeds: readonly SemanticValue[] }>;
const primitives = new Set<string>(["Int", "String", "Bool", "Null"]);

/** Raised for what the tool cannot judge: unsupported types, mapping errors, vacuous domains. Never a violation. */
class Unverifiable extends Error {
  constructor(message: string, options?: ErrorOptions) { super(message, options); this.name = "Unverifiable"; }
}

const leaves = (node: SyntaxNode): string[] => node.kind === "token" ? [node.text] : node.children.flatMap(leaves);

function collectSeeds(node: SyntaxNode, into: SemanticValue[]): SemanticValue[] {
  if (node.kind === "token") {
    if (node.type === "INTEGER") into.push(BigInt(node.text));
    else if (node.type === "STRING") into.push(tokenValue(node));
    return into;
  }
  for (const child of node.children) collectSeeds(child, into);
  return into;
}

function show(value: unknown): string {
  return typeof value === "bigint" ? String(value) : typeof value === "string" ? JSON.stringify(value) : String(value);
}

function resolveType(spec: Specification, expression: RuleNode, where: string): TypeInfo {
  const words = leaves(expression);
  const text = words.join("");
  if (words.length === 1 && primitives.has(words[0])) return { name: words[0], sort: words[0] as Sort, seeds: [] };
  const reference = spec.references.find(({ span }) => span.file === expression.span.file &&
    span.start.offset >= expression.span.start.offset && span.end.offset <= expression.span.end.offset);
  if (!reference || !/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)?$/.test(text)) {
    throw new Unverifiable(`${where}: only a primitive type or a named type is supported, found ${words.join(" ")}`);
  }
  const declaration = spec.files.flatMap((file) => file.declarations).find(({ id }) => id === reference.targetId);
  if (declaration?.kind !== "type") throw new Unverifiable(`${where}: ${text} is not a type declaration`);
  const compiled = compileExecutable(spec, declaration.id);
  if (compiled.kind !== "compiled" || compiled.executable.kind !== "type") {
    throw new Unverifiable(`${where}: type ${text} is outside the executable subset (${"reason" in compiled ? compiled.reason : "not a type"})`);
  }
  const executable = compiled.executable;
  return {
    name: text, sort: executable.domain.sort, seeds: collectSeeds(declaration.syntax, []),
    member(value) {
      const result = evaluateExecutable(executable, [value]);
      if (result.kind !== "evaluated") throw new Unverifiable(`${where}: cannot evaluate membership in ${text}: ${result.reason}`);
      return result.value === true;
    },
  };
}

function arbitraryFor(type: TypeInfo, bounds: { min: bigint; max: bigint }): fc.Arbitrary<SemanticValue> {
  switch (type.sort) {
    case "Int": {
      const boundary = [...Array.from({ length: 33 }, (_, index) => BigInt(index - 16)), ...type.seeds.flatMap((seed) => typeof seed === "bigint" ? [seed - 1n, seed, seed + 1n] : [])];
      return fc.oneof(fc.bigInt({ min: bounds.min, max: bounds.max }), fc.constantFrom(...new Set(boundary)));
    }
    case "String": return fc.oneof(fc.string({ maxLength: 16 }), fc.constantFrom("", ...type.seeds.filter((seed) => typeof seed === "string")));
    case "Bool": return fc.boolean();
    case "Null": return fc.constant(null);
  }
}

const simplicity = (value: SemanticValue): [number, string] => typeof value === "bigint" ? [Number(value < 0n ? -value : value), value < 0n ? "1" : "0"]
  : typeof value === "string" ? [value.length, value] : [0, String(value)];

const keyOf = (value: SemanticValue) => `${typeof value}:${String(value)}`;

/**
 * Candidates the type admits, simplest first. Edges are the simplest values, the extremes and the values the
 * type's own constants point at, so the boundaries are exercised more often than a uniform draw would.
 */
function admitted(type: TypeInfo, name: string, bounds: { min: bigint; max: bigint }, samples: number, seed: number) {
  const unique = new Map<string, SemanticValue>();
  for (const value of fc.sample(arbitraryFor(type, bounds), { numRuns: samples, seed })) {
    if (!type.member || type.member(value)) unique.set(keyOf(value), value);
  }
  if (!unique.size) throw new Unverifiable(`No value of ${type.name} was admitted among ${samples} candidates for ${name}; the type may be empty or too narrow for the sampler`);
  const pool = [...unique.values()].sort((a, b) => {
    const [x, tx] = simplicity(a);
    const [y, ty] = simplicity(b);
    return x - y || (tx < ty ? -1 : tx > ty ? 1 : 0);
  });
  const integers = pool.filter((value): value is bigint => typeof value === "bigint");
  const extremes: SemanticValue[] = integers.length ? [integers.reduce((a, b) => a < b ? a : b), integers.reduce((a, b) => a > b ? a : b)] : [];
  const longest = pool.reduce<SemanticValue[]>((found, value) => typeof value === "string" && (!found.length || value.length > (found[0] as string).length) ? [value] : found, []);
  const pointed = type.seeds.flatMap((seed): SemanticValue[] => typeof seed === "bigint" ? [seed - 1n, seed, seed + 1n] : [seed]).filter((value) => unique.has(keyOf(value)));
  const edges = [...new Map([...pool.slice(0, 8), ...extremes, ...longest, ...pointed].map((value) => [keyOf(value), value])).values()];
  return { pool, edges };
}

function mapper(options: PropertyTestOptions, resultSort: Sort) {
  if (options.numbers && (options.input || options.output)) throw new TypeError("Use either numbers or custom input and output mappings");
  const input = options.input ?? (options.numbers
    ? (value: SemanticValue) => {
      if (typeof value !== "bigint") return value;
      if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) throw new Unverifiable(`Int ${value} does not fit a safe JavaScript integer`);
      return Number(value);
    }
    : (value: SemanticValue) => value);
  const output = options.output ?? (options.numbers
    ? (observed: unknown) => {
      if (typeof observed !== "number") return observed;
      if (resultSort !== "Int" || !Number.isSafeInteger(observed)) throw new Unverifiable(`The implementation returned ${observed}, which is not a ${resultSort} specification value`);
      return BigInt(observed);
    }
    : (observed: unknown) => observed);
  return { input, output };
}

function specificationValue(observed: unknown, sort: Sort): SemanticValue {
  const matches = (sort === "Int" && typeof observed === "bigint") || (sort === "String" && typeof observed === "string") ||
    (sort === "Bool" && typeof observed === "boolean") || (sort === "Null" && observed === null);
  if (!matches) throw new Unverifiable(`The implementation returned ${show(observed)} where a ${sort} is expected; supply numbers or an output mapping`);
  return observed as SemanticValue;
}

/**
 * Verify that an implementation of a specification term conforms to it, with cases generated from the specification.
 * Arguments are drawn from the parameter types, the result must belong to the declared result type, and when the
 * term's body is executable it must also equal the specification's own value. The oracle comes from the
 * specification, never from the implementation. A violation throws an AssertionError. Everything the tool
 * cannot judge, such as unsupported types, mapping errors or a domain it could not sample, throws a plain Error.
 */
export async function propertyTest(options: PropertyTestOptions): Promise<void> {
  const runs = options.runs ?? 200;
  const samples = options.samples ?? 2000;
  const bounds = options.bounds ?? { min: -1000n, max: 1000n };
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > 100_000 || !Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) {
    throw new TypeError("Invalid runs, samples or bounds");
  }
  const root = resolve(options.projectRoot ?? process.cwd());
  const spec = await loadSpecification({ projectRoot: root, specification: options.specification, moduleSources: options.moduleSources });
  const { target } = selectDeclaration(spec, options.declaration, options.entry);
  if (target.kind !== "term") throw new Unverifiable(`${target.segments.join(".")} is a ${target.kind}; a property test verifies a term`);
  const name = target.segments.join(".");
  const syntax: RuleNode = (target as Declaration).syntax;
  const parameters = (rules(syntax, "parameters")[0] ? rules(rules(syntax, "parameters")[0], "parameter") : []);
  const resultExpression = rules(syntax, "valueExpression")[0];
  if (!resultExpression) throw new Unverifiable(`${name} has no result type`);
  const envSeed = process.env.UNVIBE_PROPERTY_SEED === undefined ? undefined : Number(process.env.UNVIBE_PROPERTY_SEED);
  const seed = options.seed ?? (envSeed !== undefined && Number.isSafeInteger(envSeed) ? envSeed
    : Number.parseInt(createHash("sha256").update(target.id).digest("hex").slice(0, 8), 16) | 0);

  const result = resolveType(spec, resultExpression, `${name} result`);
  const types = parameters.map((parameter) => {
    const [expression] = rules(parameter, "valueExpression");
    const parameterName = tokens(parameter)[0].text;
    return { parameterName, type: resolveType(spec, expression, `${name} parameter ${parameterName}`) };
  });
  const { input, output } = mapper(options, result.sort);
  const compiled = compileExecutable(spec, target.id);
  const body: Executable | undefined = compiled.kind === "compiled" && compiled.executable.kind === "term" ? compiled.executable : undefined;
  const domains = types.map(({ parameterName, type }) => admitted(type, parameterName, bounds, samples, seed));
  const pools = domains.map(({ pool }) => pool);

  type Verdict = { ok: true } | { ok: false; reason: string };
  const judge = async (args: readonly SemanticValue[]): Promise<Verdict> => {
    let raw: unknown;
    try { raw = await Reflect.apply(options.implementation, undefined, args.map((value, index) => input(value, index))); }
    catch (error) {
      if (error instanceof Unverifiable) throw error;
      return { ok: false, reason: `the implementation threw ${error instanceof Error ? error.message : String(error)}` };
    }
    const observed = specificationValue(output(raw), result.sort);
    if (result.member && !result.member(observed)) return { ok: false, reason: `the result ${show(observed)} is not in ${result.name}` };
    if (body) {
      const expected = evaluateExecutable(body, args);
      if (expected.kind !== "evaluated") throw new Unverifiable(`The specification could not evaluate ${name}: ${expected.reason}`);
      if (expected.value !== observed) return { ok: false, reason: `the result ${show(observed)} differs from the specification's ${show(expected.value)}` };
    }
    return { ok: true };
  };

  const arbitrary = domains.length ? fc.tuple(...domains.map(({ pool, edges }) => fc.oneof(
    { arbitrary: fc.constantFrom(...edges), weight: 1 }, { arbitrary: fc.constantFrom(...pool), weight: 2 }))) : fc.constant([] as SemanticValue[]);
  const details = await fc.check(fc.asyncProperty(arbitrary, async (args) => (await judge(args)).ok), { numRuns: runs, seed });
  if (details.failed) {
    const failure = details as { error?: unknown; counterexample?: readonly (readonly SemanticValue[])[] | null };
    if (failure.error instanceof Unverifiable) throw failure.error;
    // The pools are ordered simplest first, so the first candidate that still fails is the simplest one.
    // This bounded descent reaches a smaller counterexample than bisection, which a non-monotone failure set defeats.
    let counterexample: readonly SemanticValue[] = failure.counterexample?.[0] ?? [];
    let budget = 20_000;
    for (let changed = true; changed && budget > 0;) {
      changed = false;
      for (let index = 0; index < pools.length && !changed; index++) {
        for (const candidate of pools[index]) {
          if (candidate === counterexample[index] || budget-- <= 0) break;
          const trial = counterexample.map((value, position) => position === index ? candidate : value);
          if (!(await judge(trial)).ok) { counterexample = trial; changed = true; break; }
        }
      }
    }
    const verdict = await judge(counterexample);
    const call = `${name}(${counterexample.map((value, index) => `${types[index].parameterName} = ${show(value)}`).join(", ")})`;
    assert.fail(`${call} does not conform: ${verdict.ok ? "the failure did not reproduce, so the implementation is not deterministic" : verdict.reason} ` +
      `(seed ${seed})`);
  }
  if (details.interrupted || details.numRuns < runs) throw new Unverifiable(`Only ${details.numRuns} of ${runs} cases ran`);
}
