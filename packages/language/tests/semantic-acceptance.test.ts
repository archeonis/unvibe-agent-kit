import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileDeclaration, findDeclaration, loadSpecification, recordPoint, setPoint, unit, variantPoint, type EvaluationScope, type Point } from "@archeonis/unvibe-language";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const specification = "tests/fixtures/semantic-acceptance.uv";
const spec = await loadSpecification({ projectRoot, specification });
const scoped: EvaluationScope = { carrier: setPoint([0n, 1n, 2n,
  ...[0n, 1n, 2n].map((n) => recordPoint({ concrete: n, abstract: n })),
  recordPoint({ domain: setPoint([0n]), outcomes: setPoint([]) }),
]) };
const compile = (name: string, scope?: EvaluationScope) => compileDeclaration(spec, findDeclaration(spec, name).id, undefined, scope);
function formed(name: string, scope?: EvaluationScope) {
  const result = compile(name, scope);
  assert.equal(result.kind, "formed", "reason" in result ? result.reason : undefined);
  return result;
}
function truth(name: string, expected: boolean, args: readonly Point[] = [], scope?: EvaluationScope) {
  assert.deepEqual(formed(name, scope).truth(args), { kind: "truth", value: expected });
}
function member(name: string, candidate: Point, expected: boolean) {
  assert.deepEqual(formed(name).member([], candidate), { kind: "membership", member: expected });
}

// One independently expected fixture per row in reference/semantics.md §12, in reference order.
const rows: readonly [name: string, verify: () => void | Promise<void>][] = [
  ["primitive and singleton membership", () => { truth("IntMember", true); truth("SingletonMember", true); truth("SingletonNonmember", false); }],
  ["arithmetic needs points", () => { assert.deepEqual(formed("Add").point([]), { kind: "point", value: 6n }); assert.equal(compile("DomainOperand").kind, "invalid-model"); }],
  ["quoted domain and point at level zero", () => { truth("IntQuote", true); truth("PointQuote", true); }],
  ["cumulative universe classification", () => { truth("LowUniverse", false); truth("HigherUniverse", true); }],
  ["El requires a quoted point", () => { member("Unquote", 3n, true); member("Unquote", "3", false); assert.equal(compile("UnquoteDomain").kind, "invalid-model"); }],
  ["exact alias as operand", () => assert.deepEqual(formed("AddAlias").point([]), { kind: "point", value: 6n })],
  ["result annotation requires point formation", () => assert.equal(compile("DomainBody").kind, "invalid-model")],
  ["formed exact result need not satisfy its annotation", () => {
    const result = formed("WrongResult");
    assert.deepEqual(result.point([]), { kind: "point", value: "5" });
    assert.deepEqual(result.accepts([], "5"), { kind: "membership", member: false });
  }],
  ["unselected false claim still forms", () => truth("Positive", false, [-1n])],
  ["Boolean point versus truth domain", () => { truth("BooleanMember", true); truth("TruthIsNotBoolean", false); }],
  ["Boolean is not a conditional truth domain", () => assert.equal(compile("BooleanConditional").kind, "invalid-model")],
  ["genuine undefinedness in truth combinations", () => {
    truth("DecisiveAnd", false); truth("DecisiveOr", true);
    assert.equal(formed("NegatedUndefined").truth([]).kind, "undefined");
  }],
  ["empty restriction and scoped inhabitation", () => { member("Empty", 0n, false); truth("EmptyMembers", false, [], scoped); }],
  ["singleton is not normalized into a restriction", () => truth("Distinct", false)],
  ["missing map key is undefined", () => { assert.equal(formed("Lookup").point([]).kind, "undefined"); truth("LookupDefined", false); }],
  ["descriptor definedness differs from membership definedness", () => { truth("DescriptorDefined", true); truth("TruthDefined", false); }],
  ["incomplete scopes remain incomplete under definedness", () => {
    for (const name of ["IncompleteDefined", "IncompleteTruthDefined"]) assert.equal(formed(name).truth([]).kind, "incomplete");
  }],
  ["open product allows extras; explicit field set rejects them", () => {
    const candidate = recordPoint({ name: "Ada", extra: true });
    member("Person", candidate, true); member("ExactPerson", candidate, false);
  }],
  ["open singleton field domain is not an exact record", () => {
    const candidate = recordPoint({ a: 5n, extra: true });
    member("OpenField", candidate, true); member("ExactRecord", candidate, false);
  }],
  ["record fields require points", () => assert.equal(compile("DomainFieldPoint").kind, "invalid-model")],
  ["dependent Box enforces its quoted field", () => {
    const code = formed("IntCode").point([]);
    assert.equal(code.kind, "point");
    member("Box", recordPoint({ T: code.value, item: 5n }), true);
    member("Box", recordPoint({ T: code.value, item: "5" }), false);
  }],
  ["duplicate labels and duplicate structural map keys are invalid", async () => {
    assert.equal(formed("DuplicateMap").point([]).kind, "invalid-model");
    const root = await mkdtemp(join(tmpdir(), "unvibe-duplicate-record-"));
    try {
      await writeFile(join(root, "main.uv"), `module M type R = record label:1,"label":2 end record end type end module`);
      await assert.rejects(loadSpecification({ projectRoot: root, specification: "main.uv" }), /Duplicate record field/);
    } finally { await rm(root, { force: true, recursive: true }); }
  }],
  ["heterogeneous union distinct from sum (tracked gap: task 3)", () => {
    member("Tagged", variantPoint("I", 3n), true); member("Tagged", 3n, false);
    const mixed = compile("Mixed");
    assert.equal(mixed.kind, "unsupported", "When implemented, replace the gap assertion with untagged Int/String membership and variant rejection");
    assert.match(mixed.reason, /common shape/);
  }],
  ["actual member outside scope is not a scoped member", () => {
    assert.deepEqual(formed("Unquote", scoped).member([], 3n), { kind: "membership", member: true });
    truth("ScopedInt", false, [], scoped);
  }],
  ["actual computed set is not truncated by scope", () => truth("PointSet", true, [], scoped)],
  ["empty scoped quantifiers are vacuous", () => {
    truth("VacuousAll", true, [], { carrier: setPoint([]) }); truth("VacuousExists", false, [], { carrier: setPoint([]) });
  }],
  ["guarded recursion contrasts with direct alias cycle", () => {
    member("Chain", variantPoint("Next", variantPoint("End", unit)), true); assert.equal(compile("AliasCycle").kind, "invalid-model");
  }],
  ["identity gluing covers the explicit nonempty carrier", () => { truth("IdentityCovers", true, [], scoped); truth("IdentityCovers", true, [], { carrier: setPoint([]) }); }],
  ["actual relation still validates pairs outside the scope", () => {
    const pair = (concrete: bigint, abstract: bigint) => recordPoint({ concrete, abstract });
    assert.deepEqual(formed("ScopedRelation", scoped).member([], setPoint([pair(4n, 4n)])), { kind: "membership", member: true });
    assert.deepEqual(formed("ScopedRelation", scoped).member([], setPoint([pair(4n, -1n)])), { kind: "membership", member: false });
  }],
  ["scoped inclusion does not imply operation totality", () => { truth("Inclusion", true, [], scoped); truth("MissingTotality", false); }],
];
for (const [index, [name, verify]] of rows.entries()) test(`semantics §12/${index + 1}: ${name}`, verify);
