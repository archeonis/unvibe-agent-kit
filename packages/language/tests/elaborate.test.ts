import { parseLegacySpecification } from "../src/frontend/parse-legacy.ts";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { loadSpecification, SpecificationError } from "@archeonis/unvibe-language";

async function fixture(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-elaborate-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  async function load(source: string) {
    await writeFile(join(projectRoot, "main.uv"), source);
    return loadSpecification({ projectRoot, specification: "main.uv" });
  }
  return { load, projectRoot };
}

test("syntax alone accepts expressions that static elaboration rejects", async (t) => {
  const { load } = await fixture(t);
  for (const [body, message] of [
    ["term T:Int = 1 + true end term", /Arithmetic requires Int/],
    ["term T:Bool = 1 end term", /Expected Bool, got Int/],
    ["type T = 1 end type", /Expected Type, got Int/],
    ["term T:Int = 1 * false end term", /Expected Int, got Bool/],
    ["term T:String = \"abc\" ++ 3 end term", /Concatenation requires/],
    ["term T:Set(Int) = [1] union [2] end term", /Expected Set, got List/],
    ["term T:Set(Int) = keys(set[1]) end term", /Expected Map, got Set/],
    ["type T = product n:Int, value:n end product end type", /Expected Type, got Int/],
    ["predicate P = 1 and true end predicate", /Expected Predicate, got Int/],
    ["predicate P(b:Bool) = b end predicate", /Expected Predicate, got Bool/],
    ["predicate P = true end predicate term T:Bool = P end term", /Expected Bool, got Predicate/],
    ["predicate P = true end predicate term T:Int = let p=(P) in 1 end term", /Expected Term, got Predicate/],
    ["predicate P = true end predicate predicate Q = P = true end predicate", /Expected Term, got Predicate/],
    ["term F(x:Int):Int = x end term term T:Int = F() end term", /F expects 1 argument\(s\), got 0/],
    ["term F(x:Int):Int = x end term term T:Int = F(true) end term", /Expected Int, got Bool/],
    ["term F(x:Int):Int = x() end term", /Cannot call bound value x/],
    ["term T:Int = Missing(1) end term", /Unknown name \"Missing\"/],
    ["type T = Restricted(Int, true) end type", /requires a binder/],
    ["type T = Restricted(Int, (x,y) => true) end type", /binder expects 1 parameter/],
    ["type T = List(x => x) end type", /Binder argument is not allowed/],
    ["type T = sum A:Int end sum end type term V:T = A(1,2) end term", /A expects 1 argument/],
    ["type T = sum A:Int end sum end type predicate P(v:T) = tag(v)=Missing end predicate", /Unknown name \"Missing\"/],
    ["type T = sum A:Int end sum end type term V(v:T):Int = match v case Missing(x) then x end case end match end term", /Unknown sum tag Missing/],
    ["term F(n:Int,n:Bool):Int = 0 end term", /Duplicate parameter n/],
  ] as const) {
    const source = `module M\n  ${body}\nend module`;
    assert.doesNotThrow(() => parseLegacySpecification(source, "main.uv"));
    await assert.rejects(load(source), (cause: unknown) => {
      assert.ok(cause instanceof SpecificationError, body);
      assert.match(cause.message, message, body);
      assert.equal(cause.span.file, "main.uv");
      assert.equal(cause.span.start.line, 2);
      return true;
    });
  }
});

test("checks imported signatures and distinguishes a visible sum tag from its homonymous declaration", async (t) => {
  const { load, projectRoot } = await fixture(t);
  await writeFile(join(projectRoot, "provider.uv"), `module Provider
    provides Tag Choice F end provides
    type Tag(A:U₀,B:U₀) = A end type
    type Choice = sum Tag:Int end sum end type
    term F(n:Int):Int = n end term
    end module`);
  const header = 'import "./provider.uv" module M requires Provider.* end requires';
  const source = `${header}
    type Alias = Provider.Tag(Int, Bool) end type
    term V:Choice = Tag(F(3)) end term
    predicate P = tag(V)=Tag end predicate
    term B:Bool = if P then true else false end term
    type T = Map(Int, x => Literal(x)) end type
    type Dependent = product Domain:U₀, value:Domain end product end type
    term M(v:Choice):Bool = match v case Tag(x) then x=3 end case end match end term
    end module`;
  const spec = await load(source);
  const references = spec.references.filter(({ targetId }) => targetId === '["Provider","Tag"]');
  assert.ok(references.some(({ segments }) => segments.join(".") === "Provider.Tag"));
  // Ignore the contract's own reference to the exported declaration.
  assert.ok(references.filter(({ span }) => span.file === "main.uv").every(({ segments, span }) =>
    segments.length === 2 || span.start.line === 1));
  await assert.rejects(load(`${header} term T:Int = Provider.F(false) end term end module`), /Expected Int, got Bool/);
});
