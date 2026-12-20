import { createHash } from "node:crypto";
import { resolve } from "node:path";
import {
  compileExecutable, evaluateExecutable, loadSpecification, rules, selectDeclaration, tokens, tokenValue,
  type DeclarationTarget, type Executable, type RuleNode, type SemanticValue, type Specification, type SyntaxNode,
} from "@archeonis/unvibe-language";

export type OracleSort = "Int" | "String" | "Bool" | "Null";
export type OracleOptions = Readonly<{
  /** Where the specification resolves from; defaults to the working directory. */
  projectRoot?: string;
  specification: string | readonly string[];
  moduleSources?: ReadonlyMap<string, string>;
  /** Canonical entry when several are loaded. */
  entry?: string;
  /** The term the oracle describes, such as `["Accounts", "Deposit"]`. */
  declaration: DeclarationTarget;
}>;
export type CandidateOptions = Readonly<{
  /** Range of Int candidates, small values included. The values that the specification's own constants point at are always candidates. Default -1000..1000. */
  bounds?: Readonly<{ min: bigint; max: bigint }>;
  /** Candidates sampled per parameter before filtering by the type's constraint. Default 2000. */
  samples?: number;
  /** Defaults to `defaultSeed`. */
  seed?: number;
}>;
export type Candidates = Readonly<{
  parameter: string;
  type: string;
  /** Every admitted candidate, simplest first. */
  pool: readonly SemanticValue[];
  /** The simplest values, the extremes and the values the type's constants point at. */
  edges: readonly SemanticValue[];
}>;
export type Verdict = Readonly<{ ok: true }> | Readonly<{ ok: false; reason: string }>;
export type TermOracle = Readonly<{
  /** `Module.name` */
  name: string;
  parameters: readonly Readonly<{ name: string; type: string; sort: OracleSort }>[];
  result: Readonly<{ type: string; sort: OracleSort }>;
  /** Whether the term's body can be evaluated, so that `expected` supplies the specification's own value. */
  executable: boolean;
  /** Fixed per declaration, so that an evaluation is reproducible. `UNVIBE_PROPERTY_SEED` overrides it. */
  defaultSeed: number;
  /** Whether every argument belongs to its parameter type. */
  admits(args: readonly SemanticValue[]): boolean;
  /** Whether a result belongs to the declared result type. */
  accepts(result: SemanticValue): boolean;
  /** The specification's own value for admitted arguments, or undefined when the body is not executable. */
  expected(args: readonly SemanticValue[]): SemanticValue | undefined;
  /** Judge an observation, given in specification values, for admitted arguments. */
  judge(args: readonly SemanticValue[], observed: SemanticValue): Verdict;
  /** Admitted argument candidates per parameter, deterministic for a seed. */
  candidates(options?: CandidateOptions): readonly Candidates[];
}>;

/** Raised for what the oracle cannot judge: unsupported types, evaluation failures, empty domains. Never a violation. */
export class OracleError extends Error {
  constructor(message: string, options?: ErrorOptions) { super(message, options); this.name = "OracleError"; }
}

type TypeInfo = Readonly<{ name: string; sort: OracleSort; member?: (value: SemanticValue) => boolean; seeds: readonly SemanticValue[] }>;
const primitives = new Set<string>(["Int", "String", "Bool", "Null"]);
const leaves = (node: SyntaxNode): string[] => node.kind === "token" ? [node.text] : node.children.flatMap(leaves);

export function show(value: unknown): string {
  return typeof value === "bigint" ? String(value) : typeof value === "string" ? JSON.stringify(value) : String(value);
}

export function sortOf(value: unknown): OracleSort | undefined {
  return typeof value === "bigint" ? "Int" : typeof value === "string" ? "String" : typeof value === "boolean" ? "Bool" : value === null ? "Null" : undefined;
}

function collectSeeds(node: SyntaxNode, into: SemanticValue[]): SemanticValue[] {
  if (node.kind === "token") {
    if (node.type === "INTEGER") into.push(BigInt(node.text));
    else if (node.type === "STRING") into.push(tokenValue(node));
    return into;
  }
  for (const child of node.children) collectSeeds(child, into);
  return into;
}

function resolveType(spec: Specification, expression: RuleNode, where: string): TypeInfo {
  const words = leaves(expression);
  const text = words.join("");
  if (words.length === 1 && primitives.has(words[0])) return { name: words[0], sort: words[0] as OracleSort, seeds: [] };
  const reference = spec.references.find(({ span }) => span.file === expression.span.file &&
    span.start.offset >= expression.span.start.offset && span.end.offset <= expression.span.end.offset);
  if (!reference || !/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)?$/.test(text)) {
    throw new OracleError(`${where}: only a primitive type or a named type is supported, found ${words.join(" ")}`);
  }
  const declaration = spec.files.flatMap((file) => file.declarations).find(({ id }) => id === reference.targetId);
  if (declaration?.kind !== "type") throw new OracleError(`${where}: ${text} is not a type declaration`);
  const compiled = compileExecutable(spec, declaration.id);
  if (compiled.kind !== "compiled" || compiled.executable.kind !== "type") {
    throw new OracleError(`${where}: type ${text} is outside the executable subset (${"reason" in compiled ? compiled.reason : "not a type"})`);
  }
  const executable = compiled.executable;
  return {
    name: text, sort: executable.domain.sort, seeds: collectSeeds(declaration.syntax, []),
    member(value) {
      const result = evaluateExecutable(executable, [value]);
      if (result.kind !== "evaluated") throw new OracleError(`${where}: cannot evaluate membership in ${text}: ${result.reason}`);
      return result.value === true;
    },
  };
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const alphabet = "abcxyzABCXYZ019 _-./";

function sample(type: TypeInfo, bounds: { min: bigint; max: bigint }, count: number, seed: number): SemanticValue[] {
  const next = random(seed);
  const boundary: SemanticValue[] = type.sort === "Int"
    ? [...Array.from({ length: 33 }, (_, index) => BigInt(index - 16)).filter((value) => value >= bounds.min && value <= bounds.max), ...type.seeds.flatMap((value): SemanticValue[] => typeof value === "bigint" ? [value - 1n, value, value + 1n] : [])]
    : type.sort === "String" ? ["", ...type.seeds.filter((value) => typeof value === "string")] : [];
  const word = () => 2 ** 32 * next() | 0;
  const draw = (): SemanticValue => {
    switch (type.sort) {
      case "Int": return bounds.min + ((BigInt(word() >>> 0) << 32n | BigInt(word() >>> 0)) % (bounds.max - bounds.min + 1n));
      case "String": return Array.from({ length: Math.floor(next() * 17) }, () => alphabet[Math.floor(next() * alphabet.length)]).join("");
      case "Bool": return next() < 0.5;
      case "Null": return null;
    }
  };
  return Array.from({ length: count }, () => boundary.length && next() < 0.5 ? boundary[Math.floor(next() * boundary.length)] : draw());
}

const keyOf = (value: SemanticValue) => `${typeof value}:${String(value)}`;
const simplicity = (value: SemanticValue): [number, string] => typeof value === "bigint" ? [Number(value < 0n ? -value : value), value < 0n ? "1" : "0"]
  : typeof value === "string" ? [value.length, value] : [0, String(value)];

function admitted(type: TypeInfo, name: string, bounds: { min: bigint; max: bigint }, count: number, seed: number): Candidates {
  const unique = new Map<string, SemanticValue>();
  for (const value of sample(type, bounds, count, seed)) {
    if (!type.member || type.member(value)) unique.set(keyOf(value), value);
  }
  if (!unique.size) throw new OracleError(`No value of ${type.name} was admitted among ${count} candidates for ${name}; the type may be empty or too narrow for the sampler`);
  const pool = [...unique.values()].sort((a, b) => {
    const [x, tx] = simplicity(a);
    const [y, ty] = simplicity(b);
    return x - y || (tx < ty ? -1 : tx > ty ? 1 : 0);
  });
  const integers = pool.filter((value): value is bigint => typeof value === "bigint");
  const extremes: SemanticValue[] = integers.length ? [integers.reduce((a, b) => a < b ? a : b), integers.reduce((a, b) => a > b ? a : b)] : [];
  const longest = pool.reduce<SemanticValue[]>((found, value) => typeof value === "string" && (!found.length || value.length > (found[0] as string).length) ? [value] : found, []);
  const pointed = type.seeds.flatMap((value): SemanticValue[] => typeof value === "bigint" ? [value - 1n, value, value + 1n] : [value]).filter((value) => unique.has(keyOf(value)));
  const edges = [...new Map([...pool.slice(0, 8), ...extremes, ...longest, ...pointed].map((value) => [keyOf(value), value])).values()];
  return { parameter: name, type: type.name, pool, edges };
}

/** Derive an oracle for a specification term. Everything it says comes from the specification, never from code. */
export async function createTermOracle(options: OracleOptions): Promise<TermOracle> {
  const root = resolve(options.projectRoot ?? process.cwd());
  const spec = await loadSpecification({ projectRoot: root, specification: options.specification, moduleSources: options.moduleSources });
  const { target } = selectDeclaration(spec, options.declaration, options.entry);
  const name = target.segments.join(".");
  if (target.kind !== "term") throw new OracleError(`${name} is a ${target.kind}; an oracle describes a term`);
  const syntax: RuleNode = target.syntax;
  const parameterNodes = rules(syntax, "parameters")[0] ? rules(rules(syntax, "parameters")[0], "parameter") : [];
  const resultExpression = rules(syntax, "valueExpression")[0];
  if (!resultExpression) throw new OracleError(`${name} has no result type`);
  const result = resolveType(spec, resultExpression, `${name} result`);
  const parameters = parameterNodes.map((parameter) => {
    const [expression] = rules(parameter, "valueExpression");
    const parameterName = tokens(parameter)[0].text;
    return { name: parameterName, type: resolveType(spec, expression, `${name} parameter ${parameterName}`) };
  });
  const compiled = compileExecutable(spec, target.id);
  const body: Executable | undefined = compiled.kind === "compiled" && compiled.executable.kind === "term" ? compiled.executable : undefined;
  const envSeed = process.env.UNVIBE_PROPERTY_SEED === undefined ? undefined : Number(process.env.UNVIBE_PROPERTY_SEED);
  const defaultSeed = envSeed !== undefined && Number.isSafeInteger(envSeed) ? envSeed
    : Number.parseInt(createHash("sha256").update(target.id).digest("hex").slice(0, 8), 16) | 0;
  const arity = (args: readonly SemanticValue[]) => {
    if (args.length !== parameters.length) throw new OracleError(`${name} takes ${parameters.length} arguments, received ${args.length}`);
  };
  const fits = (type: TypeInfo, value: SemanticValue) => sortOf(value) === type.sort && (!type.member || type.member(value));
  const expected = (args: readonly SemanticValue[]): SemanticValue | undefined => {
    arity(args);
    if (!body) return undefined;
    const value = evaluateExecutable(body, args);
    if (value.kind !== "evaluated") throw new OracleError(`The specification could not evaluate ${name}: ${value.reason}`);
    return value.value;
  };
  return {
    name, executable: body !== undefined, defaultSeed,
    parameters: parameters.map(({ name: parameterName, type }) => ({ name: parameterName, type: type.name, sort: type.sort })),
    result: { type: result.name, sort: result.sort },
    admits: (args) => { arity(args); return parameters.every(({ type }, index) => fits(type, args[index])); },
    accepts: (value) => fits(result, value),
    expected,
    judge(args, observed) {
      if (sortOf(observed) !== result.sort) throw new OracleError(`The observation ${show(observed)} is not a ${result.sort}, the result sort of ${name}`);
      if (!fits(result, observed)) return { ok: false, reason: `the result ${show(observed)} is not in ${result.name}` };
      const value = expected(args);
      if (value !== undefined && value !== observed) return { ok: false, reason: `the result ${show(observed)} differs from the specification's ${show(value)}` };
      return { ok: true };
    },
    candidates: ({ bounds = { min: -1000n, max: 1000n }, samples = 2000, seed = defaultSeed } = {}) => {
      if (!Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) throw new TypeError("Invalid samples or bounds");
      return parameters.map(({ name: parameterName, type }) => admitted(type, parameterName, bounds, samples, seed));
    },
  };
}
