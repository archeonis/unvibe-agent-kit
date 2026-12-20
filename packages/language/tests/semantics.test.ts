import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import fc from "fast-check";
import { compileDeclaration, findDeclaration, loadSpecification, listPoint, mapPoint, pointsEqual, recordPoint, setPoint, unit, variantPoint } from "@archeonis/unvibe-language";

async function compile(t: TestContext, source: string, carrier?: ReturnType<typeof setPoint>) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-semantics-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "main.uv"), `module Demo\n${source}\nend module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  return (name: string) => compileDeclaration(spec, findDeclaration(spec, name).id, undefined, carrier && { carrier });
}

test("formation distinguishes points, domains and truth before execution", async (t) => {
  const prepare = await compile(t, `type Wrong : point Int = Int end type
  type InvalidDeadBranch : point Int = if Unit then 1 else Bool + 1 end type
  type BoolCondition : point Int = if true then 1 else 0 end type
  type Distinct = Null != null end type
  type Unknown = recursive X . Restricted(List(X), xs => Unit) end type`);
  for (const name of ["Wrong", "InvalidDeadBranch", "BoolCondition"]) assert.equal(prepare(name).kind, "invalid-model");
  const equality = prepare("Distinct");
  assert.equal(equality.kind, "formed");
  assert.deepEqual(equality.truth([]), { kind: "truth", value: false });
  assert.equal(prepare("Unknown").kind, "unsupported");
});

test("point contracts check dependent admission and actual result membership independently", async (t) => {
  const prepare = await compile(t, `type Above(n:Int) = Restricted(Int, x => x > n) end type
  type Add(n:Int,x:Above(n)): point Above(x) = let increment = 1 in x + increment end type
  type Wrong(n:Int): point Above(n) = n end type
  type IsUnit : point Unit = unit end type`);
  const add = prepare("Add");
  assert.equal(add.kind, "formed");
  assert.deepEqual(add.admits([5n, 6n]), { kind: "admission", admitted: true });
  assert.deepEqual(add.admits([5n, 5n]), { kind: "admission", admitted: false });
  assert.deepEqual(add.accepts([5n, 6n], 6n), { kind: "membership", member: false });
  assert.deepEqual(add.point([5n, 6n]), { kind: "point", value: 7n });
  const wrong = prepare("Wrong");
  assert.equal(wrong.kind, "formed");
  assert.deepEqual(wrong.point([1n]), { kind: "point", value: 1n });
  assert.deepEqual(wrong.accepts([1n], 1n), { kind: "membership", member: false });
  const one = prepare("IsUnit");
  assert.equal(one.kind, "formed");
  assert.deepEqual(one.point([]), { kind: "point", value: unit });
});

test("logic observes Unit-bounded restrictions, never Boolean data", async (t) => {
  const prepare = await compile(t, `type Claim(n:Int) = Restricted(Unit, x => n > 0) end type
  type Formula(n:Int) = Claim(n) and not Never end type
  type Data = false end type`);
  const formula = prepare("Formula");
  assert.equal(formula.kind, "formed");
  assert.deepEqual(formula.truth([1n]), { kind: "truth", value: true });
  assert.deepEqual(formula.truth([0n]), { kind: "truth", value: false });
  const data = prepare("Data");
  assert.equal(data.kind, "formed");
  assert.equal(data.truth([]).kind, "invalid-model");
});


test("scalar formation and evaluation use the AST and linked identities without concrete syntax", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-ast-evaluate-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "base.uv"), `module Base
    provides Twice end provides
    type Twice(x:Int): point Int = x * 2 end type
  end module`);
  await writeFile(join(projectRoot, "main.uv"), `import "base.uv"
  module Demo requires Base.Twice end requires
    type Compute(x:Int, y:Int): point Int = let tmp = Base.Twice(x) in tmp - y - x * 3 end type
    type Test(x:Int, y:Int) = x > y and not (x = 0) implies y <= 10 end type
  end module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  const astOnly = { ...spec, files: spec.files.map((file) => ({ ...file, declarations: [],
    get syntax(): never { throw new Error("runtime must not inspect concrete syntax"); },
  })) };
  const compute = compileDeclaration(astOnly, findDeclaration(spec, "Compute").id);
  const checkTruth = compileDeclaration(astOnly, findDeclaration(spec, "Test").id);
  assert.equal(compute.kind, "formed");
  assert.equal(checkTruth.kind, "formed");
  fc.assert(fc.property(fc.bigInt({ min: -100n, max: 100n }), fc.bigInt({ min: -100n, max: 100n }), (x, y) => {
    assert.deepEqual(compute.point([x, y]), { kind: "point", value: -x - y });
    assert.deepEqual(checkTruth.truth([x, y]), { kind: "truth", value: !(x > y && x !== 0n) || y <= 10n });
  }));
});


test("finite collection expressions agree with independent set and list models", async (t) => {
  const prepare = await compile(t, `type Merge(a:Set(Int), b:Set(Int)): point Set(Int) = a union b end type
  type Shared(a:Set(Int), b:Set(Int)): point Set(Int) = a intersection b end type
  type Without(a:Set(Int), b:Set(Int)): point Set(Int) = a difference b end type
  type Joined(a:List(Int), b:List(Int)): point List(Int) = a ++ b end type
  type Size(x:Set(Int)): point Int = cardinality(x) end type
  type Subset(a:Set(Int), b:Set(Int)) = forall x in a where x in b end forall end type
  type HasPair(a:List(Int), b:Set(Int)) = exists x in a, y in b where x + y = 0 end exists end type
  type Positive = Set(Restricted(Int, x => x > 0)) end type
  type Same(a:Set(Int), b:Set(Int)) = a = b end type
  type Literal = set[1, 1, 2] end type
  type Empty = forall x in [] where x >= 0 end forall end type
  type Unsupported = recursive X . Restricted(List(X), xs => Unit) end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const merge = formed("Merge"), shared = formed("Shared"), without = formed("Without"), joined = formed("Joined"), size = formed("Size");
  const subset = formed("Subset"), hasPair = formed("HasPair"), positive = formed("Positive"), same = formed("Same");
  const checkSet = (actual: ReturnType<typeof merge.point>, expected: readonly bigint[]) => {
    assert.equal(actual.kind, "point");
    assert.ok(pointsEqual(actual.value, setPoint(expected)));
  };
  const inputs = fc.array(fc.bigInt({ min: -10n, max: 10n }), { maxLength: 15 });
  fc.assert(fc.property(inputs, inputs, (a, b) => {
    const left = setPoint(a), right = setPoint(b);
    checkSet(merge.point([left, right]), [...a, ...b]);
    checkSet(shared.point([left, right]), a.filter((x) => b.includes(x)));
    checkSet(without.point([left, right]), a.filter((x) => !b.includes(x)));
    assert.deepEqual(joined.point([listPoint(a), listPoint(b)]), { kind: "point", value: listPoint([...a, ...b]) });
    assert.deepEqual(size.point([left]), { kind: "point", value: BigInt(new Set(a).size) });
    assert.deepEqual(subset.truth([left, right]), { kind: "truth", value: a.every((x) => b.includes(x)) });
    assert.deepEqual(hasPair.truth([listPoint(a), right]), { kind: "truth", value: a.some((x) => b.includes(-x)) });
    assert.deepEqual(positive.member([], left), { kind: "membership", member: a.every((x) => x > 0n) });
    assert.deepEqual(same.truth([left, setPoint(a.toReversed())]), { kind: "truth", value: true });
  }));
  assert.deepEqual(merge.admits([listPoint([1n]), setPoint([])]), { kind: "admission", admitted: false });
  assert.deepEqual(merge.admits([setPoint(["1"]), setPoint([])]), { kind: "admission", admitted: false });
  checkSet(formed("Literal").point([]), [1n, 2n]);
  assert.deepEqual(formed("Empty").truth([]), { kind: "truth", value: true });
  assert.equal(prepare("Unsupported").kind, "unsupported");
});


test("record points are exact, product domains are open, and projections use guaranteed fields", async (t) => {
  const prepare = await compile(t, `type Counter = product n:Int, meta:product tag:String end product end product end type
  type Increment(x:Counter): point Counter = record meta:record tag:x.meta.tag end record, n:x.n + 1 end record end type
  type Exact = record n:1 end record end type
  type Labels(x:Counter): point Set(String) = keys(x) end type
  type Extra(x:Counter): point Int = x.extra end type
  type BadPoint = record n:Int end record end type
  type Dependent = product n:Int, same:n end product end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const counter = formed("Counter"), increment = formed("Increment"), exact = formed("Exact"), labels = formed("Labels");
  fc.assert(fc.property(fc.bigInt({ min: -100n, max: 100n }), fc.string(), (n, tag) => {
    const before = recordPoint({ n, meta: recordPoint({ tag }), ["__proto__"]: unit });
    assert.deepEqual(counter.member([], before), { kind: "membership", member: true });
    assert.deepEqual(counter.member([], recordPoint({ n })), { kind: "membership", member: false });
    assert.deepEqual(counter.member([], recordPoint({ n: tag, meta: recordPoint({ tag }) })), { kind: "membership", member: false });
    const result = increment.point([before]);
    assert.equal(result.kind, "point");
    assert.ok(pointsEqual(result.value, recordPoint({ n: n + 1n, meta: recordPoint({ tag }) })));
    const keys = labels.point([before]);
    assert.equal(keys.kind, "point");
    assert.ok(pointsEqual(keys.value, setPoint(["n", "meta", "__proto__"])));
    assert.deepEqual(exact.member([], recordPoint({ n: 1n, extra: tag })), { kind: "membership", member: false });
  }));
  assert.equal(prepare("Extra").kind, "invalid-model");
  assert.equal(prepare("BadPoint").kind, "invalid-model");
  assert.equal(formed("Dependent").kind, "formed");
});


test("structured comprehensions, set operations and nested membership use point identity", async (t) => {
  const prepare = await compile(t, `type Edge = product source:Int, target:Int end product end type
  type Edges(xs:List(Int)): point Set(Edge) = collect set x in xs where x >= 0 yield record source:x, target:x+1 end record end collect end type
  type Existing(a:Set(Edge), b:Set(Edge)): point Set(Edge) = a intersection b end type
  type Ordered(xs:Set(Int)): point List(Int) = collect list x in xs yield x end collect end type
  type Forward(xs:Set(Edge)) = forall e in xs where e.source < e.target end forall end type
  type Matrix = List(List(Int)) end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const edges = formed("Edges"), existing = formed("Existing"), ordered = formed("Ordered"), forward = formed("Forward"), matrix = formed("Matrix");
  fc.assert(fc.property(fc.array(fc.bigInt({ min: -20n, max: 20n })), (ns) => {
    const expected = [...new Set(ns.filter((n) => n >= 0n))];
    const actual = edges.point([listPoint(ns)]);
    assert.equal(actual.kind, "point");
    const independentlyBuilt = setPoint(expected.map((n) => recordPoint({ target: n + 1n, source: n })));
    assert.ok(pointsEqual(actual.value, independentlyBuilt));
    const shared = existing.point([actual.value, independentlyBuilt]);
    assert.equal(shared.kind, "point");
    assert.ok(pointsEqual(shared.value, actual.value));
    assert.deepEqual(forward.truth([actual.value]), { kind: "truth", value: true });
    assert.deepEqual(ordered.point([setPoint(ns)]), { kind: "point", value: listPoint([...new Set(ns)].sort((a, b) => a < b ? -1 : a > b ? 1 : 0)) });
    assert.deepEqual(matrix.member([], listPoint([listPoint(ns)])), { kind: "membership", member: true });
    assert.deepEqual(matrix.member([], listPoint([setPoint(ns)])), { kind: "membership", member: false });
  }));
});


test("maps use structural keys and expose typed entries", async (t) => {
  const prepare = await compile(t, `type Key = product id:Int end product end type
  type State = Map(Key,Int) end type
  type Has(m:State,k:Key) = k in m end type
  type Increment(m:State): point State = collect map e in entries(m) yield e.key -> e.value + 1 end collect end type
  type Keys(m:State): point Set(Key) = keys(m) end type
  type Dup = map record id:1 end record -> 1, record id:1 end record -> 2 end map end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const has = formed("Has"), increment = formed("Increment"), keys = formed("Keys");
  fc.assert(fc.property(fc.uniqueArray(fc.bigInt({ min: -50n, max: 50n })), fc.bigInt(), (ids, sought) => {
    const input = mapPoint(ids.map((id) => [recordPoint({ id }), -id]));
    assert.deepEqual(has.truth([input, recordPoint({ id: sought })]), { kind: "truth", value: ids.includes(sought) });
    const changed = increment.point([input]);
    assert.equal(changed.kind, "point");
    assert.ok(pointsEqual(changed.value, mapPoint(ids.toReversed().map((id) => [recordPoint({ id }), 1n-id]))));
    const actualKeys = keys.point([input]);
    assert.equal(actualKeys.kind, "point");
    assert.ok(pointsEqual(actualKeys.value, setPoint(ids.map((id) => recordPoint({ id })))));
  }));
  assert.equal(formed("Dup").point([]).kind, "invalid-model");
});

test("sum membership and match preserve labels and bind the selected payload", async (t) => {
  const prepare = await compile(t, `type Next = sum Keep:Unit, Replace:product count:Int end product end sum end type
  type Action(n:Int): point Next = if n < 0 then Variant("Keep",unit) else Variant("Replace",record count:n end record) end type
  type Apply(n:Int, move:Next): point Int = match move case Keep then n end case case Replace(state) then state.count end case end match end type
  type Changes(move:Next) = TagIs(move,"Replace") end type
  type Missing(move:Next) = match move case Keep then 0 end case end match end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const action = formed("Action"), apply = formed("Apply"), changes = formed("Changes");
  fc.assert(fc.property(fc.bigInt({ min: -100n, max: 100n }), fc.bigInt(), (n, current) => {
    const result = action.point([n]);
    assert.equal(result.kind, "point");
    const expected = n < 0n ? variantPoint("Keep", unit) : variantPoint("Replace", recordPoint({ count: n }));
    assert.ok(pointsEqual(result.value, expected));
    assert.deepEqual(action.accepts([n], result.value), { kind: "membership", member: true });
    assert.deepEqual(action.accepts([n], variantPoint("Replace", recordPoint({ count: "wrong" }))), { kind: "membership", member: false });
    assert.deepEqual(apply.point([current, result.value]), { kind: "point", value: n < 0n ? current : n });
    assert.deepEqual(changes.truth([result.value]), { kind: "truth", value: n >= 0n });
  }));
  assert.equal(formed("Missing").point([variantPoint("Replace", recordPoint({ count: 1n }))]).kind, "undefined");
});


test("explicit quotations preserve singleton identity and cumulative universe membership", async (t) => {
  const prepare = await compile(t, `type Code(n:Int): point U₀ = Quote(n) end type
  type Decode(n:Int): point Int = El(Code(n)) end type
  type Higher = Quote(U₀) belongs to U₁ and not (Quote(U₀) belongs to U₀) end type
  type RecordRank = Quote(record x:Quote(Int) end record) belongs to U₁ end type
  type Distinct(n:Int) = Quote(n) != n and El(Quote(n)) = n end type
  type Both(n:Int) = n belongs to Intersect(Restricted(Int,x => x >= 0), Restricted(Int,x => x <= 10)) end type
  type Bad = El(Int) end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    return result;
  };
  const code = formed("Code"), decode = formed("Decode"), both = formed("Both"), distinct = formed("Distinct");
  fc.assert(fc.property(fc.bigInt({ min: -20n, max: 20n }), (n) => {
    const value = code.point([n]);
    assert.equal(value.kind, "point");
    assert.deepEqual(code.accepts([n], value.value), { kind: "membership", member: true });
    assert.deepEqual(code.accepts([n], n), { kind: "membership", member: false });
    assert.deepEqual(decode.point([n]), { kind: "point", value: n });
    assert.deepEqual(distinct.truth([n]), { kind: "truth", value: true });
    assert.deepEqual(both.truth([n]), { kind: "truth", value: n >= 0n && n <= 10n });
  }));
  for (const name of ["Higher", "RecordRank"]) assert.deepEqual(formed(name).truth([]), { kind: "truth", value: true });
  assert.equal(prepare("Bad").kind, "invalid-model");
});

test("bundled Behavior checks and projects a concretely typed machine", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-machine-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await cp(new URL("../stdlib/", import.meta.url), join(projectRoot, "stdlib"), { recursive: true });
  const types = `Quote(Int), Quote(Unit), Quote(String), Quote(Unit), Quote(Int)`;
  await writeFile(join(projectRoot, "main.uv"), `import "stdlib/behavior.uv"
  module Demo requires Behavior.Machine Behavior.ValidMachine Behavior.Project Behavior.ValidLTS end requires
    type IntCode: point U₀ = Quote(Int) end type
    type UnitCode: point U₀ = Quote(Unit) end type
    type StringCode: point U₀ = Quote(String) end type
    type Machine = Behavior.Machine(${types}) end type
    type Valid = Behavior.ValidMachine(${types}) end type
    type Lts(m:Valid): point Behavior.ValidLTS(Quote(Int),Quote(String),Quote(Unit),Quote(Int)) = Behavior.Project(${types},m) end type
  end module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  const formed = (name: string) => {
    const result = compileDeclaration(spec, findDeclaration(spec, name).id);
    assert.equal(result.kind, "formed", "reason" in result ? result.reason : undefined);
    return result;
  };
  const machine = formed("Machine"), valid = formed("Valid"), lts = formed("Lts");
  const code = (name: string) => {
    const result = formed(name).point([]);
    assert.equal(result.kind, "point");
    assert.ok(typeof result.value === "object" && result.value !== null && "level" in result.value);
    return result.value;
  };
  const args = [code("IntCode"), code("UnitCode"), code("StringCode"), code("UnitCode"), code("IntCode")];
  const standalone = compileDeclaration(spec, '["Behavior","Machine"]', new Map(args.map((point, index) => [index, point])));
  assert.equal(standalone.kind, "formed", "reason" in standalone ? standalone.reason : undefined);
  fc.assert(fc.property(fc.bigInt({ min: -100n, max: 100n }), fc.string(), (start, label) => {
    const finish = start + 1n;
    const input = recordPoint({ context: recordPoint({ state: start, environment: unit }), input: unit });
    const outcome = recordPoint({ first: input, second: recordPoint({ next: variantPoint("Replace", finish), output: finish }) });
    const action = recordPoint({ silent: false, contract: recordPoint({ domain: setPoint([input]), outcomes: setPoint([outcome]) }) });
    const shape = { states: setPoint([start, finish]), initial: setPoint([start]), terminal: setPoint([finish]), inputLabels: setPoint([label]), actions: mapPoint([[label, action]]) };
    const candidate = recordPoint(shape);
    assert.deepEqual(machine.member([], candidate), { kind: "membership", member: true });
    assert.deepEqual(standalone.member(args, candidate), { kind: "membership", member: true });
    assert.deepEqual(machine.member([], recordPoint({ ...shape, extra: true })), { kind: "membership", member: false });
    assert.deepEqual(valid.member([], candidate), { kind: "membership", member: true });
    assert.deepEqual(valid.member([], recordPoint({ ...shape, initial: setPoint([]) })), { kind: "membership", member: false });
    const projected = lts.point([candidate]);
    assert.equal(projected.kind, "point", "reason" in projected ? projected.reason : undefined);
    assert.deepEqual(lts.accepts([candidate], projected.value), { kind: "membership", member: true });
    assert.ok(pointsEqual(projected.value, recordPoint({ nodes: shape.states, initial: shape.initial, terminal: shape.terminal,
      labels: shape.inputLabels, inputLabels: shape.inputLabels, edges: setPoint([recordPoint({ source: start, target: finish,
        observation: variantPoint("Visible", recordPoint({ label, input: unit, output: finish })) })]) })));
  }), { numRuns: 20 });
});


test("dependent domains, guarded membership, iteration and partial lookups", async (t) => {
  const prepare = await compile(t, `type Dep = product same:n, n:Int end product end type
  type Box = product value:El(T), T:U₀ end product end type
  type Code: point U₀ = Quote(Int) end type
  type Identity(T:U₀,x:El(T)): point El(T) = x end type
  type Diagonal = Map(Int,k => k) end type
  type Tree = recursive T . sum Leaf:Int, Branch:List(T) end sum end type
  type Bad = recursive T . Intersect(T,Int) end type
  type Get(a:List(Int),i:Int): point Int = a[i] end type
  type GetMap(m:Map(Int,Int),k:Int): point Int = m[k] end type
  type Has(a:List(Int),i:Int) = defined(a[i]) end type
  type Kleene(a:List(Int),i:Int) = a[i] = 0 and Never end type
  type Sum(a:List(Int)): point Int = fold(a,0,(x,n)=>n+x) end type
  type Triangular(n:Int): point Int = repeat(n,0,(i,s)=>i+s) end type
  type Text(s:String): point String = fromCodeUnits(codeUnits(s)) end type`);
  const formed = (name: string) => {
    const result = prepare(name);
    assert.equal(result.kind, "formed", "reason" in result ? result.reason : undefined);
    return result;
  };
  const dep=formed("Dep"), box=formed("Box"), identity=formed("Identity"), diagonal=formed("Diagonal"), tree=formed("Tree");
  const code=formed("Code").point([]);
  assert.equal(code.kind, "point");
  const get=formed("Get"), getMap=formed("GetMap"), has=formed("Has"), kleene=formed("Kleene"), sum=formed("Sum"), triangular=formed("Triangular"), text=formed("Text");
  fc.assert(fc.property(fc.array(fc.bigInt({ min: -10n, max: 10n }), { maxLength: 10 }), fc.integer({ min: -5, max: 12 }), fc.string(), (xs,i,s) => {
    const n=BigInt(i), list=listPoint(xs), present=i>=0 && i<xs.length;
    assert.deepEqual(dep.member([],recordPoint({ n, same:n })),{ kind:"membership",member:true });
    assert.deepEqual(dep.member([],recordPoint({ n, same:n+1n })),{ kind:"membership",member:false });
    assert.deepEqual(box.member([],recordPoint({ T:code.value, value:n })),{ kind:"membership",member:true });
    assert.deepEqual(box.member([],recordPoint({ T:code.value, value:s })),{ kind:"membership",member:false });
    assert.deepEqual(identity.point([code.value,n]),{ kind:"point",value:n });
    assert.deepEqual(diagonal.member([],mapPoint([[n,n]])),{ kind:"membership",member:true });
    assert.deepEqual(diagonal.member([],mapPoint([[n,n+1n]])),{ kind:"membership",member:false });
    const branches=xs.map((num)=>variantPoint("Leaf",num));
    assert.deepEqual(tree.member([],variantPoint("Branch",listPoint(branches))),{kind:"membership",member:true});
    assert.deepEqual(tree.member([],variantPoint("Branch",listPoint([...branches,variantPoint("Leaf",s)]))),{kind:"membership",member:false});
    assert.equal(get.point([list,n]).kind,present?"point":"undefined");
    assert.equal(getMap.point([mapPoint([[0n,1n]]),n]).kind,i===0?"point":"undefined");
    assert.deepEqual(has.truth([list,n]),{kind:"truth",value:present});
    assert.deepEqual(kleene.truth([list,n]),{kind:"truth",value:false});
    assert.deepEqual(sum.point([list]),{kind:"point",value:xs.reduce((a,b)=>a+b,0n)});
    if (i<0) assert.equal(triangular.point([n]).kind,"undefined");
    else assert.deepEqual(triangular.point([n]),{kind:"point",value:n*(n-1n)/2n});
    assert.deepEqual(text.point([s]),{kind:"point",value:s});
  }));
  assert.equal(prepare("Bad").kind,"invalid-model");
});

test("scoped enumeration is complete for the supplied carrier, never an implicit sample", async (t) => {
  const source = `type Positive = Restricted(Int,x=>x>0) end type
  type Gather: point Set(Int) = Members(Positive) end type
  type All(limit:Int) = forall n:Positive where n <= limit end forall end type
  type Safe = defined(Members(Int)) end type
  type Select = collect list Some(n) matches [Variant("None",unit),Variant("Some",5)] yield n end collect end type`;
  const missing = await compile(t, source);
  const safe = missing("Safe");
  assert.equal(safe.kind,"formed");
  assert.equal(safe.truth([]).kind,"incomplete");
  await fc.assert(fc.asyncProperty(fc.uniqueArray(fc.bigInt({ min:-10n,max:10n })),fc.bigInt(),async (carrier,limit)=>{
    const prepare=await compile(t,source,setPoint(carrier));
    const gather=prepare("Gather"), all=prepare("All"), select=prepare("Select");
    assert.equal(gather.kind,"formed"); assert.equal(all.kind,"formed"); assert.equal(select.kind,"formed");
    const members=gather.point([]);
    assert.equal(members.kind,"point");
    assert.ok(pointsEqual(members.value,setPoint(carrier.filter((n)=>n>0n))));
    assert.deepEqual(all.truth([limit]),{kind:"truth",value:carrier.filter((n)=>n>0n).every((n)=>n<=limit)});
    assert.deepEqual(select.point([]),{kind:"point",value:listPoint([5n])});
  }),{numRuns:20});
});


test("annotated self-calls must descend structurally rather than reuse the argument", async (t) => {
  const prepare = await compile(t, `type Chain = recursive X . sum End:Unit, Next:X end sum end type
  type Length(xs:Chain): point Int = match xs case End then 0 end case case Next(tail) then 1 + Length(tail) end case end match end type
  type Loop(xs:Chain): point Int = Loop(xs) end type
  type Normalized = Quote(Intersect(Bool, Intersect(Int,Bool))) = Quote(Intersect(Int,Bool)) end type`);
  const length = prepare("Length"), normalized = prepare("Normalized");
  assert.equal(length.kind, "formed");
  assert.equal(normalized.kind, "formed");
  assert.deepEqual(normalized.truth([]), { kind: "truth", value: true });
  assert.equal(prepare("Loop").kind, "invalid-model");
  fc.assert(fc.property(fc.nat({ max: 20 }), (count) => {
    let chain = variantPoint("End", unit);
    for (let i=0; i<count; i++) chain = variantPoint("Next", chain);
    assert.deepEqual(length.point([chain]), { kind: "point", value: BigInt(count) });
  }));
});


test("mutually recursive families share a structural measure", async (t) => {
  const prepare = await compile(t, `type Chain = recursive X . sum End:Unit, Next:X end sum end type
  type Even(xs:Chain): point Bool = match xs case End then true end case case Next(tail) then Odd(tail) end case end match end type
  type Odd(xs:Chain): point Bool = match xs case End then false end case case Next(tail) then let rest=tail in Even(rest) end case end match end type
  type WrongA(xs:Chain): point Bool = WrongB(xs) end type
  type WrongB(xs:Chain): point Bool = WrongA(xs) end type
  type ForwardA(flag:Bool,xs:Chain): point Int = ForwardB(flag,xs) end type
  type ForwardB(flag:Bool,xs:Chain): point Int = match xs case End then 0 end case case Next(tail) then 1+ForwardA(flag,tail) end case end match end type
  type Generic(xs:Chain,T:U₀) = match xs case End then Unit end case case Next(tail) then Generic(tail,T) end case end match end type
  type Switch(xs:Chain,T:U₀) = match xs case End then El(T) end case case Next(tail) then Switch(tail,Quote(String)) end case end match end type
  type Specific(xs:Chain) = Switch(xs,Quote(Int)) end type
  type Computed(xs:Chain) = match xs case End then Int end case case Next(tail) then Intersect(Int,Computed(tail)) end case end match end type
  type Inc(n:Int): point Int = n+1 end type
  type Count(xs:Chain) = match xs case End then 0 end case case Next(tail) then Inc(Count(tail)) end case end match end type
  type Swap(x:Chain,y:Chain): point Int = match x case End then 0 end case case Next(tail) then Swap(y,tail) end case end match end type
  type Code: point U₀ = Quote(Int) end type`);
  const even = prepare("Even"), odd = prepare("Odd"), forward = prepare("ForwardA");
  assert.equal(even.kind, "formed");
  assert.equal(forward.kind, "formed");
  const generic = prepare("Generic"), code = prepare("Code"), switched = prepare("Switch"), computed = prepare("Computed"), counted = prepare("Count");
  const specific = prepare("Specific");
  assert.equal(switched.kind, "formed"); assert.equal(specific.kind, "formed"); assert.equal(computed.kind, "formed"); assert.equal(counted.kind, "formed");
  assert.equal(generic.kind, "formed");
  assert.equal(code.kind, "formed");
  const quoted = code.point([]);
  assert.equal(quoted.kind, "point");
  assert.equal(prepare("Swap").kind, "invalid-model");
  assert.equal(odd.kind, "formed");
  for (const name of ["WrongA", "WrongB"]) assert.equal(prepare(name).kind, "invalid-model");
  fc.assert(fc.property(fc.nat({ max: 20 }), (count) => {
    let chain = variantPoint("End", unit);
    for (let i = 0; i < count; i++) chain = variantPoint("Next", chain);
    assert.deepEqual(even.point([chain]), { kind: "point", value: count % 2 === 0 });
    assert.deepEqual(odd.point([chain]), { kind: "point", value: count % 2 !== 0 });
    assert.deepEqual(forward.point([false, chain]), { kind: "point", value: BigInt(count) });
    assert.deepEqual(generic.truth([chain, quoted.value]), { kind: "truth", value: true });
    assert.deepEqual(computed.member([chain], 7n), { kind: "membership", member: true });
    assert.deepEqual(counted.point([chain]), { kind: "point", value: BigInt(count) });
    assert.deepEqual(switched.member([chain, quoted.value], 7n), { kind: "membership", member: count === 0 });
    assert.deepEqual(switched.member([chain, quoted.value], "value"), { kind: "membership", member: count !== 0 });
    assert.deepEqual(specific.member([chain], "value"), { kind: "membership", member: count !== 0 });
  }));
});


test("named mutually recursive descriptors descend on finite points", async (t) => {
  const prepare = await compile(t, `type Even = sum End:Unit, Next:Odd end sum end type
  type Odd = sum Next:Even end sum end type
  type RankedLeft = sum Nested:RankedRight end sum end type
  type RankedRight = sum Nested:RankedLeft, Code:U₁ end sum end type
  type Rank = not (Quote(RankedLeft) belongs to U₁) and Quote(RankedLeft) belongs to U₂ end type
  type Bad = Intersect(Int,BadOther) end type
  type BadOther = List(Bad) end type`);
  const even = prepare("Even"), odd = prepare("Odd"), rank = prepare("Rank");
  assert.equal(even.kind, "formed");
  assert.equal(odd.kind, "formed");
  assert.equal(rank.kind, "formed");
  assert.deepEqual(rank.truth([]), { kind: "truth", value: true });
  for (const name of ["Bad", "BadOther"]) assert.equal(prepare(name).kind, "invalid-model");
  fc.assert(fc.property(fc.nat({ max: 30 }), (count) => {
    let chain = variantPoint("End", unit);
    for (let i = 0; i < count; i++) chain = variantPoint("Next", chain);
    assert.deepEqual(even.member([], chain), { kind: "membership", member: count % 2 === 0 });
    assert.deepEqual(odd.member([], chain), { kind: "membership", member: count % 2 !== 0 });
  }));
});


test("descriptor equality normalizes lexical captures, field order and recursive binder names", async (t) => {
  const prepare = await compile(t, `type Above(n:Int) = Restricted(Int,x=>x>n) end type
  type Greater(bound:Int) = Restricted(Int,y=>y>bound) end type
  type Same(n:Int,m:Int) = Quote(Above(n)) = Quote(Greater(m)) end type
  type MapEquality = Map(Int,k=>k) = Map(Int,i=>i) and Map(Int,k=>k) != Map(Int,i=>i+1) end type
  type Inline = Above(5) = Restricted(Int,q=>q>5) end type
  type SetOrder = Restricted(Int,x=>x in set[1,2,1])=Restricted(Int,x=>x in set[2,1]) end type
  type ProductEquality = product n:Int, same:n end product = product same:n, n:Int end product end type
  type A = sum End:Unit, Next:B end sum end type
  type B = sum Next:A end sum end type
  type C = sum Next:D, End:Unit end sum end type
  type D = sum Next:C end sum end type
  type Single = recursive X . sum End:Unit, Next:X end sum end type
  type Left = sum End:Unit, Next:Right end sum end type
  type Right = sum Next:Left, End:Unit end sum end type
  type Expanded = sum End:Unit, Next:Single end sum end type
  type GraphEquality = Quote(A) = Quote(C) and Quote(A) != Quote(B)
    and Quote(Single)=Quote(Left) and Quote(Single)=Quote(Expanded)
    and Quote(recursive L . List(Union(L,L))) = Quote(recursive R . List(List(R))) end type
  type LocalEquality = (recursive X . sum End:Unit, Next:X end sum) = (recursive Y . sum Next:Y, End:Unit end sum) end type
  type VacuousBinder(T:U₀) = Quote(recursive Unused . List(El(T))) = Quote(List(El(T))) end type
  type IntCode: point U₀ = Quote(Int) end type
  type StringCode: point U₀ = Quote(String) end type`);
  const same = prepare("Same");
  assert.equal(same.kind, "formed");
  fc.assert(fc.property(fc.bigInt(), fc.bigInt(), (n, m) => {
    assert.deepEqual(same.truth([n, m]), { kind: "truth", value: n === m });
    assert.deepEqual(same.truth([n, n]), { kind: "truth", value: true });
  }));
  const vacuous = prepare("VacuousBinder");
  assert.equal(vacuous.kind, "formed");
  for (const name of ["IntCode", "StringCode"]) {
    const code = prepare(name);
    assert.equal(code.kind, "formed");
    const quoted = code.point([]);
    assert.equal(quoted.kind, "point");
    assert.deepEqual(vacuous.truth([quoted.value]), { kind: "truth", value: true });
  }
  for (const name of ["MapEquality", "ProductEquality", "GraphEquality", "LocalEquality", "Inline", "SetOrder"]) {
    const result = prepare(name);
    assert.equal(result.kind, "formed");
    assert.deepEqual(result.truth([]), { kind: "truth", value: true });
  }
});

test("fold infers the element shape of an empty accumulator and retains order", async (t) => {
  const prepare = await compile(t, `type Copy(xs:List(Int)): point List(Int) = fold(xs,[],(x,acc) => acc ++ [x]) end type
  type Gather(xs:List(Int)): point Int = cardinality(fold(xs,set[],(x,acc) => acc union set[x])) end type`);
  const copy = prepare("Copy"), gather = prepare("Gather");
  assert.equal(copy.kind, "formed");
  assert.equal(gather.kind, "formed");
  fc.assert(fc.property(fc.array(fc.bigInt({ min: -9n, max: 9n })), (items) => {
    assert.deepEqual(copy.point([listPoint(items)]), { kind: "point", value: listPoint(items) });
    assert.deepEqual(gather.point([listPoint(items)]), { kind: "point", value: BigInt(new Set(items).size) });
  }));
});


test("nested membership shares its budget and resets between judgments", async (t) => {
  const prepare = await compile(t, `type Matrix = List(List(Int)) end type
  type Sized(xs:Matrix): point Int = cardinality(xs) end type
  type Safe(xs:Matrix) = Never and 0=cardinality(xs) end type`);
  const matrix = prepare("Matrix"), sized = prepare("Sized"), safe = prepare("Safe");
  assert.equal(matrix.kind, "formed");
  assert.equal(sized.kind, "formed");
  assert.equal(safe.kind, "formed");
  fc.assert(fc.property(fc.bigInt({ min: -10n, max: 10n }), (n) => {
    const inner = listPoint(Array<bigint>(1000).fill(n));
    const large = listPoint(Array(201).fill(inner));
    const failure = matrix.member([], large);
    assert.equal(failure.kind, "exhausted");
    assert.equal(failure.span.file, "main.uv");
    assert.equal(safe.truth([large]).kind, "exhausted");
    assert.deepEqual(matrix.member([], listPoint([inner])), { kind: "membership", member: true });
  }), { numRuns: 4 });
  const faulty = new Proxy([listPoint([])], { getOwnPropertyDescriptor() { throw new Error("host fault"); } });
  assert.equal(sized.point(faulty).kind, "execution-fault");
  assert.equal(sized.point([true]).kind, "evaluation-error");
  assert.deepEqual(sized.point([listPoint([])]), { kind: "point", value: 0n });
});


test("contextual constructors use proven sum labels without inferring free names", async (t) => {
  const prepare = await compile(t, `type Move = sum Keep:Unit, Replace:Int end sum end type
  type Other = sum Ignore:Unit end sum end type
  type Build(n:Int): point Move = if n<0 then Keep(unit) else Replace(n) end type
  type Inner = product move:Move end product end type
  type Nested(n:Int): point Inner = record move:Replace(n) end record end type
  type Run(m:Move): point Int = match m case Keep then 0 end case case Replace(x) then x end case end match end type
  type Pass(n:Int): point Int = Run(Replace(n)) end type
  type Echo(T:U₀,x:El(T)): point El(T) = x end type
  type Generic(n:Int): point Move = Echo(Quote(Move),Replace(n)) end type
  type Unexpected = Replace(5) end type
  type BadLabel: point Move = Ignore(unit) end type
  type BadPayload: point Move = Replace("5") end type
  type Collision(n:Int): point Move = NestedTag(n) end type
  type NestedTag(n:Int): point Move = Variant("Replace",n) end type
  type CollisionShape = sum NestedTag:Int end sum end type
  type Ambiguous: point CollisionShape = NestedTag(5) end type
  type Consume(s:CollisionShape): point Unit = unit end type
  type AmbiguousArgument: point Unit = Consume(NestedTag(5)) end type
  type Empty(n:Never): point Int = n+1 end type
  type UnionOperand(n:Union(Int,String)): point Int = n+1 end type
  type UntaggedLookup(k:Union(Int,String)): point Int = map 0->1,"zero"->2 end map[k] end type
  type WrongKey: point Int = map 0->1,"zero"->2 end map[true] end type`);
  const build = prepare("Build"), nested = prepare("Nested"), pass = prepare("Pass"), empty = prepare("Empty"), generic = prepare("Generic");
  assert.equal(build.kind, "formed"); assert.equal(nested.kind, "formed"); assert.equal(pass.kind, "formed");
  assert.equal(empty.kind, "formed");
  assert.equal(generic.kind, "formed");
  assert.deepEqual(empty.admits([0n]), { kind: "admission", admitted: false });
  const lookup = prepare("UntaggedLookup");
  assert.equal(lookup.kind, "formed");
  for (const name of ["Unexpected", "BadLabel", "BadPayload", "Ambiguous", "AmbiguousArgument", "UnionOperand", "WrongKey"]) assert.equal(prepare(name).kind, "invalid-model");
  fc.assert(fc.property(fc.bigInt({ min: -50n, max: 50n }), (n) => {
    assert.deepEqual(build.point([n]), { kind: "point", value: n < 0n ? variantPoint("Keep", unit) : variantPoint("Replace", n) });
    assert.deepEqual(pass.point([n]), { kind: "point", value: n });
    assert.deepEqual(generic.point([n]), { kind: "point", value: variantPoint("Replace", n) });
    assert.deepEqual(lookup.point(["zero"]), { kind: "point", value: 2n });
    assert.equal(lookup.point([n]).kind, n === 0n ? "point" : "undefined");
    assert.deepEqual(nested.point([n]), { kind: "point", value: recordPoint({ move: variantPoint("Replace", n) }) });
  }));
});


test("ranks follow quote branches, dependent containers and exact record extras", async (t) => {
  const prepare = await compile(t, `type Select(flag:Bool): point U₁ = if flag=true then Quote(U₀) else Quote(Int) end type
  type Stateful(flag:Bool) = product key:Bool, value:El(Select(key)) end product end type
  type Capture(p:product n:Int end product): point U₁ = Quote(p) end type
  type CaptureAtZero(p:product n:Int end product): point U₀ = Quote(p) end type
  type RankedMap = Quote(Map(Int,k=>record data:k end record)) belongs to U₀ end type
  type WrongUniverse = U₀₁ end type
  type Code: point U₀ = Quote(Int) end type`);
  const capture = prepare("Capture"), captureLow = prepare("CaptureAtZero"), ranked = prepare("RankedMap"), code = prepare("Code"), stateful = prepare("Stateful");
  assert.equal(capture.kind, "formed"); assert.equal(captureLow.kind, "formed"); assert.equal(ranked.kind, "formed");
  assert.equal(code.kind, "formed"); assert.equal(stateful.kind, "formed");
  assert.deepEqual(ranked.truth([]), { kind: "truth", value: true });
  assert.equal(prepare("WrongUniverse").kind, "invalid-model");
  const quoted = code.point([]);
  assert.equal(quoted.kind, "point");
  fc.assert(fc.property(fc.bigInt({ min: -50n, max: 50n }), fc.boolean(), (n, high) => {
    const record = high ? recordPoint({ n, hidden: quoted.value }) : recordPoint({ n });
    const answer = capture.point([record]);
    assert.equal(answer.kind, "point");
    assert.deepEqual(capture.accepts([record], answer.value), { kind: "membership", member: true });
    assert.deepEqual(captureLow.accepts([record], answer.value), { kind: "membership", member: !high });
    assert.deepEqual(stateful.member([high], recordPoint({ key: high, value: high ? quoted.value : n })), { kind: "membership", member: true });
    assert.deepEqual(stateful.member([high], recordPoint({ key: high, value: high ? n : quoted.value })), { kind: "membership", member: false });
  }));
});


test("linked descriptor identity includes transitive definitions, not paths or names", async (t) => {
  const prepare = await compile(t, `type Same(a:U₀,b:U₀) = a=b end type`);
  const same = prepare("Same");
  assert.equal(same.kind, "formed");
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-linked-identity-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  async function quote(file: string, operation: string, body: string) {
    await writeFile(join(projectRoot, file), body);
    const spec = await loadSpecification({ projectRoot, specification: file });
    const compiled = compileDeclaration(spec, findDeclaration(spec, operation).id);
    assert.equal(compiled.kind, "formed");
    const result = compiled.point([]);
    assert.equal(result.kind, "point");
    return result.value;
  }
  await fc.assert(fc.asyncProperty(fc.integer({ min: 0, max: 30 }), async (limit) => {
    const original = await quote("original.uv", "Code", `module M
      type Bound = ${limit} end type
      type F(x:Int) = x>Bound end type
      type Code: point U₀ = Quote(Restricted(Int,n=>F(n))) end type end module`);
    const renamed = await quote("renamed.uv", "Code", `module Renamed
      type Alias = ${limit} end type
      type Body(value:Int) = value>Alias end type
      type Code: point U₀ = Quote(Restricted(Int,item=>Body(item))) end type end module`);
    const changed = await quote("changed.uv", "Code", `module M
      type Bound = ${limit + 1} end type
      type F(x:Int) = x>Bound end type
      type Code: point U₀ = Quote(Restricted(Int,n=>F(n))) end type end module`);
    assert.deepEqual(same.truth([original, renamed]), { kind: "truth", value: true });
    assert.deepEqual(same.truth([original, changed]), { kind: "truth", value: false });
  }), { numRuns: 20 });
});

test("registry operations preserve strong Kleene truth and actual point admission", async (t) => {
  const prepare = await compile(t, `type Observe(n:Int) = [0,1][n]=1 end type
  type And(a:Int,b:Int) = Observe(a) and Observe(b) end type
  type Or(a:Int,b:Int) = Observe(a) or Observe(b) end type
  type Implies(a:Int,b:Int) = Observe(a) implies Observe(b) end type
  type Iff(a:Int,b:Int) = Observe(a) iff Observe(b) end type
  type Not(a:Int) = not Observe(a) end type
  type Hard = Never and fromCodeUnits([65536])="" end type
  type Units(xs:List(Int)): point String = fromCodeUnits(xs) end type
  type Tag = "Item" end type
  type Tagged(n:Int) = let label=Tag in TagIs(Variant(label,n),label) end type
  type Domain = Difference(Int,Restricted(Int,x=>x>=0)) end type
  type EqualCodes(A:U₀,B:U₀) = El(A)=El(B) end type
  type IntegerCode: point U₀ = Quote(Int) end type
  type StringCode: point U₀ = Quote(String) end type`);
  const get = (name: string) => {
    const subject = prepare(name);
    assert.equal(subject.kind, "formed");
    return subject;
  };
  const andTable = [[false, false, false], [false, true, undefined], [false, undefined, undefined]];
  const orTable = [[false, true, undefined], [true, true, true], [undefined, true, undefined]];
  const notIndex = [1, 0, 2];
  const encode = (value: boolean | undefined) => value === undefined ? 2 : Number(value);
  const check = (name: string, inputs: bigint[], expected: boolean | undefined) => {
    const actual = get(name).truth(inputs);
    if (expected === undefined) assert.equal(actual.kind, "undefined");
    else assert.deepEqual(actual, { kind: "truth", value: expected });
  };
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const inputs = [BigInt(a), BigInt(b)];
    check("And", inputs, andTable[a][b]);
    check("Or", inputs, orTable[a][b]);
    check("Implies", inputs, orTable[notIndex[a]][b]);
    check("Iff", inputs, andTable[encode(orTable[notIndex[a]][b])][encode(orTable[notIndex[b]][a])]);
  }
  for (let a = 0; a < 3; a++) check("Not", [BigInt(a)], [true, false, undefined][a]);
  assert.equal(get("Hard").truth([]).kind, "invalid-model");
  const units = get("Units"), tagged = get("Tagged"), difference = get("Domain");
  const ints = get("IntegerCode").point([]), strings = get("StringCode").point([]);
  assert.equal(ints.kind, "point"); assert.equal(strings.kind, "point");
  check("EqualCodes", [ints.value, ints.value], true);
  check("EqualCodes", [ints.value, strings.value], false);
  fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 65535 })), fc.bigInt(), (xs, n) => {
    assert.deepEqual(units.point([listPoint(xs.map(BigInt))]), { kind: "point", value: String.fromCharCode(...xs) });
    assert.equal(units.point([listPoint([65536n])]).kind, "invalid-model");
    assert.deepEqual(tagged.truth([n]), { kind: "truth", value: true });
    assert.deepEqual(difference.member([], n), { kind: "membership", member: n < 0n });
  }));
});

test("explicit scope judgments carry reproducible coverage without truncating actual membership", async (t) => {
  const source = `type Positive = Restricted(Int,x=>x>0) end type
    type All = forall x:Positive,y:Positive where x+y>=2 end forall end type
    type Partial = Restricted(Int,x=>[0][x]=0) end type`;
  await fc.assert(fc.asyncProperty(fc.uniqueArray(fc.bigInt({ min: -10n, max: 10n })), async (values) => {
    const spec = await compile(t, source, setPoint(values));
    const positive = spec("Positive"), all = spec("All"), partial = spec("Partial");
    assert.equal(positive.kind, "formed"); assert.equal(all.kind, "formed"); assert.equal(partial.kind, "formed");
    const found = positive.enumerate([]), inhabited = positive.inhabits([]), outside = positive.scopedMember([], 100n);
    assert.equal(found.kind, "enumeration"); assert.equal(inhabited.kind, "inhabitation"); assert.equal(outside.kind, "scoped-membership");
    const expected = values.filter((x) => x > 0n);
    assert.ok(pointsEqual(found.members, setPoint(expected)));
    assert.equal(found.scope.candidates, values.length);
    assert.deepEqual(inhabited.scope, found.scope);
    assert.equal(inhabited.inhabited, expected.length > 0);
    assert.equal(outside.member, false);
    assert.deepEqual(positive.member([], 100n), { kind: "membership", member: true });
    assert.deepEqual(all.truth([]), { kind: "truth", value: true });
    assert.equal(partial.enumerate([]).kind, values.some((value) => value !== 0n) ? "incomplete" : "enumeration");
  }), { numRuns: 20 });
});

test("static tags flow through exact string computations and admitted fields", async (t) => {
  const source = `type Label = "I" ++ "tem" end type
    type Tagged = sum Item:Int end sum end type
    type Build(n:Int): point Tagged = Variant(Label,n) end type
    type Fields = product label:"Item" end product end type
    type Test(r:Fields,n:Int) = TagIs(Build(n),r.label) end type
    type Selector = sum Left:"I", Right:"I" end sum end type
    type Choose(s:Selector) = match s case Left(k) then k ++ "tem" end case case Right(k) then k ++ "tem" end case end match end type
    type FromMatch(s:Selector,n:Int) = TagIs(Build(n),Choose(s)) end type
    type FromSet(n:Int) = forall label in set["Item"] where TagIs(Build(n),label) end forall end type
    type Closed = if 2+3=5 then fromCodeUnits([73,116,101,109]) else "Other" end type
    type FromClosed(n:Int) = TagIs(Build(n),Closed) end type
    type Dependent(n:Int) = TagIs(Build(n),if n=0 then "Item" else "Other") end type
    type ScopeDependent = Variant(if cardinality(Members(Int))=0 then "Item" else "Other",1) end type
    type NotStatic(s:String,n:Int) = TagIs(Build(n),s) end type`;
  const prepare = await compile(t, source, setPoint([]));
  const otherCarrier = await compile(t, source, setPoint([1n]));
  for (const name of ["ScopeDependent", "FromClosed"]) assert.equal(otherCarrier(name).kind, prepare(name).kind);
  const build = prepare("Build"), inspect = prepare("Test"), match = prepare("FromMatch"), quantified = prepare("FromSet");
  assert.equal(build.kind, "formed"); assert.equal(inspect.kind, "formed");
  assert.equal(prepare("NotStatic").kind, "invalid-model");
  const closed = prepare("FromClosed");
  assert.equal(match.kind, "formed"); assert.equal(quantified.kind, "formed"); assert.equal(closed.kind, "formed");
  assert.equal(prepare("Dependent").kind, "invalid-model");
  assert.equal(prepare("ScopeDependent").kind, "invalid-model");
  fc.assert(fc.property(fc.bigInt({ min: -99n, max: 99n }), fc.constantFrom("Left", "Right"), (n, tag) => {
    assert.deepEqual(match.truth([variantPoint(tag, "I"), n]), { kind: "truth", value: true });
    assert.deepEqual(quantified.truth([n]), { kind: "truth", value: true });
    assert.deepEqual(closed.truth([n]), { kind: "truth", value: true });
    assert.deepEqual(build.point([n]), { kind: "point", value: variantPoint("Item", n) });
    assert.deepEqual(inspect.truth([recordPoint({ label: "Item" }), n]), { kind: "truth", value: true });
    assert.deepEqual(inspect.admits([recordPoint({ label: "Other" }), n]), { kind: "admission", admitted: false });
  }));
});

test("recursive graph identity ignores redundant states but retains changed labels", async (t) => {
  await fc.assert(fc.asyncProperty(fc.integer({ min: 2, max: 8 }), fc.nat(40), async (size, marker) => {
    const names = Array.from({ length: size }, (_, i) => `Node${i}`);
    const declarations = (stem: string, extra: boolean) => names.map((name, i) =>
      `type ${stem}${name} = sum End:${marker}, Next:${stem}${names[(i + 1) % size]}${extra && i === size - 1 ? ", Extra:Unit" : ""} end sum end type`);
    const prepare = await compile(t, `type Single = recursive X . sum End:${marker}, Next:X end sum end type
      ${[...declarations("A", false), ...declarations("B", true)].join("\n")}
      type Same = Quote(Single)=Quote(ANode0) and Quote(Single)!=Quote(BNode0) end type`);
    const same = prepare("Same");
    assert.equal(same.kind, "formed");
    assert.deepEqual(same.truth([]), { kind: "truth", value: true });
  }), { numRuns: 20 });
});

test("contextual-constraints: consumers constrain let bindings and fold yields", async (t) => {
  const prepare = await compile(t, `type Item = sum Some:Int end sum end type
    type Other = sum Some:Bool end sum end type
    type Read(x:Item):point Int = match x case Some(n) then n end case end match end type
    type ReadOther(x:Other):point Bool = match x case Some(b) then b end case end match end type
    type Inferred(n:Int) = let value=Some(n) in Read(value) end type
    type Contextual(n:Int):point Item = let value=Some(n) in value end type
    type FromSibling(n:Int,flip:Bool) = if flip=true then Some(n) else Variant("Some",n) end type
    type Unconstrained(n:Int) = let value=Some(n) in value end type
    type Conflict(n:Int) = let value=Some(n) in record left:Read(value),right:ReadOther(value) end record end type
    type Build(n:Int):point List(Item) = fold([n],[],(x,a)=>a ++ [Some(x)]) end type
    type ConflictingFold(n:Bool):point List(Item) = fold([n],[],(x,a)=>a ++ [Some(x)]) end type`);
  const inferred = prepare("Inferred"), contextual = prepare("Contextual"), build = prepare("Build");
  const branch = prepare("FromSibling");
  assert.equal(inferred.kind, "formed"); assert.equal(contextual.kind, "formed"); assert.equal(build.kind, "formed"); assert.equal(branch.kind, "formed");
  for (const name of ["Unconstrained", "Conflict", "ConflictingFold"]) assert.equal(prepare(name).kind, "invalid-model");
  fc.assert(fc.property(fc.bigInt({ min: -99n, max: 99n }), fc.boolean(), (n, flip) => {
    assert.deepEqual(branch.point([n, flip]), { kind: "point", value: variantPoint("Some", n) });
    assert.deepEqual(inferred.point([n]), { kind: "point", value: n });
    assert.deepEqual(contextual.point([n]), { kind: "point", value: variantPoint("Some", n) });
    assert.deepEqual(build.point([n]), { kind: "point", value: listPoint([variantPoint("Some", n)]) });
  }));
});

test("rank-boundaries: nested projections keep admitted quotation ceilings", async (t) => {
  const prepare = await compile(t, `type Catalog = Map(Int,k=>product index:k, code:U₀ end product) end type
    type Decode(m:Catalog,k:Int) = El(m[k].code) end type
    type IntCode = Quote(Int) end type
    type High = Quote(U₀) end type
    type UnknownField(m:Catalog,k:Int) = El(m[k].other) end type
    type NotQuoted(m:Catalog,k:Int) = El(m[k].index) end type`);
  const decode = prepare("Decode"), low = prepare("IntCode"), high = prepare("High");
  assert.equal(decode.kind, "formed"); assert.equal(low.kind, "formed"); assert.equal(high.kind, "formed");
  assert.equal(prepare("UnknownField").kind, "invalid-model"); assert.equal(prepare("NotQuoted").kind, "invalid-model");
  const l = low.point([]), h = high.point([]);
  assert.equal(l.kind, "point"); assert.equal(h.kind, "point");
  fc.assert(fc.property(fc.bigInt({ min: -99n, max: 99n }), (k) => {
    assert.deepEqual(decode.member([mapPoint([[k, recordPoint({ index: k, code: l.value })]]), k], k), { kind: "membership", member: true });
    assert.deepEqual(decode.admits([mapPoint([[k, recordPoint({ index: k, code: h.value })]]), k]), {kind: "admission", admitted: false});
    assert.equal(decode.member([mapPoint([]), k], k).kind, "undefined");
  }));
});
