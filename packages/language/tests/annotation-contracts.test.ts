import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { compileDeclaration, loadSpecification, setPoint, unit, variantPoint, verifySelection } from "@archeonis/unvibe-language";

test("annotation-judgments and prerequisite-drift", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-annotations-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const specification = "main.uv";
  const source = (valid: boolean) => `module M
    type Copy:Int = Int end type
    type ScopedTruth = 1 in Members(Int) end type
    type ActualTruth = 1 belongs to Int end type
    type NotPoint:point Int = Int end type
    type Outside(n:Int):Int = if n=0 then "wrong" else n end type
    type Empty:Int = Never end type
    type Unknown:Int = Restricted(Int,n=>[0][n]=0) end type
    type Budget:Int = repeat(100001,0,(i,a)=>a+i) end type
    type Same(n:Int):point n = n end type
    type Chain = recursive X . sum End:Unit, Next:X end sum end type
    type Recursive(xs:Chain):point Restricted(Int,i=>i>0) = match xs
        case End then ${valid ? 1 : 0} end case
        case Next(tail) then 1+Recursive(tail) end case
    end match end type
    type Claim(xs:Chain) = Recursive(xs)>0 end type
    type StaticTag : point sum Yes:Int end sum =
      Variant(if Recursive(Variant("Next",Variant("End",Unit)))>0 then "Yes" else "No",1) end type
    type Capture(xs:Chain) = Quote(Restricted(Int,i=>i=Recursive(xs))) end type
    type DecodedClaim(code:U₀,i:Int) = i belongs to El(code) end type
    type Identity(q:U₀,i:El(q)):point El(q) = i end type
    type ScopedCount(xs:Chain):point Restricted(Int,i=>i+1 in Members(Int)) = match xs
        case End then 0 end case case Next(tail) then 1+ScopedCount(tail) end case end match end type
    type ScopedCapture(xs:Chain) = Quote(Restricted(Int,i=>i=ScopedCount(xs))) end type
  end module`;
  await writeFile(join(projectRoot, specification), source(true));
  const spec = await loadSpecification({ projectRoot, specification });
  const verify = (target: string, judgment: Parameters<typeof verifySelection>[1]["judgment"], args: Parameters<typeof verifySelection>[1]["args"] = [], scope?: Parameters<typeof verifySelection>[1]["scope"]) =>
    verifySelection(spec, { target: `M.${target}`, judgment, args, scope });
  const scope = { carrier: setPoint([1n, 2n]) };
  assert.equal(compileDeclaration(spec, '["M","Copy"]').kind, "formed");
  assert.equal(compileDeclaration(spec, '["M","NotPoint"]').kind, "invalid-model");
  assert.equal(verify("Copy", "inclusion-contract").status, "incomplete");
  assert.equal(verify("Copy", "inclusion-contract", [], scope).status, "verified");
  assert.equal(verify("Copy", "point-contract").status, "invalid");
  assert.equal(verify("Outside", "inclusion-contract", [0n], scope).observation, '"wrong"');
  assert.equal(verify("Outside", "inclusion-contract", [0n], scope).status, "refuted");
  const partialScope = {...scope,completeness:"incomplete" as const};
  const outside = compileDeclaration(spec, '["M","Outside"]', undefined, partialScope);
  assert.equal(outside.kind,"formed");
  assert.deepEqual(outside.verifyAnnotation([0n]), {kind:"contract",satisfied:false,observation:"wrong",witness:"wrong"});
  const actual = verify("Outside", "inclusion-contract", [0n], partialScope);
  assert.equal(actual.status,"refuted");
  assert.equal(actual.observation,'"wrong"');
  assert.equal(actual.scope,undefined);
  assert.equal(verify("Outside", "inclusion-contract", [1n], partialScope).status,"verified");
  assert.equal(verify("Copy", "inclusion-contract", [], partialScope).status,"incomplete");
  assert.equal(verify("ScopedTruth", "truth", [], partialScope).status,"incomplete");
  assert.equal(verify("ActualTruth", "truth", [], partialScope).status,"verified");
  assert.equal(verify("Empty", "inclusion-contract", [], scope).status, "verified");
  assert.equal(verify("Empty", "inhabitation", [], scope).status, "refuted");
  assert.equal(verify("Unknown", "inclusion-contract", [], scope).status, "incomplete");
  assert.equal(verify("Budget", "inclusion-contract").diagnostic?.kind, "exhausted");
  fc.assert(fc.property(fc.bigInt({ min: -99n, max: 99n }), fc.integer({ min: 1, max: 8 }), (n, depth) => {
    assert.equal(verify("Same", "point-contract", [n]).status, "verified");
    let chain = variantPoint("End", unit);
    for (let i = 0; i < depth; i++) chain = variantPoint("Next", chain);
    const result = verify("Claim", "truth", [chain]);
    assert.equal(result.status, "verified");
    assert.equal(result.prerequisites?.length, depth);
  }), {numRuns: 20});
  const chain = variantPoint("Next", variantPoint("End", unit));
  const capture = (model: typeof spec) => {
    const formed = compileDeclaration(model, '["M","Capture"]');
    assert.equal(formed.kind, "formed");
    const captured = formed.point([chain]);
    assert.equal(captured.kind, "point");
    return captured.value;
  };
  const tracked = verify("DecodedClaim", "truth", [capture(spec), 2n], scope);
  assert.equal(tracked.status, "verified");
  assert.deepEqual(tracked.prerequisites, verify("Claim", "truth", [chain]).prerequisites);
  assert.equal(tracked.prerequisites?.length, 1);
  assert.match(tracked.prerequisites?.[0]?.specificationRevision ?? "", /^unvibe-prerequisite-spec-v1:[0-9a-f]{64}$/);
  const reloaded = await loadSpecification({projectRoot, specification});
  const sameRevision = verifySelection(reloaded, {target:"M.DecodedClaim", judgment:"truth", args:[capture(spec), 2n], scope});
  assert.equal(sameRevision.status, "verified");
  assert.deepEqual(sameRevision.prerequisites, tracked.prerequisites);
  const captureScope = {carrier:setPoint([1n])}, studyScope = {carrier:setPoint([2n])};
  const scoped = compileDeclaration(spec, '["M","ScopedCapture"]', undefined, captureScope);
  assert.equal(scoped.kind,"formed");
  const code = scoped.point([chain]);
  assert.equal(code.kind,"point");
  assert.equal(verify("DecodedClaim","truth",[code.value,1n],captureScope).prerequisites?.length,1);
  const crossed = verify("DecodedClaim","truth",[code.value,1n],studyScope);
  assert.equal(crossed.status,"incomplete");
  assert.match(crossed.diagnostic?.reason ?? "",/captured under a different scope/);
  await writeFile(join(projectRoot, specification), source(false));
  const updated = await loadSpecification({ projectRoot, specification });
  const stale = verifySelection(updated, {target:"M.DecodedClaim", judgment:"truth", args:[capture(spec), 2n], scope});
  assert.equal(stale.status, "incomplete");
  assert.match(stale.diagnostic?.reason ?? "", /stale.*prerequisite/i);
  assert.equal(stale.prerequisites, undefined);
  const rejected = verifySelection(updated, {target:"M.DecodedClaim", judgment:"truth", args:[capture(updated), 1n], scope});
  assert.equal(rejected.status, "incomplete");
  assert.match(rejected.diagnostic?.reason ?? "", /Unaccepted point annotation prerequisite/);
  for (const [source, expected] of [[spec, "contract"], [updated, "incomplete"]] as const) {
    const args = [capture(source), source === spec ? 2n : 1n];
    const identity = compileDeclaration(source, '["M","Identity"]', undefined, scope);
    assert.equal(identity.kind, "formed");
    assert.equal(identity.verifyAnnotation(args).kind, expected);
    assert.equal(verifySelection(source, {target:"M.Identity",judgment:"point-contract",args,scope}).status,
      expected === "contract" ? "verified" : "incomplete");
  }
  const oldQuote = capture(spec);
  for (const revisedText of [source(false).replaceAll("Recursive(", "Renamed("),
    `module M type Identity(q:U₀,i:El(q)):point El(q) = i end type end module`]) {
    await writeFile(join(projectRoot, specification), revisedText);
    const revised = await loadSpecification({projectRoot, specification});
    const args = [oldQuote, 2n];
    const identity = compileDeclaration(revised, '["M","Identity"]', undefined, scope);
    assert.equal(identity.kind, "formed");
    const contract = identity.verifyAnnotation(args);
    assert.equal(contract.kind, "incomplete");
    assert.match(contract.reason, /Stale point annotation prerequisite/);
    assert.equal(verifySelection(revised, {target:"M.Identity",judgment:"point-contract",args,scope}).status, "incomplete");
  }
  assert.equal(verify("StaticTag", "point-contract").status, "verified");
  const tag = compileDeclaration(updated, '["M","StaticTag"]');
  assert.equal(tag.kind,"formed");
  const tagContract = tag.verifyAnnotation([]);
  assert.equal(tagContract.kind,"incomplete");
  const selectedTag = verifySelection(updated,{target:"M.StaticTag",judgment:"point-contract"});
  assert.equal(selectedTag.status,"incomplete");
  assert.deepEqual(selectedTag.diagnostic,tagContract);
  const compiled = compileDeclaration(updated, '["M","Recursive"]');
  assert.equal(compiled.kind, "formed");
  assert.deepEqual(compiled.point([chain]), { kind: "point", value: 1n });
  assert.equal(compiled.verifyAnnotation([chain]).kind, "incomplete");
  assert.equal(verifySelection(updated, { target: "M.Claim", judgment: "truth", args: [chain] }).status, "incomplete");
});

test("annotation prerequisites follow resolved imports, not just entry bytes", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-import-premises-"));
  t.after(() => rm(projectRoot, {recursive:true,force:true}));
  const specification = "main.uv";
  const entryText = `import Support.*
    module M requires Support.Capture end requires
      type Identity(q:U₀,i:El(q)):point El(q) = i end type
    end module`;
  await writeFile(join(projectRoot,specification), entryText);
  await writeFile(join(projectRoot,"moved.uv"), entryText);
  const support = (name: string, base: number) => `module Support provides Capture end provides
    type Chain=recursive X . sum End:Unit, Next:X end sum end type
    type ${name}(n:Chain):point Restricted(Int,i=>i>0) = match n
      case End then ${base} end case case Next(tail) then 1+${name}(tail) end case end match end type
    type Capture(n:Chain)=Quote(Restricted(Int,i=>i=${name}(n))) end type
  end module`;
  await writeFile(join(projectRoot,"old.uv"),support("Count",1));
  await writeFile(join(projectRoot,"new.uv"),support("NewCount",0));
  const load = (file: string, entry = specification) => loadSpecification({projectRoot,specification:entry,moduleSources:new Map([["Support",file]])});
  const original = await load("old.uv");
  const chain = variantPoint("Next",variantPoint("End",unit));
  const scope = {carrier:setPoint([1n,2n])};
  const quote = (spec: typeof original) => {
    const capture = compileDeclaration(spec, '["Support","Capture"]', undefined, scope);
    assert.equal(capture.kind,"formed");
    const value = capture.point([chain]);
    assert.equal(value.kind,"point");
    return value.value;
  };
  const old = quote(original);
  const selected = (spec: typeof original, args: readonly [typeof old,bigint]) =>
    verifySelection(spec,{target:"M.Identity",judgment:"point-contract",args,scope});
  assert.equal(selected(await load("old.uv"),[old,2n]).status,"verified");
  for (const entry of [specification, "moved.uv"]) {
    const revised = await load("new.uv",entry);
    const fresh = quote(revised);
    assert.equal(selected(revised,[fresh,1n]).status,"incomplete");
    assert.equal(selected(revised,[old,2n]).status,"incomplete");
    const identity = compileDeclaration(revised, '["M","Identity"]', undefined, scope);
    assert.equal(identity.kind,"formed");
    const direct = identity.verifyAnnotation([old,2n]);
    assert.equal(direct.kind,"incomplete");
    assert.match(direct.reason,/Stale point annotation prerequisite/);
  }
});
