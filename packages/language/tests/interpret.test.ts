import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import * as language from "@archeonis/unvibe-language";

const { listOf, mapOf, productOf, setOf, sumOf, unit } = language;
type Value = language.Value;

async function load(t: TestContext, body: string) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-interpret-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "main.uv"), body);
  const spec = await language.loadSpecification({ projectRoot: root, specification: "main.uv" });
  const interpreter = language.createInterpreter(spec);
  const id = (name: string) => language.declarationId(["Main", name]);
  const call = (name: string, ...args: Value[]) => interpreter.call(id(name), args);
  const typed = (name: string, ...args: Value[]) => {
    const result = interpreter.typeOf(id(name), args);
    assert.equal(result.kind, "type", JSON.stringify(result, (_, v) => typeof v === "bigint" ? v.toString() : v));
    return result.type;
  };
  const member = (name: string, value: Value, ...args: Value[]) => {
    const result = interpreter.member(typed(name, ...args), value);
    assert.equal(result.kind, "member", JSON.stringify(result, (_, v) => typeof v === "bigint" ? v.toString() : v));
    return result.member;
  };
  return { interpreter, spec, call, typed, member, id };
}
const done = (value: Value) => ({ kind: "evaluated", value });
const kind = (result: { kind: string }) => result.kind;

test("products are structural values with exact and open membership and field projection", async (t) => {
  const { call, member } = await load(t, `module Main
    type Point = exact product x: Int, y: Int end product end type
    type Tagged = open product label: String end product end type
    type Plain = product x: Int end product end type
    term Origin : Point = product x: 0, y: 0 end product end term
    term Shift(p : Point, dx : Int) : Point = product x: p.x + dx, y: p.y end product end term
    term Width(p : Point) : Int = p.x * 2 end term
  end module`);
  assert.deepEqual(await call("Origin"), done(productOf({ x: 0n, y: 0n })));
  assert.deepEqual(await call("Shift", productOf({ x: 1n, y: 5n }), 3n), done(productOf({ x: 4n, y: 5n })));
  assert.deepEqual(await call("Width", productOf({ y: 1n, x: 4n })), done(8n), "field order is not significant");
  assert.equal(member("Point", productOf({ x: 1n, y: 2n })), true);
  assert.equal(member("Point", productOf({ x: 1n, y: 2n, z: 3n })), false, "exact");
  assert.equal(member("Point", productOf({ x: 1n })), false);
  assert.equal(member("Point", productOf({ x: 1n, y: "2" })), false);
  assert.equal(member("Tagged", productOf({ label: "a", extra: 1n })), true, "open");
  assert.equal(member("Tagged", productOf({ other: "a" })), false);
  assert.equal(member("Plain", productOf({ x: 1n, y: 2n })), false, "a product type is exact by default");
  assert.equal(member("Point", 5n), false);
  assert.equal((await call("Width", productOf({ x: 1n }))).kind, "evaluation-error", "an argument outside its parameter type");
});

test("sets are unordered, duplicate-free and structurally compared", async (t) => {
  const { call, member } = await load(t, `module Main
    type Natural = Restricted(Int, n => n >= 0) end type
    type Naturals = Set(Natural) end type
    term Small : Set(Int) = set[3, 1, 2, 3] end term
    term Joined(a : Set(Int), b : Set(Int)) : Set(Int) = a union b end term
    term Common(a : Set(Int), b : Set(Int)) : Set(Int) = a intersection b end term
    term Rest(a : Set(Int), b : Set(Int)) : Set(Int) = a difference b end term
    term Size(a : Set(Int)) : Int = cardinality(a) end term
    predicate Has(a : Set(Int), n : Int) = n in a end predicate
    predicate Hasnt(a : Set(Int), n : Int) = n not in a end predicate
    predicate Same(a : Set(Int), b : Set(Int)) = a = b end predicate
    term OfSets : Set(Set(Int)) = set[set[1, 2], set[2, 1], set[]] end term
    term Pairs : Set(Int) = collect set x in set[1, 2, 3], y in set[10, 20] where x != 2 yield x + y end collect end term
  end module`);
  assert.deepEqual(await call("Small"), done(setOf([1n, 2n, 3n])));
  assert.deepEqual(await call("Joined", setOf([1n, 2n]), setOf([2n, 3n])), done(setOf([3n, 1n, 2n])));
  assert.deepEqual(await call("Common", setOf([1n, 2n]), setOf([2n, 3n])), done(setOf([2n])));
  assert.deepEqual(await call("Rest", setOf([1n, 2n]), setOf([2n, 3n])), done(setOf([1n])));
  assert.deepEqual(await call("Size", setOf([5n, 5n, 6n])), done(2n));
  assert.deepEqual(await call("Has", setOf([1n]), 1n), done(true));
  assert.deepEqual(await call("Hasnt", setOf([1n]), 2n), done(true));
  assert.deepEqual(await call("Same", setOf([1n, 2n]), setOf([2n, 1n])), done(true));
  assert.deepEqual(await call("OfSets"), done(setOf([setOf([1n, 2n]), setOf([])])), "sets of sets deduplicate structurally");
  assert.deepEqual(await call("Pairs"), done(setOf([11n, 21n, 13n, 23n])));
  assert.equal(member("Naturals", setOf([0n, 4n])), true);
  assert.equal(member("Naturals", setOf([0n, -4n])), false);
  assert.equal(member("Naturals", listOf([0n])), false, "a list is not a set");
  assert.equal(language.valuesEqual(setOf([1n, 2n]), setOf([2n, 1n, 1n])), true);
});

test("lists and maps keep order and keys, with indexing, keys and entries", async (t) => {
  const { call, member } = await load(t, `module Main
    type Words = List(String) end type
    type Ages = Map(String, Restricted(Int, n => n >= 0)) end type
    term Joined : List(Int) = [1, 2] ++ [2, 3] end term
    term Second(xs : List(Int)) : Int = xs[1] end term
    term Ages1 : Map(String, Int) = map "ann" -> 30, "bob" -> 41 end map end term
    term Age(m : Map(String, Int), who : String) : Int = m[who] end term
    term Names(m : Map(String, Int)) : Set(String) = keys(m) end term
    term Rows(m : Map(String, Int)) : Set(Int) = collect set e in entries(m) yield e.value end collect end term
    term Doubled(m : Map(String, Int)) : Map(String, Int) = collect map e in entries(m) yield e.key -> e.value * 2 end collect end term
    term Reversed : List(Int) = collect list x in [1, 2, 3] where x != 2 yield x end collect end term
    term Text : String = "ab" ++ "c" end term
  end module`);
  assert.deepEqual(await call("Joined"), done(listOf([1n, 2n, 2n, 3n])));
  assert.deepEqual(await call("Second", listOf([7n, 8n])), done(8n));
  assert.equal((await call("Second", listOf([7n]))).kind, "evaluation-error", "index out of range");
  assert.deepEqual(await call("Ages1"), done(mapOf([["bob", 41n], ["ann", 30n]])));
  assert.deepEqual(await call("Age", mapOf([["a", 1n]]), "a"), done(1n));
  assert.equal((await call("Age", mapOf([["a", 1n]]), "z")).kind, "evaluation-error", "a missing key");
  assert.deepEqual(await call("Names", mapOf([["a", 1n], ["b", 2n]])), done(setOf(["a", "b"])));
  assert.deepEqual(await call("Rows", mapOf([["a", 1n], ["b", 1n]])), done(setOf([1n])));
  assert.deepEqual(await call("Doubled", mapOf([["a", 1n]])), done(mapOf([["a", 2n]])));
  assert.deepEqual(await call("Reversed"), done(listOf([1n, 3n])));
  assert.deepEqual(await call("Text"), done("abc"));
  assert.equal(member("Words", listOf(["a", "b"])), true);
  assert.equal(member("Words", listOf(["a", 1n])), false);
  assert.equal(member("Ages", mapOf([["a", 1n]])), true);
  assert.equal(member("Ages", mapOf([["a", -1n]])), false);
  assert.equal(member("Ages", mapOf([[1n, 1n]])), false);
  assert.equal(language.valuesEqual(mapOf([["a", 1n], ["b", 2n]]), mapOf([["b", 2n], ["a", 1n]])), true);
});

test("quantifiers range over finite collections and match selects a sum case", async (t) => {
  const { call, member } = await load(t, `module Main
    type Shape = sum Circle: Int, Square: Int end sum end type
    predicate AllPositive(xs : Set(Int)) = forall x in xs where x > 0 end forall end predicate
    predicate SomeBig(xs : List(Int)) = exists x in xs where x > 10 end exists end predicate
    predicate Disjoint(a : Set(Int), b : Set(Int)) = forall x in a, y in b where x != y end forall end predicate
    term Area(s : Shape) : Int =
      match s
        case Circle(r) then r * r * 3 end case
        case Square(w) then w * w end case
      end match
    end term
    predicate Typed = forall x : Int where true end forall end predicate
    term Partial(s : Shape) : Int = match s case Circle(r) then r end case end match end term
  end module`);
  assert.deepEqual(await call("AllPositive", setOf([])), done(true), "a universal over nothing is true");
  assert.deepEqual(await call("AllPositive", setOf([1n, -1n])), done(false));
  assert.deepEqual(await call("SomeBig", listOf([])), done(false));
  assert.deepEqual(await call("SomeBig", listOf([3n, 11n])), done(true));
  assert.deepEqual(await call("Disjoint", setOf([1n, 2n]), setOf([3n])), done(true));
  assert.deepEqual(await call("Disjoint", setOf([1n, 2n]), setOf([2n])), done(false));
  assert.deepEqual(await call("Area", sumOf("Square", 4n)), done(16n));
  assert.deepEqual(await call("Area", sumOf("Circle", 2n)), done(12n));
  assert.equal(member("Shape", sumOf("Square", 1n)), true);
  assert.equal(member("Shape", sumOf("Triangle", 1n)), false);
  assert.equal(member("Shape", sumOf("Square", "x")), false);
  const typed = await call("Typed");
  assert.equal(typed.kind, "unsupported");
  assert.match(typed.reason, /finite enumeration of a type/);
  assert.equal((await call("Partial", sumOf("Square", 1n))).kind, "evaluation-error", "no case matches");
});

test("named types take arguments, restrictions guard their base and calls check their arguments", async (t) => {
  const { call, member } = await load(t, `module Main
    type Range(limit : Int) = Restricted(Int, n => n >= 0 and n < limit) end type
    type Ten = Range(10) end type
    type Even = Restricted(Ten, n => n * 1 + n * -1 = 0 and n != 3) end type
    type Guarded = Restricted(Int, n => n in set[1, 2]) end type
    term Double(n : Ten) : Int = n * 2 end term
    predicate Inside(n : Int) = n belongs to Range(5) end predicate
    predicate Outside(n : Int) = n not belongs to Ten end predicate
    predicate Positive(n : Int) = n > 0 end predicate
    predicate Check(n : Int) = Positive(n) and not Positive(0 - n) end predicate
    term Loop(n : Int) : Int = Loop(n + 1) end term
  end module`);
  assert.equal(member("Range", 4n, 5n), true);
  assert.equal(member("Range", 5n, 5n), false);
  assert.equal(member("Ten", 9n), true);
  assert.equal(member("Even", 3n), false);
  assert.equal(member("Even", 4n), true);
  assert.equal(member("Guarded", 2n), true);
  assert.equal(member("Guarded", "2"), false, "the base type guards the predicate");
  assert.deepEqual(await call("Double", 4n), done(8n));
  assert.equal((await call("Double", 10n)).kind, "evaluation-error", "outside its parameter type");
  assert.deepEqual(await call("Inside", 4n), done(true));
  assert.deepEqual(await call("Inside", 5n), done(false));
  assert.deepEqual(await call("Outside", 12n), done(true));
  assert.deepEqual(await call("Check", 3n), done(true));
  assert.equal((await call("Loop", 0n)).kind, "exhausted");
  assert.equal((await call("Double")).kind, "evaluation-error", "wrong arity");
});

test("unsupported constructs and unknown names are reported where they occur", async (t) => {
  const { interpreter, call, id } = await load(t, `module Main
    term Repeated : Int = repeat(3, 0, (i, acc) => acc + 1) end term
    term At(xs : List(Int), i : Int) : Int = xs[i] end term
    term Sum : Int = 1 end term
  end module`);
  const repeated = await call("Repeated");
  assert.equal(repeated.kind, "unsupported");
  assert.match(repeated.reason, /repeat/);
  assert.equal(repeated.span.start.line, 2);
  assert.equal((await call("At", listOf([1n]), 3n)).kind, "evaluation-error");
  assert.equal(interpreter.call(id("Nothing"), []).kind, "invalid-model");
  assert.equal(interpreter.typeOf(id("Sum")).kind, "invalid-model", "a term is not a type");
});

test("scalar programs agree with the scalar evaluator", async (t) => {
  const { spec, interpreter, id } = await load(t, `module Main
    type Percent = Restricted(Int, n => n >= 0 and n <= 100) end type
    type Pair = Restricted(Int, n => n != 7 and not (n < -3)) end type
    term Arith(a : Int, b : Int) : Int = a * b + a - b * 2 end term
    term Negate(a : Int) : Int = -a + 1 end term
    term Branch(a : Int) : Int = if a > 3 then a * 2 else a - 1 end term
    term Local(a : Int) : Int = let d = a + a in d * d end term
    predicate Logic(a : Int, b : Int) = (a > 0 and not b > 0) or (b > 0 implies a > 0) end predicate
    predicate Iff(a : Int, b : Int) = a > 0 iff b > 0 end predicate
    predicate Cmp(a : Int, b : Int) = a <= b and b != a + 1 and a >= -5 end predicate
    predicate Words(a : String, b : String) = a = b or a != "x" end predicate
    predicate Nulls(a : Null) = a = null end predicate
    term Chain(a : Int) : Int = Arith(Negate(a), Branch(a)) end term
    predicate Member(a : Int) = a belongs to Percent end predicate
    predicate NotMember(a : Int) = a not belongs to Pair end predicate
    predicate Even(a : Int) = Local(a) = Local(0 - a) end predicate
  end module`);
  const samples: Record<string, readonly (readonly (bigint | boolean | string | null)[])[]> = {
    Arith: [[0n, 0n], [3n, -4n], [-7n, 9n], [123456789012345678901234567890n, 2n]],
    Negate: [[0n], [5n], [-5n]], Branch: [[0n], [4n], [3n], [-9n]], Local: [[0n], [5n], [-3n]],
    Logic: [[1n, 1n], [1n, 0n], [0n, 1n], [0n, 0n]], Iff: [[1n, 1n], [1n, 0n], [0n, 0n]],
    Cmp: [[0n, 0n], [1n, 3n], [-6n, 2n], [2n, 3n]], Words: [["a", "a"], ["x", "y"], ["x", "x"]], Nulls: [[null]],
    Chain: [[0n], [2n], [-4n]], Member: [[0n], [100n], [101n], [-1n]], NotMember: [[7n], [-4n], [0n]], Even: [[0n], [3n]],
  };
  let compared = 0;
  for (const [name, inputs] of Object.entries(samples)) {
    const plan = language.compileExecutable(spec, id(name));
    assert.equal(plan.kind, "compiled", `${name}: ${JSON.stringify(plan, (_, v) => typeof v === "bigint" ? v.toString() : v)}`);
    for (const args of inputs) {
      assert.deepEqual(interpreter.call(id(name), args), language.evaluateExecutable(plan.executable, args), `${name}(${args.join(", ")})`);
      compared++;
    }
  }
  for (const name of ["Percent", "Pair"]) {
    const plan = language.compileExecutable(spec, id(name));
    assert.equal(plan.kind, "compiled");
    const type = interpreter.typeOf(id(name));
    assert.equal(type.kind, "type");
    for (const value of [-5n, -3n, -1n, 0n, 7n, 50n, 100n, 101n, "x", true, null]) {
      const expected = language.evaluateExecutable(plan.executable, [value as never]);
      assert.equal(expected.kind, "evaluated");
      assert.deepEqual(interpreter.member(type.type, value), { kind: "member", member: expected.value }, `${name}(${String(value)})`);
      compared++;
    }
  }
  assert.ok(compared > 50);
});

test("values convert to and from the host encoding, directed by a type", async (t) => {
  const { typed, interpreter } = await load(t, `module Main
    type Point = exact product x: Int, y: Int end product end type
    type Shape = sum Circle: Int, Square: Point end sum end type
    type Scene = exact product name: String, points: Set(Point), shapes: List(Shape), tags: Map(String, Bool), nothing: Unit end product end type
    type Counts = List(Restricted(Int, n => n >= 0)) end type
  end module`);
  const scene = typed("Scene");
  const value = productOf({ name: "s", points: setOf([productOf({ x: 1n, y: 2n })]), shapes: listOf([sumOf("Circle", 3n), sumOf("Square", productOf({ x: 0n, y: 0n }))]),
    tags: mapOf([["a", true]]), nothing: unit });
  const host = language.toHost(value) as Record<string, unknown>;
  assert.equal(host.name, "s");
  assert.ok(host.points instanceof Set && host.tags instanceof Map && Array.isArray(host.shapes) && host.nothing === undefined);
  assert.deepEqual([...(host.points as Set<unknown>)], [{ x: 1n, y: 2n }]);
  assert.deepEqual((host.shapes as unknown[])[0], { tag: "Circle", value: 3n });
  assert.ok(Object.isFrozen(host));
  assert.deepEqual(interpreter.fromHost(host, scene), { kind: "value", value });
  const bad = (hostValue: unknown, reason: RegExp, type = scene) => {
    const result = interpreter.fromHost(hostValue, type);
    assert.equal(result.kind, "evaluation-error", JSON.stringify(result, (_, v) => typeof v === "bigint" ? v.toString() : v));
    assert.match(result.reason, reason);
  };
  bad({ ...host, extra: 1 }, /unexpected field extra/);
  bad({ name: "s" }, /missing field points/);
  bad({ ...host, name: 3n }, /expected a String/);
  bad({ ...host, points: [{ x: 1n, y: 2n }] }, /expected a Set/);
  bad({ ...host, shapes: [{ tag: "Circle" }] }, /expected a sum value/);
  bad({ ...host, shapes: [{ tag: "Hexagon", value: 1n }] }, /unknown case Hexagon/);
  bad([-1n], /does not belong/, typed("Counts"));
  const counts = typed("Counts");
  assert.deepEqual(interpreter.fromHost([1, 2], counts, { int: "number" }), { kind: "value", value: listOf([1n, 2n]) });
  const fractional = interpreter.fromHost([1.5], counts, { int: "number" });
  assert.equal(fractional.kind, "evaluation-error");
  assert.match(fractional.reason, /expected a safe integer/);
  const number = interpreter.fromHost([1], counts);
  assert.equal(number.kind, "evaluation-error");
  assert.match(number.reason, /expected a bigint Int, received number 1/);
  assert.deepEqual(language.toHost(listOf([1n, 2n]), { int: "number" }), [1, 2]);
  assert.throws(() => language.toHost(listOf([2n ** 60n]), { int: "number" }), /safe integer/);
  assert.equal(kind(interpreter.member(counts, listOf([1n]))), "member");
});
