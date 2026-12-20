import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createV8PointOracle, OracleError } from "@archeonis/unvibe-check";

test("the v8 oracle checks membership and exact point equality independently of code", async (t) => {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-v8-oracle-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  await writeFile(join(projectRoot, "model.uv8"), `module Model
    type Above(n:Int) = Restricted(Int, x => x > n) end type
    type Next(n:Int):Above(n) = n + 1 end type
    type Broken(n:Int):Above(n) = n end type
    type Data = 1 end type
    type Unsupported : Int = El(Quote(Int)) end type
  end module`);
  const derive = (name: string) => createV8PointOracle({ projectRoot, specification: "model.uv8", declaration: ["Model", name] });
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
  await assert.rejects(derive("Data"), /requires an explicit point contract/);
  await assert.rejects(derive("Unsupported"), /unsupported/);
});
