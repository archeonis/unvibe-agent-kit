import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { compileDeclaration, loadSpecification, mapPoint, recordPoint, setPoint, variantPoint, RecordPoint, type Point } from "@archeonis/unvibe-language";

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

test("the bundled handshake validates its composition under the default work limit", async () => {
  const specification = await loadSpecification({projectRoot,specification:"examples/handshake.uv"});
  const scope = {carrier:setPoint([7n])};
  const subject = compileDeclaration(specification,JSON.stringify(["HandshakeExample","Validated"]),undefined,scope);
  assert.equal(subject.kind,"formed");
  const result = subject.verifyAnnotation([]);
  assert.equal(result.kind,"contract",JSON.stringify("reason" in result ? result : result.kind));
  assert.equal(result.satisfied,true);
});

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


test("refinement/behavior-input-preservation", () => {
  const preserves = formed("Behavior", "InputsPreserved");
  const initial = formed("Behavior", "InitialCorrespondence");
  const refines = formed("Behavior", "Refines");
  const empty = setPoint([]);
  fc.assert(fc.property(fc.bigInt({min: 1n, max: 40n}), (input) => {
    const offer = recordPoint({label: 1n, input});
    const visible = recordPoint({...offer.fields,output: 0n});
    const lts = (hasInput: boolean) => recordPoint({nodes:setPoint([0n,1n]), initial:setPoint([0n]), terminal:setPoint([1n]),
      labels:setPoint([1n]), inputLabels:setPoint([1n]), edges:hasInput
        ? setPoint([recordPoint({source:0n,target:1n,observation:variantPoint("Visible",visible)})]) : empty});
    const sim = setPoint([pair(0n,0n),pair(1n,1n)]);
    const relation = (retainInput: boolean) => recordPoint({abstract:lts(true),concrete:lts(retainInput),gluing:sim,
      actions:mapPoint([[1n,variantPoint("Label",1n)]]),observations:retainInput ? setPoint([pair(visible,visible)]) : empty,
      inputs:retainInput ? setPoint([pair(offer,offer)]) : empty,translations:empty,requiredInitial:setPoint([0n])});
    const codes = Array<Point>(8).fill(quote);
    for (const available of [true,false]) {
      const args = [...codes,relation(available)];
      assert.deepEqual(initial.truth([...args,sim]),truth(true));
      assert.deepEqual(preserves.truth([...args,sim]),truth(available));
      // requireProgress=false isolates loss of the offered input from deadlock checks.
      assert.deepEqual(refines.truth([...args,false]),truth(available));
    }
  }), {numRuns: 20});
});

test("refinement/assignment-is-not-refinement", async () => {
  const model = await loadSpecification({projectRoot, specification:["tests/fixtures/composition-assignment.uv","stdlib/composition.uv"]});
  const scope = {carrier:setPoint([])};
  const compile = (module: string, name: string) => {
    const result = compileDeclaration(model, JSON.stringify([module,name]), undefined, scope);
    assert.equal(result.kind,"formed");
    return result;
  };
  const fixture = (name: string, args: readonly Point[] = []) => {
    const result = compile("AssignmentFixture", name).point(args);
    assert.equal(result.kind,"point");
    return result.value;
  };
  const I=fixture("IntCode"), E=fixture("UnitCode"), L=fixture("StringCode");
  const args=[I,E,L,I,E];
  const assignment=fixture("Assignment",["Alice"]);
  assert.ok(assignment instanceof RecordPoint);
  const role=assignment.fields.roleRefinement;
  const asAssignment=compile("Composition","ParticipantAssignment"), asRefinement=compile("Role","ValidRefinement");
  assert.deepEqual(asAssignment.member(args,assignment),{kind:"membership",member:true});
  assert.deepEqual(asAssignment.member(args,role),{kind:"membership",member:false});
  assert.deepEqual(asRefinement.member([I,L,I,E],assignment),{kind:"membership",member:false});
  assert.deepEqual(asRefinement.member([I,L,I,E],role),{kind:"membership",member:true});
  // A shaped plan can have no assignments, but it does not then meet the
  // separate participant coverage claim, despite the valid role witness above.
  const unassigned=recordPoint({session:fixture("Meeting"),assignments:mapPoint([])});
  assert.deepEqual(compile("Composition","Plan").member(args,unassigned),{kind:"membership",member:true});
  assert.deepEqual(compile("Composition","AssignmentsOK").truth([...args,unassigned]),truth(false));
  assert.deepEqual(compile("Composition","AssignedPlan").member(args,unassigned),{kind:"membership",member:false});
});
