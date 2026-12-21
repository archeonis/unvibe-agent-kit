import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import fc from "fast-check";
import { compileDeclaration, loadModel, resolveModelDescriptor, setPoint, unit, variantPoint, verifySelection, withAnnotationPrerequisites, type AnnotationPrerequisite } from "@archeonis/unvibe-language";

const main = { id: "main.uv", text: `import Support.*
module Main requires Support.Base end requires
  type Add(n:Int):point Int = let n=n+Support.Base in n end type
  type Unproved:Int = "not an int" end type
end module` };
const support = { id: "lib/support.uv", text: `module Support provides Base end provides type Base = 2 end type end module` };

test("resolver-parity and snapshot-immutability", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-model-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await mkdir(join(projectRoot, "lib"));
  await writeFile(join(projectRoot, main.id), main.text);
  await writeFile(join(projectRoot, support.id), support.text);
  const reads: string[] = [];
  const resolver = {
    async byPath(from: string, path: string) { reads.push(`${from}:${path}`); return undefined; },
    async byModule(module: string) { reads.push(module); return module === "Support" ? [support] : []; },
  };
  const entry = { ...main };
  const memory = await loadModel({ roots: [entry], resolver });
  const disk = await loadModel({ projectRoot, specification: main.id, moduleSources: new Map([["Support", support.id]]) });
  assert.equal(memory.status, "loaded"); assert.equal(disk.status, "loaded");
  assert.equal(memory.model.digest, disk.model.digest);
  assert.deepEqual(reads, ["Support"]);
  entry.text = "module Changed end module";
  assert.equal(memory.model.sources.find(({ id }) => id === main.id)?.text, main.text);
  assert.throws(() => Object.assign(memory.model.specification.files[0].ast.modules[0].name, { name: "Mutation" }), TypeError);
  const scopes = memory.model.specification.lexicalReferences.filter(({ span }) => span.file === main.id);
  assert.equal(new Set(scopes.map(({ bindingId }) => bindingId)).size, 2);
  assert.ok(memory.obligations.some(({ declarationId, kind }) => declarationId === '["Main","Unproved"]' && kind === "inclusion"));
  const ref = { model: memory.model.digest, symbol: { module: "Main", name: "Add" }, arguments: [3n] };
  const handle = resolveModelDescriptor(memory.model, ref);
  assert.deepEqual(handle.point(), { kind: "point", value: 5n });
  assert.equal(handle.quote().kind, "point");
  const changed = await loadModel({ roots: [main], resolver: { ...resolver, byModule: async () => [{ ...support, text: support.text.replace("= 2", "= 7") }] } });
  assert.equal(changed.status, "loaded"); assert.notEqual(changed.model.digest, disk.model.digest);
  assert.throws(() => resolveModelDescriptor(changed.model, ref), /model digest/);
});

test("formation-only-load and explicit resolver failures", async () => {
  const unavailable = { byPath: async () => undefined, byModule: async () => [] };
  assert.equal((await loadModel({ roots: [main], resolver: unavailable })).status, "incomplete");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => { throw new Error("offline"); } } })).status, "execution-fault");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => [{ ...support, digest: "unverified" }] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [main, { ...main, text: "module Wrong end module" }], resolver: { ...unavailable, byModule: async () => [support] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [main], resolver: { ...unavailable, byModule: async () => [support, {...support, id: "alternate.uv"}] } })).status, "invalid");
  assert.equal((await loadModel({ roots: [{ id: "main.uv", text: "module M type Bad = true+1 end type end module" }], resolver: unavailable })).status, "invalid");
  assert.equal((await loadModel({ roots: [{ id: "main.uv", text: 'import "../secret.uv" module M end module' }], resolver: {
    ...unavailable, byPath: async () => { throw new Error("must not be called"); },
  } })).status, "invalid");
  const calls: string[] = [];
  const resolved = await loadModel({ roots: [{ id: "main.uv", text: 'import "./support.uv" module M requires Support.Base end requires type T=Support.Base end type end module' }],
    resolver: { ...unavailable, byPath: async (from, path) => { calls.push(`${from}:${path}`); return support; } } });
  assert.equal(resolved.status, "loaded");
  assert.deepEqual(calls, ["main.uv:./support.uv"]);
});

test("retargeting a resolved import invalidates captured annotation prerequisites", async () => {
  const root = {id:"main.uv",text:`import Support.*
    module M requires Support.Capture end requires
      type Identity(q:U₀,i:El(q)):point El(q)=i end type
    end module`};
  const load = (id: string, name: string, base: number, entry = root.id) => loadModel({roots:[{...root,id:entry}],resolver:{
    byPath:async()=>undefined,
    byModule:async(module)=>module === "Support" ? [{id,text:`module Support provides Capture end provides
      type Chain=recursive X . sum End:Unit, Next:X end sum end type
      type ${name}(n:Chain):point Restricted(Int,i=>i>0) = match n
        case End then ${base} end case case Next(tail) then 1+${name}(tail) end case end match end type
      type Capture(n:Chain)=Quote(Restricted(Int,i=>i=${name}(n))) end type
    end module`}] : [],
  }});
  const original = await load("old/support.uv","Count",1);
  assert.equal(original.status,"loaded");
  const scope = {carrier:setPoint([1n,2n])};
  const chain = variantPoint("Next",variantPoint("End",unit));
  const quote = (model: typeof original.model) => {
    const result = resolveModelDescriptor(model,{model:model.digest,symbol:{module:"Support",name:"Capture"},arguments:[chain]},scope).point();
    assert.equal(result.kind,"point");
    return result.value;
  };
  const old = quote(original.model);
  const select = (model: typeof original.model, code: typeof old, value: bigint) =>
    verifySelection(model.specification,{target:"M.Identity",judgment:"point-contract",args:[code,value],scope});
  assert.equal(select(original.model,old,2n).status,"verified");
  for (const entry of [root.id, "new/main.uv"]) {
    const revised = await load("new/support.uv","NewCount",0,entry);
    assert.equal(revised.status,"loaded");
    const fresh = quote(revised.model);
    assert.equal(select(revised.model,fresh,1n).status,"incomplete");
    const stale = select(revised.model,old,2n);
    assert.equal(stale.status,"incomplete",`captured premise must not cross into ${entry}`);
    assert.match(stale.diagnostic?.reason ?? "",/Stale point annotation prerequisite/);
    const identity = compileDeclaration(revised.model.specification, '["M","Identity"]', undefined, scope);
    assert.equal(identity.kind,"formed");
    assert.equal(identity.verifyAnnotation([old,2n]).kind,"incomplete");
  }
});

test("model point obligations include prerequisites behind unannotated wrappers", async () => {
  const loaded = await loadModel({roots:[{id:"obligations.uv",text:`module M
    type Chain=recursive X . sum End:Unit, Next:X end sum end type
    type Count(n:Chain):point Int=match n case End then 0 end case
      case Next(tail) then 1+Count(tail) end case end match end type
    type Wrapper(n:Chain)=Count(n) end type
    type Root(n:Chain):point Int=Wrapper(n) end type
    type Unrelated:point Int=0 end type
  end module`}],resolver:{byPath:async()=>undefined,byModule:async()=>[]}});
  assert.equal(loaded.status,"loaded");
  const root = loaded.obligations.find(({declarationId,kind})=>declarationId==='["M","Root"]' && kind==="point");
  const count = loaded.obligations.find(({declarationId,kind})=>declarationId==='["M","Count"]' && kind==="point");
  assert.ok(root && count);
  assert.deepEqual(root.dependencies,[JSON.stringify([root.declarationId,"admission",0]),count.id]);
  const selected = verifySelection(loaded.model.specification,{target:"M.Root",judgment:"point-contract",args:[variantPoint("Next",variantPoint("End",unit))]});
  assert.equal(selected.status,"verified");
  assert.deepEqual(selected.prerequisites?.map(({declarationId})=>declarationId),[count.declarationId]);
});

test("model admission obligations include prerequisites in dependent domains", async () => {
  for (const base of [1,0]) {
    const loaded = await loadModel({roots:[{id:"admissions.uv",text:`module M
      type Chain=recursive X . sum End:Unit, Next:X end sum end type
      type Count(n:Chain):point Restricted(Int,i=>i>0)=match n case End then ${base} end case
        case Next(tail) then 1+Count(tail) end case end match end type
      type Domain(n:Chain)=Restricted(Int,i=>i=Count(n)) end type
      type Unrelated:point Int=0 end type
      type Root(n:Chain,i:Domain(n)):point Int=i+Unrelated end type
    end module`}],resolver:{byPath:async()=>undefined,byModule:async()=>[]}});
    assert.equal(loaded.status,"loaded");
    const rootId = '["M","Root"]', countId = '["M","Count"]';
    const admissions = loaded.obligations.filter(({declarationId,kind})=>declarationId===rootId && kind==="admission");
    const count = loaded.obligations.find(({declarationId,kind})=>declarationId===countId && kind==="point");
    assert.ok(count);
    assert.equal(admissions.length,2);
    assert.deepEqual(admissions[0].dependencies,[]);
    assert.deepEqual(admissions[1].dependencies,[admissions[0].id,count.id]);
    const chain = variantPoint("Next",variantPoint("End",unit));
    const {model} = loaded;
    const handle = resolveModelDescriptor(model,{model:model.digest,symbol:{module:"M",name:"Root"},arguments:[chain,BigInt(base+1)]});
    const premises: AnnotationPrerequisite[] = [];
    const result = withAnnotationPrerequisites((premise)=>premises.push(premise),handle.admits,model.specification);
    if (base) {
      assert.deepEqual(result,{kind:"admission",admitted:true});
      assert.deepEqual(premises.map(({declarationId})=>declarationId),[countId]);
    } else {
      assert.equal(result.kind,"incomplete");
      assert.deepEqual(premises,[]);
    }
  }
});

test("model references bind exact source code units", async () => {
  const load = (codeUnit: number) => loadModel({roots:[{id:"units.uv",text:`module M
    type Value = "${String.fromCharCode(codeUnit)}" end type
  end module`}],resolver:{byPath:async()=>undefined,byModule:async()=>[]}});
  await fc.assert(fc.asyncProperty(fc.uniqueArray(fc.integer({min:0xd800,max:0xdfff}), {minLength:2,maxLength:2}), async ([a,b]) => {
    const left = await load(a), right = await load(b);
    assert.equal(left.status,"loaded");
    assert.equal(right.status,"loaded");
    assert.notEqual(left.model.digest,right.model.digest);
    const ref = {model:left.model.digest,symbol:{module:"M",name:"Value"},arguments:[]};
    assert.deepEqual(resolveModelDescriptor(left.model,ref).point(),{kind:"point",value:String.fromCharCode(a)});
    assert.deepEqual(resolveModelDescriptor(right.model,{...ref,model:right.model.digest}).point(),{kind:"point",value:String.fromCharCode(b)});
    assert.throws(()=>resolveModelDescriptor(right.model,ref),/digest/);
  }), {numRuns:12,examples:[[[0xd800,0xd801]]]});
});
