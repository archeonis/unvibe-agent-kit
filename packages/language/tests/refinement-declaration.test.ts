import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSpecificationFromSources, parseSpecification, SpecificationSyntaxError, validateFormation } from "@archeonis/unvibe-language";

const declaration = `refinement Implements
    abstract
      initial Counter.Initial
      step Counter.Step
    end abstract
    concrete "./counter.concrete.json"
    gluing Counter.Gluing
  end refinement`;
const source = `module Counter
  type Initial: point Int = 0 end type
  type Step(n:Int, cmd:Int): point product next:Int, output:Int end product =
    record next:n+cmd, output:n+cmd end record end type
  type Gluing(a:Int, c:Int) = a=c end type
  ${declaration}
end module`;
const file = "counter.uv";
const load = (text: string) => loadSpecificationFromSources([{id:file,text}],{byPath:()=>undefined,byModule:()=>[]});

test("refinement has located linked roles and forms without consulting its concrete manifest", async () => {
  const spec = await load(source);
  const [refinement] = spec.files[0].ast.modules[0].refinements ?? [];
  assert.equal(refinement.kind,"refinement");
  assert.equal(refinement.mode,"traces");
  assert.equal(refinement.id,'["Counter","Implements"]');
  assert.equal(refinement.concrete.path,"./counter.concrete.json");
  assert.equal(source.slice(refinement.concrete.span.start.offset,refinement.concrete.span.end.offset), '"./counter.concrete.json"');
  assert.equal(refinement.initial.segments.join("."),"Counter.Initial");
  assert.ok(spec.references.some(({ targetId,span }) => targetId === '["Counter","Gluing"]' && span.start.offset === refinement.gluing.span.start.offset));
  assert.deepEqual(validateFormation(spec),{formed:4,diagnostics:[]});
});

test("refinement clause, linkage and formation failures remain separate", async () => {
  assert.throws(() => parseSpecification(source.replace("    concrete","    unexpected"),file), SpecificationSyntaxError);
  assert.throws(() => parseSpecification(source.replace('    concrete "./counter.concrete.json"',''),file), SpecificationSyntaxError);
  await assert.rejects(load(source.replace("gluing Counter.Gluing","gluing Counter.Missing")),/Unknown declaration/);
  const wrongArity = await load(source.replace("gluing Counter.Gluing","gluing Counter.Initial"));
  assert.match(validateFormation(wrongArity).diagnostics[0].diagnostic.reason,/two-argument truth predicate/);
  const wrongState = await load(source.replace("type Gluing(a:Int, c:Int) = a=c","type Gluing(a:String, c:Int) = a=\"zero\""));
  assert.match(validateFormation(wrongState).diagnostics[0].diagnostic.reason,/incompatible state sorts/);
  await assert.rejects(load(source.replace(declaration, `${declaration}\n${declaration}`)),/Duplicate declaration/);
});

test("the artifact bounds are linked declarations with located errors", async () => {
  const withBounds = source.replace(
    declaration,
    `type Carrier:point product sample:Set(Int) end product = record sample:set[0] end record end type
     type Scope:point product maxSteps:Int end product = record maxSteps:1 end record end type
     ${declaration.replace('./counter.concrete.json','./counter.mjs').replace('end refinement','carrier Counter.Carrier scope Counter.Scope end refinement')}`,
  );
  const spec = await load(withBounds);
  const [refinement] = spec.files[0].ast.modules[0].refinements ?? [];
  assert.equal(refinement.mode,"traces");
  assert.equal(refinement.concrete.kind,"concrete-artifact");
  assert.equal(refinement.concrete.path,"./counter.mjs");
  const {carrier,scope} = refinement.concrete;
  assert.equal(carrier.segments.join("."),"Counter.Carrier");
  assert.equal(scope.segments.join("."),"Counter.Scope");
  assert.ok(spec.references.some(({ targetId,span }) => targetId === '["Counter","Scope"]' && span.start.offset === scope.span.start.offset));
  assert.deepEqual(validateFormation(spec),{formed:6,diagnostics:[]});
  assert.throws(() => parseSpecification(withBounds.replace("scope Counter.Scope","scope Counter.Scope scope Counter.Scope"),file), /Duplicate «scope»/);
  await assert.rejects(load(withBounds.replace("scope Counter.Scope","scope Counter.Missing")),/Unknown declaration/);
  const invalidBound = await load(withBounds.replace("scope Counter.Scope","scope Counter.Initial"));
  assert.match(validateFormation(invalidBound).diagnostics[0].diagnostic.reason,/parameterless record point/);
});
