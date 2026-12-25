import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { check, CheckError, readSpecificationFingerprint, type CheckDefinition } from "@archeonis/unvibe-verification";

const source = "module Example type Point : point Int = 1 end type end module";

test("explicit standalone checks reject stale or obsolete specification fingerprints", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-binding-"));
  t.after(() => rm(projectRoot, {recursive:true,force:true}));
  const file = join(projectRoot, "main.uv");
  await writeFile(file, source);
  const definition: CheckDefinition = {projectRoot,specification:"main.uv",target:["Example","Point"],method:"consistency",oracle:"independent-model",scope:{}};
  const reviewedSpecificationFingerprint = await readSpecificationFingerprint(definition);
  assert.match(reviewedSpecificationFingerprint, /^unvibe-source-v2:[0-9a-f]{64}$/);
  let runs = 0;
  const callback = () => { runs++; };
  await check({...definition,reviewedSpecificationFingerprint},callback);
  await assert.rejects(check({...definition,reviewedSpecificationFingerprint:reviewedSpecificationFingerprint.replace("-v2:","-v1:")},callback),
    (error) => error instanceof CheckError && error.failure.stage === "definition");
  await writeFile(file, source.replace("= 1","= 2"));
  await assert.rejects(check({...definition,reviewedSpecificationFingerprint},callback),CheckError);
  assert.equal(runs,1);
});
