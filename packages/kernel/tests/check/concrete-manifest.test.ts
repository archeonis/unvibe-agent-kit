import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildVerificationPlan } from "@archeonis/unvibe-verification";

test("retired concrete and model manifests are rejected before opening a subject", async (t) => {
  const root = await mkdtemp(join(tmpdir(),"uv-retired-manifest-"));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"spec"));
  await writeFile(join(root,"subject.mjs"), `
    import { writeFileSync } from "node:fs";
    writeFileSync("opened","yes");
    export default (n) => n;
  `);
  const entry = join(root,"spec/model.uv");
  const plan = () => buildVerificationPlan({projectRoot:root});
  await writeFile(entry,`module Fixture
    type Identity(n:Int):point Int = n end type
    refinement Check abstract operation Fixture.Identity end abstract concrete "./old.concrete.json" end refinement
  end module`);
  await assert.rejects(plan,/Expected a concrete Node artifact/u);
  await writeFile(entry,`module Fixture
    type Model:point Int = 0 end type
    refinement Check abstract safety Fixture.Model end abstract scope "./old.model.json" end refinement
  end module`);
  await assert.rejects(plan,/Expected «concrete»/u);
  await assert.rejects(stat(join(root,"opened")),{code:"ENOENT"});
});
