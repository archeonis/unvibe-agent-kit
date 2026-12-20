import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { compareScopedDescriptors, loadModel, resolveModelDescriptor, setPoint, unit } from "@archeonis/unvibe-language";

test("scoped-equivalence checks both directions independently of structural equality", async () => {
  const loaded = await loadModel({ roots: [{ id: "model.uv", text: `module M
    type Above(n:Int) = Restricted(Int,x=>x>=n) end type
    type Larger(n:Int) = Restricted(Int,x=>x>n) end type
    type Point(n:Int) = n end type
    type Singleton(n:Int) = Restricted(Int,x=>x=n) end type
    type Structural(n:Int) = Quote(Point(n))=Quote(Singleton(n)) end type
    type Undefined = [0][1] end type
  end module` }], resolver: { byPath: async () => undefined, byModule: async () => [] } });
  assert.equal(loaded.status, "loaded");
  const { model } = loaded;
  const operand = (name: string, n?: bigint) => ({ model, descriptor: { model: model.digest, symbol: {module: "M", name}, arguments: n === undefined ? [] : [n] } });
  fc.assert(fc.property(fc.bigInt({min: -50n, max: 50n}), fc.uniqueArray(fc.bigInt({min: -50n, max: 50n})), (n, carrier) => {
    const scope = { carrier: setPoint([n, ...carrier]) };
    const left = operand("Larger", n), right = operand("Above", n);
    assert.equal(compareScopedDescriptors({judgment: "inclusion", left, right, scope}).status, "verified");
    const reversed = compareScopedDescriptors({judgment: "inclusion", left: right, right: left, scope});
    assert.equal(reversed.status, "refuted"); assert.equal(reversed.direction, "left-only"); assert.equal(reversed.witness, n);
    const result = compareScopedDescriptors({judgment: "equivalence", left, right, scope});
    assert.equal(result.status, "refuted"); assert.equal(result.direction, "right-only"); assert.equal(result.witness, n);
    assert.deepEqual(resolveModelDescriptor(model, left.descriptor).member(result.witness), {kind: "membership", member: false});
    assert.deepEqual(resolveModelDescriptor(model, right.descriptor).member(result.witness), {kind: "membership", member: true});
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left: operand("Point", n), right: operand("Singleton", n), scope}).status, "verified");
    assert.deepEqual(resolveModelDescriptor(model, operand("Structural", n).descriptor).member(unit), {kind:"membership",member:false});
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left, right}).status, "incomplete");
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left, right, scope: {carrier: setPoint([])}}).status, "verified");
    assert.equal(compareScopedDescriptors({judgment: "equivalence", left: operand("Undefined"), right, scope: {carrier: setPoint([])}}).status, "incomplete");
  }), {numRuns: 20});
});
