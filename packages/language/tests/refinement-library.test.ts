import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { compileDeclaration, loadSpecification, mapPoint, recordPoint, setPoint, type Point } from "@archeonis/unvibe-language";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const spec = await loadSpecification({ projectRoot, specification: ["examples/core.uv", "stdlib/composition.uv"] });
function formed(module: string, name: string) {
  const subject = compileDeclaration(spec, JSON.stringify([module, name]));
  assert.equal(subject.kind, "formed");
  return subject;
}
const int = formed("CoreExample", "SelectType").point([true]);
assert.equal(int.kind, "point");
const quote = int.value;
const pair = (first: Point, second: Point) => recordPoint({ first, second });
const truth = (value: boolean) => ({ kind: "truth", value });

test("actual-witnesses: membership, witness coverage and all-pair admission are separate", () => {
  const included = formed("Refinement", "ActualIncluded");
  const witnesses = formed("Refinement", "Witnesses");
  const covers = formed("Refinement", "CoversActual");
  fc.assert(fc.property(fc.bigInt({ min: 1n, max: 100n }), (n) => {
    assert.deepEqual(included.truth([quote, quote, setPoint([n])]), truth(true));
    const args = [quote, quote, setPoint([n + 1n]), setPoint([n])];
    const match = pair(n, n + 1n), extra = pair(n + 2n, n + 1n);
    assert.deepEqual(witnesses.truth([...args, setPoint([match, extra])]), truth(true));
    assert.deepEqual(covers.truth([...args, setPoint([match, extra])]), truth(false));
    assert.deepEqual(covers.truth([...args, setPoint([match])]), truth(true));
    assert.deepEqual(witnesses.truth([...args, setPoint([pair(n + 1n, n)])]), truth(false));
  }));
});

test("operation-coverage: every concrete outcome needs a correctly oriented witness", () => {
  const refines = formed("Operation", "Refines");
  fc.assert(fc.property(fc.bigInt({ min: -50n, max: 50n }), (n) => {
    const abstract = pair(n, n + 1n), concrete = pair(n + 2n, n + 3n), alternative = pair(n + 2n, n + 4n);
    const record = (g: Point[], h = [pair(n, n + 2n)], outcomes = [concrete, alternative]) => recordPoint({
      abstract: recordPoint({ domain: setPoint([abstract.fields.first]), outcomes: setPoint([abstract]) }),
      concrete: recordPoint({ domain: setPoint([concrete.fields.first]), outcomes: setPoint(outcomes) }),
      H: setPoint(h), G: setPoint(g),
    });
    const matched = [pair(concrete, abstract), pair(alternative, abstract)];
    const run = (witness: Point) => refines.truth([quote, quote, quote, quote, witness]);
    assert.deepEqual(run(record(matched)), truth(true));
    assert.deepEqual(run(record(matched.slice(0, 1))), truth(false));
    assert.deepEqual(run(record(matched, [pair(n + 2n, n)])), truth(false));
    assert.equal(run(record([], undefined, [])).kind, "evaluation-error");
  }));
});

test("behavior-coverage: initial witness directions and assignment exports", () => {
  const initial = formed("Behavior", "InitialCorrespondence");
  const external = formed("Behavior", "ExternalInitialPreserved");
  const empty = setPoint([]);
  fc.assert(fc.property(fc.bigInt({ min: -50n, max: 50n }), (n) => {
    const lts = (state: bigint) => recordPoint({ nodes: setPoint([state]), initial: setPoint([state]), terminal: empty,
      labels: empty, inputLabels: empty, edges: empty });
    const sim = setPoint([pair(n, n + 1n)]);
    const model = recordPoint({ concrete: lts(n), abstract: lts(n + 1n), gluing: sim,
      actions: mapPoint([]), observations: empty, inputs: empty, translations: empty, requiredInitial: setPoint([n + 1n]) });
    const args = [...Array<Point>(8).fill(quote), model];
    assert.deepEqual(initial.truth([...args, sim]), truth(true));
    assert.deepEqual(external.truth([...args, sim]), truth(true));
    assert.deepEqual(initial.truth([...args, empty]), truth(false));
    assert.deepEqual(external.truth([...args, empty]), truth(false));
  }));
});

test("assignment-labels: exact record fields distinguish assignments from role refinements", () => {
  const composition = spec.files.find(({ path }) => path === "stdlib/composition.uv")!.ast.modules[0];
  const names = new Set(spec.exports.filter(({ moduleId }) => moduleId === composition.id).map(({ name }) => name));
  for (const name of ["ParticipantAssignment", "AssignmentsOK", "AssignedPlan"]) assert.ok(names.has(name));
  for (const name of ["Binding", "BindingsOK", "BoundPlan"]) assert.ok(!names.has(name));
  for (const [name, expected] of [["Plan", ["assignments", "session"]], ["ParticipantAssignment", ["machine", "machineId", "refinementId", "roleRefinement"]]] as const) {
    const declaration = composition.declarations.find((entry) => entry.name.name === name)!;
    assert.equal(declaration.body.kind, "call");
    const shape = declaration.body.arguments[0];
    assert.equal(shape.kind, "product");
    assert.deepEqual(shape.fields.map(({ label }) => label).sort(), [...expected].sort());
  }
});
