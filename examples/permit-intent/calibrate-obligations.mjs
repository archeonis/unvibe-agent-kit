import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { compileDeclaration, findDeclaration, loadModel } from "../../packages/language/dist/index.js";
import { verify } from "../../packages/kernel/dist/index.js";

const project = dirname(fileURLToPath(import.meta.url));
const {cases} = JSON.parse(await readFile(join(project,"cases.json"),"utf8"));
const temporary = await mkdtemp(join(tmpdir(),"uv-calibrate-obligations-"));
try {
  const rows = [];
  for (const [index,item] of cases.entries()) {
    const start = performance.now();
    const original = join(project,item.root);
    const baseline = await loadModel({projectRoot:original,specification:item.entry});
    assert.equal(baseline.status,"loaded");
    const id = findDeclaration(baseline.model.specification,item.declaration,item.entry).id;
    const declaration = compileDeclaration(baseline.model.specification,id);
    assert.equal(declaration.kind,"formed");
    assert.equal(item.args.length,declaration.parameters.length);
    const fields = declaration.parameters.map(({name,sort},position)=>({
      name,sort,value:JSON.stringify(item.args[position]),
    }));
    assert.ok(fields.every(({sort})=>["Int","String","Bool"].includes(sort)));
    const shape = fields.map(({name,sort})=>`${name}:${sort}`).join(",");
    const record = fields.map(({name,value})=>`${name}:${value}`).join(",");
    const [module,operation] = item.declaration.split(".");
    const source = await readFile(join(original,item.entry),"utf8");
    const overlay = source.replace(/\n +refinement\b[\s\S]*?end refinement/gu,"").replace(/end module\s*$/u,`
      type CalibrationCases:point Set(product ${shape} end product) =
        set[record ${record} end record] end type
      end module`);
    const root = join(temporary,String(index));
    await mkdir(dirname(join(root,item.entry)),{recursive:true});
    await writeFile(join(root,item.entry),overlay);
    const linked = [module,operation];
    await writeFile(join(root,"intent.json"),JSON.stringify({version:1,decisions:[{
      id:item.id,state:"delegated",source:relative(project,join(original,item.entry)),
      note:"Evaluate only the contract domain and return type on the pinned public scenario",
      links:[{entry:item.entry,declaration:linked}],
    }]}));
    await writeFile(join(root,"obligation-surfaces.json"),JSON.stringify({version:1,waivers:[],surfaces:[{
      id:"case",decision:item.id,kind:"operation",entry:item.entry,declaration:linked,
      scope:{complete:true,population:[module,"CalibrationCases"],workLimit:100},
    }]}));
    const verifyCase = ()=>verify({projectRoot:root,changed:true,
      obligations:["non-vacuity","constructivity"].map(judgment=>`${item.id}:case:${judgment}`)});
    const prepared = performance.now();
    const result = await verifyCase();
    const checked = performance.now();
    const repeat = await verifyCase();
    const reused = performance.now();
    const checks = result.obligations.map(({checks})=>checks[0]);
    const repeated = repeat.obligations.map(({checks})=>checks[0]);
    const admission = checks.find(({key})=>key === "non-vacuity");
    const construction = checks.find(({key})=>key === "constructivity");
    const admitted = admission?.freshness === "current" && admission.result?.verdict === "passed" &&
      typeof admission.result.detail?.point === "string";
    const computed = construction?.freshness === "current" && construction.execution === "ran" &&
      (construction.result?.verdict === "passed" ||
        ["undefined-result","inadmissible-result"].includes(construction.result?.detail?.diagnostic));
    rows.push({id:item.id,contractChecks:checks.length,
      findings:checks.filter(({result})=>result.verdict === "refuted").length,
      open:checks.filter(({result})=>result.verdict !== "refuted" && result.verdict !== "passed").length,
      admittedResultChecks:Number(admitted && computed),
      skippedOnRepeat:repeated.filter(({execution})=>execution === "reused").length,
      setupMs:Math.round(prepared-start),verificationMs:Math.round(checked-prepared),reuseMs:Math.round(reused-checked),
    });
  }
  const metrics = Object.keys(rows[0]).filter(key=>key !== "id");
  const totals = Object.fromEntries(metrics.map(key=>[key,rows.reduce((sum,row)=>sum+row[key],0)]));
  console.log(JSON.stringify({version:1,node:process.version,budget:{workLimitPerCheck:100},totals,rows},null,2));
} finally {
  await rm(temporary,{recursive:true,force:true});
}
