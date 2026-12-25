import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { compileDeclaration, loadSpecification, setPoint } from "@archeonis/unvibe-language";

const fixture = `module Reference
  type PointAt(i:Int):point Int = [0,1][i] end type
  type Observe(i:Int) = [0,1][i]=1 end type
  type Conjoin(a:Int,b:Int) = Observe(a) and Observe(b) end type
  type Disjoin(a:Int,b:Int) = Observe(a) or Observe(b) end type
  type Implies(a:Int,b:Int) = Observe(a) implies Observe(b) end type
  type Equivalent(a:Int,b:Int) = Observe(a) iff Observe(b) end type
  type Negated(a:Int) = not Observe(a) end type
  type Member(x:Int) = x belongs to Restricted(Int,n=>n>=0) end type
  type UnknownMember = [0,1][2] belongs to Restricted(Int,n=>n>=0) end type
  type Positive = Restricted(Int,n=>n>=1) end type
  type Nonnegative = Restricted(Int,n=>n>=0) end type
  type Partial = Restricted(Int,n=>[0,1][n]=0) end type
  type Included : Nonnegative = Positive end type
  type Excluded : Positive = Nonnegative end type
  type Open : Int = Partial end type
  type Mixed : Positive = Partial end type
end module`;

export async function auditLeanReference(root,toolchain) {
  const specification = "reference.uv";
  await writeFile(join(root,specification),fixture);
  const model = await loadSpecification({projectRoot:root,specification});
  const declarations = new Map();
  function formed(name) {
    if (!declarations.has(name)) {
      const result = compileDeclaration(model,JSON.stringify(["Reference",name]),undefined,
        {carrier:setPoint([-1n,0n,1n]),provenance:"authored integer fixture",completeness:"complete"});
      assert.equal(result.kind,"formed");
      declarations.set(name,result);
    }
    return declarations.get(name);
  }
  const truth = (name,args=[])=>{
    const result = formed(name).truth(args.map(BigInt));
    if (result.kind === "undefined") return "2";
    assert.equal(result.kind,"truth");
    return result.value ? "1" : "0";
  };
  const expected = [];
  const checked = [];
  function sample(expr,value) {
    checked.push(`#eval ${expr}`);
    expected.push(value);
  }
  for (let a=0;a<3;a++) {
    const point = formed("PointAt").point([BigInt(a)]);
    sample(`([0,1] : List Int)[${a}]?`,point.kind === "undefined" ? "none" : "some "+point.value);
    sample(`(observe ${a}).code`,truth("Observe",[a]));
    sample(`(observe ${a}).neg.code`,truth("Negated",[a]));
    for (let b=0;b<3;b++) for (const [declaration,operation] of [
      ["Conjoin","and"],["Disjoin","or"],["Implies","implies"],["Equivalent","iff"],
    ]) {
      sample(`((observe ${a}).${operation} (observe ${b})).code`,truth(declaration,[a,b]));
    }
  }
  for (const n of [-1,0,1]) {
    sample(`(member nonnegative (some (${n}))).code`,truth("Member",[n]));
  }
  sample("(member nonnegative none).code",truth("UnknownMember"));
  function inclusion(name) {
    const result = formed(name).verifyAnnotation([]);
    if (result.kind === "incomplete" || result.kind === "undefined") return "2";
    assert.equal(result.kind,"contract");
    return result.satisfied ? "1" : "0";
  }
  sample("(included [-1,0,1] positive nonnegative).code",inclusion("Included"));
  sample("(included [-1,0,1] nonnegative positive).code",inclusion("Excluded"));
  sample("(included [-1,0,1] partialDomain (fun _ => .yes)).code",inclusion("Open"));
  sample("(included [-1,0,1] partialDomain positive).code",inclusion("Mixed"));
  assert.deepEqual(expected.slice(-5),["2","1","0","2","0"]);
  if (!toolchain) return {mode:"native-fixture",observations:expected.length};
  const source = await readFile(new URL("../plugins/builtin/lean/reference.lean",import.meta.url),"utf8");
  const checkFile = join(root,"Differential.lean");
  await writeFile(checkFile,source+`
open UnvibeReference
def observe (i : Nat) : Truth := pointEq ([0,1] : List Int)[i]? (some 1)
def nonnegative (n : Int) : Truth := truth (decide (n ≥ 0))
def positive (n : Int) : Truth := truth (decide (n ≥ 1))
def partialDomain (n : Int) : Truth :=
  if n < 0 then .unknown else pointEq ([0,1] : List Int)[n.toNat]? (some 0)
`+checked.join("\n")+"\n");
  const actual = execFileSync(join(toolchain,"bin","lean"),[checkFile],{cwd:root,encoding:"utf8",timeout:30_000});
  assert.deepEqual(actual.trim().split("\n"),expected);
  return {mode:"lean-checked",observations:expected.length};
}
