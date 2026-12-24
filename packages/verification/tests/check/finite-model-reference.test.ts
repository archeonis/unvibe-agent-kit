import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { compileDeclaration, loadModel, pointKey, recordPoint, setPoint, type EvaluationScope } from "@archeonis/unvibe-language";

const source = `import Collection.* import Relation.* import Graph.*
module Reference requires Collection.* Relation.* Graph.* end requires
  type Empty:point Set(Set(Int)) = set[] end type
  type WithEmpty:point Set(Set(Int)) = set[set[]] end type
  type One(n:Restricted(Int,n=>n=1)):point Int = n end type
  type Missing:point Int = (map 0->0 end map)[1] end type
  type False = 0=1 end type
  type Universal = forall n:Restricted(Int,n=>n>=0 and n<=2) where n<=1 end forall end type
  type Closure(g:Graph.Valid(Quote(Int))):point Relation.Value(Quote(Int),Quote(Int)) =
    Graph.PositiveClosure(Quote(Int),g)
  end type
  type Compose(r:Relation.Value(Quote(Int),Quote(Int)),s:Relation.Value(Quote(Int),Quote(Int))):point
    Relation.Value(Quote(Int),Quote(Int)) = Relation.Compose(Quote(Int),Quote(Int),Quote(Int),r,s)
  end type
  type Subset(a:Set(Int),b:Set(Int)) = Collection.Subset(Quote(Int),a,b) end type
end module`;

async function fixture(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-finite-reference-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const specification = "reference.uv";
  await writeFile(join(projectRoot, specification), source);
  const loaded = await loadModel({ projectRoot, specification });
  assert.equal(loaded.status, "loaded", JSON.stringify("diagnostics" in loaded ? loaded.diagnostics : []));
  if (loaded.status !== "loaded") throw new Error("Reference model did not load");
  return (name: string, scope?: EvaluationScope) => {
    const result = compileDeclaration(loaded.model.specification, JSON.stringify(["Reference", name]),undefined,scope);
    assert.equal(result.kind, "formed");
    return result;
  };
}

type Edge = readonly [bigint, bigint];

function relation(edges: readonly Edge[]) {
  return setPoint(edges.map(([first,second]) => recordPoint({ first, second })));
}

function powerSet<T>(values: readonly T[]): T[][] {
  return values.reduce<T[][]>((sets, value) => [...sets, ...sets.map((set) => [...set, value])], [[]]);
}

function pairs(states: readonly bigint[]): Edge[] {
  return states.flatMap((first) => states.map((second) => [first, second] as const));
}

function reachableEdges(states: readonly bigint[], edges: readonly Edge[]): Edge[] {
  const closure: Edge[] = [];
  for (const start of states) {
    const visited = new Set<bigint>();
    const pending = edges.filter(([from]) => from === start).map(([,to]) => to);
    for (const next of pending) {
      if (visited.has(next)) continue;
      visited.add(next);
      closure.push([start,next]);
      for (const [from,to] of edges) if (from === next && !visited.has(to)) pending.push(to);
    }
  }
  return closure;
}

test("the finite reference distinguishes empty sets, undefined results, inadmissibility and false", async (t) => {
  const declaration = await fixture(t);
  const empty = declaration("Empty").verifyAnnotation([]);
  const withEmpty = declaration("WithEmpty").verifyAnnotation([]);
  assert.equal(empty.kind, "contract");
  assert.equal(withEmpty.kind, "contract");
  assert.deepEqual(empty.observation, setPoint([]));
  assert.deepEqual(withEmpty.observation, setPoint([setPoint([])]));
  assert.notEqual(pointKey(empty.observation!), pointKey(withEmpty.observation!));
  const one = declaration("One").admits([0n]);
  assert.equal(one.kind, "admission");
  assert.equal(one.admitted, false);
  assert.equal(declaration("Missing").verifyAnnotation([]).kind, "undefined");
  const result = declaration("False").truth([]);
  assert.equal(result.kind, "truth");
  assert.equal(result.value, false);
});

test("the evaluator independently checks candidate values in the admitted universal domain", async (t) => {
  const declaration = await fixture(t);
  const universal = declaration("Universal");
  const check = (admitted: boolean, refuted: boolean) => ({kind:"universal-assignment",admitted,refuted});
  assert.deepEqual(universal.checkUniversalAssignment([1n]),check(true,false));
  assert.deepEqual(universal.checkUniversalAssignment([2n]),check(true,true));
  assert.deepEqual(universal.checkUniversalAssignment([3n]),check(false,false));
  const scoped = declaration("Universal",{carrier:setPoint([1n]),provenance:"fixture"});
  assert.deepEqual(scoped.checkUniversalAssignment([2n]),check(false,false));
});

test("collection membership and relational composition agree with a tiny exhaustive reference", async (t) => {
  const declaration = await fixture(t);
  const subsets = powerSet([0n, 1n]);
  const subset = declaration("Subset");
  for (const left of subsets) for (const right of subsets) {
    const result = subset.truth([setPoint(left), setPoint(right)]);
    assert.equal(result.kind, "truth");
    assert.equal(result.value, left.every((value) => right.includes(value)));
  }

  const relations = powerSet(pairs([0n, 1n]));
  const compose = declaration("Compose");
  for (const left of relations) for (const right of relations) {
    const expected = relation(left.flatMap(([a,b]) => right.filter(([c]) => b === c).map(([,d]) => [a,d] as const)));
    const result = compose.verifyAnnotation([relation(left),relation(right)]);
    assert.equal(result.kind, "contract");
    assert.equal(result.satisfied, true);
    assert.equal(pointKey(result.observation!), pointKey(expected));
  }
});

test("the canonical positive closure agrees with reachability on every graph of up to three states", async (t) => {
  const declaration = await fixture(t);
  const closure = declaration("Closure");
  const allStates = [0n,1n,2n];
  for (let size = 0; size <= allStates.length; size++) {
    const states = allStates.slice(0,size);
    for (const edges of powerSet(pairs(states))) {
      const expected = relation(reachableEdges(states,edges));
      const result = closure.verifyAnnotation([recordPoint({ nodes: setPoint(states), edges: relation(edges) })]);
      assert.equal(result.kind, "contract");
      assert.equal(result.satisfied, true);
      assert.equal(pointKey(result.observation!), pointKey(expected));
    }
  }
});
