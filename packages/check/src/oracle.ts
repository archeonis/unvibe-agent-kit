import { createHash } from "node:crypto";
import { resolve } from "node:path";
import {
  createInterpreter, describeType, describeValue, listOf, loadSpecification, mapOf, productOf, rules, selectDeclaration, setOf, shapeOf, sumOf,
  toHost, tokens, tokenValue, unit, valuesEqual,
  type DeclarationTarget, type HostOptions, type Interpreter, type RuleNode, type Shape, type Specification, type SyntaxNode, type TypeDescriptor, type Value,
} from "@archeonis/unvibe-language";

export type OracleSort = Shape;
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
  pool: readonly Value[];
  /** The simplest values, the extremes and the values the type's constants point at. */
  edges: readonly Value[];
}>;
export type Verdict = Readonly<{ ok: true }> | Readonly<{ ok: false; reason: string }>;
export type TermOracle = Readonly<{
  /** `Module.name` */
  name: string;
  parameters: readonly Readonly<{ name: string; type: string; sort: OracleSort }>[];
  result: Readonly<{ type: string; sort: OracleSort }>;
  /** Fixed per declaration, so that an evaluation is reproducible. `UNVIBE_PROPERTY_SEED` overrides it. */
  defaultSeed: number;
  /** Whether every argument belongs to its parameter type. */
  admits(args: readonly Value[]): boolean;
  /** Whether a result belongs to the declared result type. */
  accepts(result: Value): boolean;
  /** The specification's own value for admitted arguments, or undefined when the term's body is outside the interpreter's subset. */
  expected(args: readonly Value[]): Value | undefined;
  /** Judge an observation, given in specification values, for admitted arguments. */
  judge(args: readonly Value[], observed: Value): Verdict;
  /** Admitted argument candidates per parameter, deterministic for a seed. */
  candidates(options?: CandidateOptions): readonly Candidates[];
  /** A specification value in the JavaScript encoding that code under test receives. */
  toHost(value: Value, options?: HostOptions): unknown;
  /** A value that code produced, converted to a specification value by shape. Membership in the result type is `accepts`' question. */
  fromHost(observed: unknown, options?: HostOptions): Value;
}>;

/** Raised for what the oracle cannot judge: unsupported types, evaluation failures, empty domains. Never a violation. */
export class OracleError extends Error {
  constructor(message: string, options?: ErrorOptions) { super(message, options); this.name = "OracleError"; }
}

export const show = describeValue;

type Constants = Readonly<{ ints: readonly bigint[]; strings: readonly string[] }>;

/** The integer and string literals of the signature's types and of the declarations they name, at any depth. */
function constantsOf(spec: Specification, nodes: readonly RuleNode[]): Constants {
  const declarations = new Map(spec.files.flatMap((file) => file.declarations.map((declaration) => [declaration.id, declaration] as const)));
  const ints = new Set<bigint>();
  const strings = new Set<string>();
  const seen = new Set<string>();
  const queue = [...nodes];
  while (queue.length && seen.size < 200) {
    const node = queue.pop()!;
    const walk = (current: SyntaxNode): void => {
      if (current.kind === "token") {
        if (current.type === "INTEGER") ints.add(BigInt(current.text));
        else if (current.type === "STRING") strings.add(tokenValue(current));
        return;
      }
      current.children.forEach(walk);
    };
    walk(node);
    for (const reference of spec.references) {
      if (reference.span.file !== node.span.file || reference.span.start.offset < node.span.start.offset || reference.span.end.offset > node.span.end.offset) continue;
      const target = declarations.get(reference.targetId);
      if (target?.kind === "type" && !seen.has(target.id)) { seen.add(target.id); queue.push(target.syntax); }
    }
  }
  return { ints: [...ints], strings: [...strings] };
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

/** Draw a value of a type's structure. Restrictions are applied by the caller's membership filter. */
function generate(type: TypeDescriptor, next: () => number, constants: Constants, bounds: { min: bigint; max: bigint }): Value {
  const size = (limit: number) => Math.floor(next() * limit);
  const word = () => 2 ** 32 * next() | 0;
  switch (type.kind) {
    case "primitive": switch (type.sort) {
      case "Int": {
        const small = Array.from({ length: 33 }, (_, index) => BigInt(index - 16)).filter((value) => value >= bounds.min && value <= bounds.max);
        const pointed = constants.ints.flatMap((value) => [value - 1n, value, value + 1n]);
        const boundary = [...small, ...pointed];
        return boundary.length && next() < 0.5 ? boundary[size(boundary.length)]
          : bounds.min + ((BigInt(word() >>> 0) << 32n | BigInt(word() >>> 0)) % (bounds.max - bounds.min + 1n));
      }
      case "String": return constants.strings.length && next() < 0.4 ? constants.strings[size(constants.strings.length)]
        : next() < 0.15 ? "" : Array.from({ length: size(17) }, () => alphabet[size(alphabet.length)]).join("");
      case "Bool": return next() < 0.5;
      case "Null": return null;
      case "Unit": return unit;
    }
    case "restricted": return generate(type.base, next, constants, bounds);
    case "set": return setOf(Array.from({ length: size(4) }, () => generate(type.element, next, constants, bounds)));
    case "list": return listOf(Array.from({ length: size(4) }, () => generate(type.element, next, constants, bounds)));
    case "map": return mapOf(new Map(Array.from({ length: size(3) }, () => [generate(type.key, next, constants, bounds), generate(type.value, next, constants, bounds)] as const)
      .map(([key, value]) => [describeValue(key), [key, value] as const] as const)).values());
    case "product": return productOf(Object.fromEntries([...type.fields].map(([name, field]) => [name, generate(field, next, constants, bounds)])));
    case "sum": {
      const cases = [...type.cases];
      const [tag, payload] = cases[size(cases.length)];
      return sumOf(tag, generate(payload, next, constants, bounds));
    }
  }
}

/** The simplest values of a type's structure, built from the simplest of its parts, so that random sampling cannot miss them. */
function simplest(type: TypeDescriptor, constants: Constants, bounds: { min: bigint; max: bigint }, limit = 24): Value[] {
  const part = (inner: TypeDescriptor, count: number) => simplest(inner, constants, bounds, limit).slice(0, count);
  const cap = (values: Value[]) => values.slice(0, limit);
  switch (type.kind) {
    case "primitive": switch (type.sort) {
      case "Int": return [0n, 1n, -1n, 2n, ...constants.ints.slice(0, 3)].filter((value) => value >= bounds.min && value <= bounds.max || constants.ints.includes(value));
      case "String": return ["", "a", ...constants.strings.slice(0, 3)];
      case "Bool": return [false, true];
      case "Null": return [null];
      case "Unit": return [unit];
    }
    case "restricted": return simplest(type.base, constants, bounds, limit);
    case "set": return cap([setOf([]), ...part(type.element, 4).map((value) => setOf([value])), setOf(part(type.element, 2))]);
    case "list": return cap([listOf([]), ...part(type.element, 4).map((value) => listOf([value])), listOf(part(type.element, 2))]);
    case "map": return cap([mapOf([]), ...part(type.key, 2).flatMap((key) => part(type.value, 2).map((value) => [key, value] as const)).map((entry) => mapOf([entry]))]);
    case "product": {
      const fields = [...type.fields].map(([name, field]) => [name, part(field, 3)] as const);
      return cap(fields.reduce<Record<string, Value>[]>((rows, [name, values]) => rows.flatMap((row) => values.map((value) => ({ ...row, [name]: value }))), [{}]).map(productOf));
    }
    case "sum": return cap([...type.cases].flatMap(([tag, payload]) => part(payload, 3).map((value) => sumOf(tag, value))));
  }
}

const simplicity = (value: Value): [number, string] => typeof value === "bigint" ? [Number(value < 0n ? -value : value), value < 0n ? "1" : "0"]
  : typeof value === "string" ? [value.length, value] : (() => { const text = describeValue(value); return [text.length, text] as [number, string]; })();
const identity = (value: Value) => `${typeof value}:${describeValue(value)}`;

function admitted(type: TypeDescriptor, name: string, interpreter: Interpreter, constants: Constants, bounds: { min: bigint; max: bigint }, count: number, seed: number): Candidates {
  const next = random(seed);
  const unique = new Map<string, Value>();
  const consider = (value: Value) => {
    const verdict = interpreter.member(type, value);
    if (verdict.kind !== "member") throw new OracleError(`Cannot test membership in ${describeType(type)} for ${name}: ${verdict.reason}`);
    if (verdict.member) unique.set(identity(value), value);
  };
  simplest(type, constants, bounds).forEach(consider);
  for (let index = 0; index < count; index++) consider(generate(type, next, constants, bounds));
  if (!unique.size) throw new OracleError(`No value of ${describeType(type)} was admitted among ${count} candidates for ${name}; the type may be empty or too narrow for the sampler`);
  const pool = [...unique.values()].sort((a, b) => {
    const [x, tx] = simplicity(a);
    const [y, ty] = simplicity(b);
    return x - y || (tx < ty ? -1 : tx > ty ? 1 : 0);
  });
  const integers = pool.filter((value): value is bigint => typeof value === "bigint");
  const extremes: Value[] = integers.length ? [integers.reduce((a, b) => a < b ? a : b), integers.reduce((a, b) => a > b ? a : b)] : [];
  const longest = pool.reduce<Value[]>((found, value) => typeof value === "string" && (!found.length || value.length > (found[0] as string).length) ? [value] : found, []);
  const pointed = constants.ints.flatMap((value): Value[] => [value - 1n, value, value + 1n]).concat(constants.strings).filter((value) => unique.has(identity(value)));
  const edges = [...new Map([...pool.slice(0, 8), ...extremes, ...longest, ...pointed].map((value) => [identity(value), value])).values()];
  return { parameter: name, type: describeType(type), pool, edges };
}

/** Derive an oracle for a specification term. Everything it says comes from the specification, never from code. */
export async function createTermOracle(options: OracleOptions): Promise<TermOracle> {
  const root = resolve(options.projectRoot ?? process.cwd());
  const spec = await loadSpecification({ projectRoot: root, specification: options.specification, moduleSources: options.moduleSources });
  const { target } = selectDeclaration(spec, options.declaration, options.entry);
  const name = target.segments.join(".");
  if (target.kind !== "term") throw new OracleError(`${name} is a ${target.kind}; an oracle describes a term`);
  const interpreter = createInterpreter(spec);
  const signature = interpreter.signature(target.id);
  if (signature.kind !== "signature" || !signature.result) throw new OracleError(`${name}: ${signature.kind === "signature" ? "no result type" : signature.reason}`);
  const { parameters, result } = signature;
  const syntax: RuleNode = target.syntax;
  const constants = constantsOf(spec, [...rules(syntax, "parameters").flatMap((list) => rules(list, "parameter")), ...rules(syntax, "valueExpression")]);
  const envSeed = process.env.UNVIBE_PROPERTY_SEED === undefined ? undefined : Number(process.env.UNVIBE_PROPERTY_SEED);
  const defaultSeed = envSeed !== undefined && Number.isSafeInteger(envSeed) ? envSeed
    : Number.parseInt(createHash("sha256").update(target.id).digest("hex").slice(0, 8), 16) | 0;
  const arity = (args: readonly Value[]) => {
    if (args.length !== parameters.length) throw new OracleError(`${name} takes ${parameters.length} arguments, received ${args.length}`);
  };
  const fits = (type: TypeDescriptor, value: Value) => {
    const verdict = interpreter.member(type, value);
    if (verdict.kind !== "member") throw new OracleError(`Cannot test membership in ${describeType(type)}: ${verdict.reason}`);
    return verdict.member;
  };
  const expected = (args: readonly Value[]): Value | undefined => {
    arity(args);
    const evaluation = interpreter.call(target.id, args);
    if (evaluation.kind === "evaluated") return evaluation.value;
    if (evaluation.kind === "unsupported") return undefined;
    throw new OracleError(`The specification could not evaluate ${name}: ${evaluation.reason}`);
  };
  const host = (value: Value, hostOptions: HostOptions = {}) => {
    try { return toHost(value, hostOptions); }
    catch (error) { throw new OracleError(error instanceof Error ? error.message : String(error), { cause: error }); }
  };
  return {
    name, defaultSeed,
    parameters: parameters.map(({ name: parameterName, type }) => ({ name: parameterName, type: describeType(type), sort: shapeOf(type) })),
    result: { type: describeType(result), sort: shapeOf(result) },
    admits: (args) => { arity(args); return parameters.every(({ type }, index) => fits(type, args[index])); },
    accepts: (value) => fits(result, value),
    expected,
    judge(args, observed) {
      if (!fits(result, observed)) return { ok: false, reason: `the result ${describeValue(observed)} is not in ${describeType(result)}` };
      const value = expected(args);
      if (value !== undefined && !valuesEqual(value, observed)) {
        return { ok: false, reason: `the result ${describeValue(observed)} differs from the specification's ${describeValue(value)}` };
      }
      return { ok: true };
    },
    candidates: ({ bounds = { min: -1000n, max: 1000n }, samples = 2000, seed = defaultSeed } = {}) => {
      if (!Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || bounds.min > bounds.max) throw new TypeError("Invalid samples or bounds");
      return parameters.map(({ name: parameterName, type }) => admitted(type, parameterName, interpreter, constants, bounds, samples, seed));
    },
    toHost: host,
    fromHost(observed, hostOptions = {}) {
      const converted = interpreter.fromHost(observed, result, { ...hostOptions, check: false });
      if (converted.kind !== "value") throw new OracleError(`The implementation's result is not a ${describeType(result)}: ${converted.reason}`);
      return converted.value;
    },
  };
}
