import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildVerificationPlan, executeVerificationPlan } from "@archeonis/unvibe-verification";

test("TypeScript cannot record a transient clean source in place of the prepared implementation", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-ts-consumed-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  const plugin = new URL("../../../plugin-typescript/",import.meta.url);
  const scope = join(root,"node_modules/@archeonis");
  await mkdir(scope,{recursive:true});
  await symlink(fileURLToPath(plugin),join(scope,"unvibe-plugin-typescript"),"dir");
  const require = createRequire(new URL("package.json",plugin));
  await symlink(dirname(require.resolve("typescript/package.json")),join(root,"node_modules/typescript"),"dir");
  await mkdir(join(root,"spec"));
  await writeFile(join(root,"unvibe.plugins.json"),'{"plugins":["@archeonis/unvibe-plugin-typescript"]}');
  await writeFile(join(root,"spec/static.uv"), `import Ast.* import StaticRules.*
module StaticChecks requires Ast.* StaticRules.* end requires
  type sources: point String = "value.ts" end type
  type Check(node: Ast.Node) = node.kind != "DebuggerStatement" end type
  type rules: point Set(StaticRules.Rule) = set[
    record id:"debugger",observation:"typescript.ast",predicate:"StaticChecks.Check",mode:"each" end record
  ] end type end module`);
  const source = join(root,"value.ts");
  await writeFile(source,"debugger; export {};");
  const plan = () => buildVerificationPlan({projectRoot:root});
  const [refuted] = await executeVerificationPlan({plan});
  assert.equal(refuted.result?.verdict,"refuted");
  const lock=join(root,"proof-obligations.lock");
  const saved=await readFile(lock);
  const original=fs.readFileSync;
  let substituted=0;
  const mock=t.mock.method(fs,"readFileSync",(...args: Parameters<typeof original>) => {
    if (args[0] === source) {
      substituted++;
      return Buffer.from("export {};");
    }
    return Reflect.apply(original,fs,args);
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(executeVerificationPlan({plan}),/Tracked inputs changed during verification/);
    assert.ok(substituted>0);
    assert.deepEqual(await readFile(lock),saved);
  } finally { mock.mock.restore(); syncBuiltinESMExports(); }
});
