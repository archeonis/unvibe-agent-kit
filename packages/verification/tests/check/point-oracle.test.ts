import { compileDeclaration, loadSpecification, mapPoint, unit, variantPoint, verifySelection } from "@archeonis/unvibe-language";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createPointOracle, OracleError, scaffoldPropertyTest } from "@archeonis/unvibe-verification";

test("the oracle checks membership and exact point equality independently of code", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-point-oracle-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "model.uv"), `module Model
    type Above(n:Int) = Restricted(Int, x => x > n) end type
    type Next(n:Int): point Above(n) = n + 1 end type
    type Broken(n:Int): point Above(n) = n end type
    type Data = 1 end type
    type Inclusion:Int = 1 end type
    type Partial(m:Map(Int,Int),k:Int): point Int = m[k] end type
    type Scoped: point Int = cardinality(Members(Int)) end type
    type Unsupported : point Int = cardinality(El(Quote(recursive X . Restricted(List(X), xs => Unit)))) end type
  end module`);
  const derive = (name: string) => createPointOracle({ projectRoot, specification: "model.uv", declaration: ["Model", name] });
  const oracle = await derive("Next");
  assert.equal(oracle.expected([3n]), 4n);
  assert.equal(oracle.admits([true]), false);
  assert.equal(oracle.accepts([3n], 5n), true);
  assert.deepEqual(oracle.judge([3n], 4n), { ok: true });
  assert.match((oracle.judge([3n], 3n) as { reason: string }).reason, /does not belong/);
  assert.match((oracle.judge([3n], 5n) as { reason: string }).reason, /differs/);
  assert.throws(() => oracle.judge([true], 4n), OracleError);
  const broken = await derive("Broken");
  assert.throws(() => broken.judge([3n], 3n), /specification's own point violates/);
  await assert.rejects(derive("Inclusion"), /requires an explicit point contract/);
  await writeFile(join(projectRoot, "impl.ts"), "export const value = () => 1n;");
  await assert.rejects(scaffoldPropertyTest({projectRoot,specification:["model.uv"],declaration:"Model.Inclusion",implementation:"impl.ts#value"}), /has no point contract/);
  await assert.rejects(derive("Data"), /requires an explicit point contract/);
  await assert.rejects(derive("Unsupported"), (error) => error instanceof OracleError && error.details?.judgment === "formation" && error.details.diagnostic.kind === "unsupported");
  const partial = await derive("Partial");
  assert.throws(() => partial.expected([mapPoint([]), 2n]), (error) => error instanceof OracleError &&
    error.details?.judgment === "point" && error.details.diagnostic.kind === "undefined" && error.details.declarationId === '["Model","Partial"]');
  const scoped = await derive("Scoped");
  assert.throws(() => scoped.expected([]), (error) => error instanceof OracleError && error.details?.diagnostic.kind === "incomplete");
});

test("point oracle matches selected contracts for captured recursive premises", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-oracle-premises-"));
  t.after(() => rm(projectRoot, {recursive:true,force:true}));
  const specification = "model.uv";
  const source = (base: bigint) => `module Model
      type Chain=recursive X . sum End:Unit, Next:X end sum end type
      type Count(n:Chain):point Restricted(Int,i=>i>0) = match n
        case End then ${base} end case case Next(tail) then 1+Count(tail) end case end match end type
      type Capture(n:Chain)=Quote(Restricted(Int,i=>i=Count(n))) end type
      type Identity(q:U₀,i:El(q)):point El(q)=i end type
    end module`;
  for (const base of [1n,0n]) {
    await writeFile(join(projectRoot,specification), source(base));
    const spec = await loadSpecification({projectRoot,specification});
    const formed = compileDeclaration(spec, '["Model","Capture"]');
    assert.equal(formed.kind,"formed");
    const quote = formed.point([variantPoint("Next",variantPoint("End",unit))]);
    assert.equal(quote.kind,"point");
    const declaration = ["Model","Identity"] as const, args = [quote.value,base+1n];
    const selected = verifySelection(spec,{target:declaration,judgment:"point-contract",args});
    const oracle = await createPointOracle({projectRoot,specification,declaration});
    if (base === 0n) {
      assert.equal(selected.status,"incomplete");
      assert.throws(() => oracle.judge(args,base+1n),(error) => error instanceof OracleError &&
        error.details?.diagnostic.kind === "incomplete" && /Unaccepted point annotation prerequisite/.test(error.message));
    } else {
      assert.equal(selected.status,"verified");
      assert.deepEqual(oracle.judge(args,base+1n),{ok:true});
      await writeFile(join(projectRoot,specification), source(0n).replaceAll("Count(", "NewCount("));
      const revisedOracle = await createPointOracle({projectRoot,specification,declaration});
      assert.throws(() => revisedOracle.judge(args,2n),(error) => error instanceof OracleError &&
        error.details?.diagnostic.kind === "incomplete" && /Stale point annotation prerequisite/.test(error.message));
    }
  }
});
