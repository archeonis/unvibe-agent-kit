import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { compileDeclaration, findDeclaration, loadSpecification, listPoint, mapPoint, pointsEqual, recordPoint, setPoint, unit, variantPoint, type EvaluationScope, type Point } from "@archeonis/unvibe-language";

type Case = { name: string; valid: string; invalid: string; expected: Point; partial?: { source: string; kind: "undefined" | "incomplete" | "invalid-model" } };
const cases: readonly Case[] = [
  { name: "Never", valid: "1 belongs to Never", invalid: "Never()", expected: false },
  { name: "Unit", valid: "Unit", invalid: "Unit()", expected: unit },
  { name: "Null", valid: "Null", invalid: "Null()", expected: null },
  { name: "Bool", valid: "true belongs to Bool", invalid: "Bool()", expected: true },
  { name: "Int", valid: "1 belongs to Int", invalid: "Int()", expected: true },
  { name: "String", valid: '"x" belongs to String', invalid: "String()", expected: true },
  { name: "Uᵢ", valid: "Quote(U₁) belongs to U₂", invalid: "U₀₁", expected: true },
  { name: "Quote", valid: "Quote(5) belongs to U₀", invalid: "Quote()", expected: true, partial: { source: "Quote([0][1])", kind: "undefined" } },
  { name: "El", valid: "El(Quote(5))", invalid: "El(Int)", expected: 5n, partial: { source: "El([Quote(5)][1])", kind: "undefined" } },
  { name: "List", valid: "[1,2] belongs to List(Int)", invalid: "List()", expected: true },
  { name: "Set", valid: "set[1,2] belongs to Set(Int)", invalid: "Set(Int,Bool)", expected: true },
  { name: "Map", valid: "map 1->1 end map belongs to Map(Int,k=>k)", invalid: "Map(Int,(k,x)=>k)", expected: true, partial: { source: "(map 1->1 end map)[2]", kind: "undefined" } },
  { name: "Union", valid: '"a" belongs to Union(Int,String)', invalid: "Union()", expected: true },
  { name: "Intersect", valid: "2 belongs to Intersect(Int,2)", invalid: "Intersect()", expected: true },
  { name: "Difference", valid: "1 belongs to Difference(Int,1)", invalid: "Difference(Int)", expected: false },
  { name: "Restricted", valid: "2 belongs to Restricted(Int,n=>n>1)", invalid: "Restricted(Int,n=>true)", expected: true, partial: { source: "3 belongs to Restricted(Int,n=>[0][n]=0)", kind: "undefined" } },
  { name: "Variant", valid: 'Variant("Some",5)', invalid: "Variant(0,5)", expected: variantPoint("Some", 5n) },
  { name: "TagIs", valid: 'TagIs(Variant("Some",5),"Some")', invalid: 'TagIs(Variant("Some",5),"Other")', expected: true },
  { name: "cardinality", valid: "cardinality(set[1,1,2])", invalid: "cardinality(Int)", expected: 2n },
  { name: "keys", valid: 'keys(record b:0,a:1 end record)', invalid: "keys([0])", expected: setPoint(["a", "b"]) },
  { name: "entries", valid: "entries(map 1->2 end map)", invalid: "entries(record a:1 end record)", expected: setPoint([recordPoint({ key: 1n, value: 2n })]) },
  { name: "Members", valid: "Members(Int)", invalid: "Members()", expected: setPoint([0n, 1n]), partial: { source: "Members(Int)", kind: "incomplete" } },
  { name: "codeUnits", valid: 'codeUnits("a\\ud800")', invalid: "codeUnits(1)", expected: listPoint([97n, 55296n]) },
  { name: "fromCodeUnits", valid: 'fromCodeUnits([97,55296])', invalid: "fromCodeUnits([true])", expected: "a\ud800", partial: { source: "fromCodeUnits([65536])", kind: "invalid-model" } },
  { name: "defined", valid: "defined([0][1])", invalid: "defined()", expected: false, partial: { source: "defined(Members(Int))", kind: "incomplete" } },
  { name: "DefinedTruth", valid: "DefinedTruth([0][1]=0)", invalid: "DefinedTruth(true)", expected: false, partial: { source: "DefinedTruth(0 in Members(Int))", kind: "incomplete" } },
  { name: "fold", valid: "fold([1,2,3],0,(x,a)=>x+a)", invalid: "fold([1],0,x=>x)", expected: 6n },
  { name: "repeat", valid: "repeat(3,0,(i,a)=>a+i)", invalid: "repeat(true,0,(i,a)=>a)", expected: 3n, partial: { source: "repeat(-1,0,(i,a)=>a)", kind: "undefined" } },
];

test("core registry: valid expressions, rejected formation, and applicable partial judgments", async (t) => {
  const reference = await readFile(new URL("../reference/semantics.md", import.meta.url), "utf8");
  const table = reference.split("Core registry (")[1]?.split("\n\nVariant/TagIs")[0];
  assert.ok(table, "Locate the normative registry table");
  const entries = [...table.matchAll(/^\| ([^|]+?) \|/gm)].slice(1).flatMap(([, names]) => names.split(", "));
  assert.deepEqual(cases.map(({ name }) => name).sort(), entries.sort());
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-registry-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const declarations = cases.flatMap(({ valid, invalid, expected, partial }, i) => [
    `type Pass${i} = ${typeof expected === "boolean" ? `if (${valid}) then true else false` : valid} end type`,
    `type Fail${i} = ${invalid} end type`,
    ...(partial ? [`type Partial${i} = ${partial.source} end type`] : []),
  ]);
  declarations.push(`type Lookup(m:Map(Int,String),k:Int): point String = m[k] end type`);
  await writeFile(join(projectRoot, "main.uv"), `module Registry\n${declarations.join("\n")}\nend module`);
  const spec = await loadSpecification({ projectRoot, specification: "main.uv" });
  const compile = (name: string, scope?: EvaluationScope) => compileDeclaration(spec, findDeclaration(spec, name).id, undefined, scope);
  const scope = { carrier: setPoint([0n, 1n, "outside"]) };
  for (const [i, fixture] of cases.entries()) await t.test(fixture.name, () => {
    const valid = compile(`Pass${i}`, scope);
    assert.equal(valid.kind, "formed");
    const result = valid.point([]);
    assert.equal(result.kind, "point");
    assert.ok(pointsEqual(result.value, fixture.expected));
    assert.equal(compile(`Fail${i}`).kind, "invalid-model");
    if (fixture.partial) {
      const partial = compile(`Partial${i}`);
      assert.equal(partial.kind, "formed");
      const result = fixture.name === "Restricted" || fixture.name === "defined" || fixture.name === "DefinedTruth" ? partial.truth([]) : partial.point([]);
      assert.equal(result.kind, fixture.partial.kind);
    }
  });
  const lookup = compile("Lookup");
  assert.equal(lookup.kind, "formed");
  fc.assert(fc.property(fc.uniqueArray(fc.tuple(fc.bigInt({ min: -10n, max: 10n }), fc.string()), { selector: ([key]) => key }),
    fc.bigInt({ min: -13n, max: 13n }), (entries, key) => {
      const expected = new Map(entries).get(key);
      const actual = lookup.point([mapPoint(entries), key]);
      if (expected === undefined) assert.equal(actual.kind, "undefined");
      else assert.deepEqual(actual, { kind: "point", value: expected });
    }));
});
