import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const stdlibClaimCases = [
    ["Collection","UniqueList","[0,1] belongs to Collection.UniqueList(Quote(Int))","[1,1] belongs to Collection.UniqueList(Quote(Int))"],
    ["Strings","Prefix",'Strings.Prefix("ab","abc")','Strings.Prefix("ac","abc")'],
    ["Relation","Total","Relation.Total(Quote(Int),Quote(Int),set[0,1],set[record first:0,second:1 end record,record first:1,second:0 end record])",
      "Relation.Total(Quote(Int),Quote(Int),set[0,1],set[record first:0,second:1 end record])"],
    ["Graph","Acyclic","Graph.Acyclic(Quote(Int),record nodes:set[0,1],edges:set[record first:0,second:1 end record] end record)",
      "Graph.Acyclic(Quote(Int),record nodes:set[0,1],edges:set[record first:0,second:1 end record,record first:1,second:0 end record] end record)"],
    ["Refinement","Witnesses","Refinement.Witnesses(Quote(Int),Quote(Int),set[0,1],set[10,11],set[record first:10,second:0 end record,record first:11,second:1 end record])",
      "Refinement.Witnesses(Quote(Int),Quote(Int),set[0,1],set[10,11],set[record first:10,second:0 end record])"],
  ];

export function runStdlibClaimScenario(root, verify, claim) {
  mkdirSync(join(root,"spec"),{recursive:true});
  const declarations = stdlibClaimCases.filter(([module,name]) => !claim || claim === module+"."+name);
  assert.ok(declarations.length,"Missing direct stdlib claim");
  for (const [module,name,good,bad] of declarations) {
    const source = `import ${module}.*
module ${name} requires ${module}.* end requires
  type Good = ${good} end type
  type Bad = ${bad} end type
  refinement CheckGood abstract truth ${name}.Good end abstract end refinement
  refinement CheckBad abstract truth ${name}.Bad end abstract end refinement
end module`;
    writeFileSync(join(root,"spec",name+".uv"),source);
  }
  writeFileSync(join(root,"spec/unknown.uv"),`module Unknown
    type Missing = (map 0->1 end map[2])=1 end type
    refinement Check abstract truth Unknown.Missing end abstract end refinement
  end module`);
  const result = verify();
  assert.ifError(result.error);
  assert.equal(result.status,1,result.stderr+result.stdout);
  const report = JSON.parse(result.stdout);
  assert.ok(report.obligations,result.stdout+result.stderr);
  for (const {key,checks:[check]} of report.obligations) {
    assert.equal(check.selection.key,"semantic");
    assert.equal(check.result.basis,"selected-specification");
    assert.equal(check.result.verdict,key.endsWith(".CheckGood") ? "passed" : key.endsWith(".CheckBad") ? "refuted" : "inconclusive");
  }
  assert.equal(report.obligations.length,declarations.length*2+1);
}
