import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { challenge, compileDeclaration, type ChallengeOptions } from "@archeonis/unvibe-verification";

const source = (body: string) => `module Limits type Size = ${body} end type end module`;
const original = source("Restricted(Int, x => x < 5)");
async function fixture(t: TestContext) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-challenge-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const write = (file: string, text: string) => writeFile(join(projectRoot, file), text);
  await write("base.uv", original);
  const definition = { projectRoot, specification: "base.uv", target: ["Limits", "Size"] };
  const options = {
    alternate: { replaces: "base.uv", file: "alternate.uv" },
    expected: () => false, // independently reviewed expectation at the supplied boundary
    project: ({ spec, target }) => {
      const oracle = compileDeclaration(spec, target.id);
      if (oracle.kind !== "formed") throw new Error(oracle.reason);
      const result = oracle.member([], 5n);
      if (result.kind !== "membership") throw new Error(result.reason);
      return result.member;
    },
  } satisfies ChallengeOptions;
  return { write, definition, options };
}

test("explicit challenge distinguishes the off-by-one alternate but not one surviving the scope", async (t) => {
  const { write, definition, options } = await fixture(t);
  const compared = { kind: "compared", entry: "base.uv", targetId: '["Limits","Size"]' };
  await write("alternate.uv", source("Restricted(Int, x => x <= 5)"));
  assert.deepEqual(await challenge(definition, options), {
    ...compared, changed: true, baselineMatches: true, alternateMatches: false, distinguishes: true,
  });
  assert.deepEqual(await challenge(definition, { ...options, expected: () => true }), {
    ...compared, changed: true, baselineMatches: false, alternateMatches: true, distinguishes: false,
  });
  await write("alternate.uv", source("Restricted(Int, x => x < 4)"));
  assert.deepEqual(await challenge(definition, options), {
    ...compared, changed: false, baselineMatches: true, alternateMatches: true, distinguishes: false,
  });
  assert.equal(await readFile(join(definition.projectRoot, "base.uv"), "utf8"), original);
});

test("invalid candidates and observation failures cannot become discrimination evidence", async (t) => {
  const { write, definition, options } = await fixture(t);
  const diagnostic = (result: Awaited<ReturnType<typeof challenge>>) => "stage" in result ? [result.kind, result.stage] : [result.kind];
  const neverProject = { ...options, project: () => assert.fail("projection ran before setup completed") };
  await write("alternate.uv", "module Broken");
  assert.deepEqual(diagnostic(await challenge({ ...definition, specification: [] }, neverProject)), ["setup-error", "baseline"]);
  assert.deepEqual(diagnostic(await challenge(definition, neverProject)), ["setup-error", "alternate"]);
  const noAlternate = Reflect.apply(challenge, undefined, [definition, { ...neverProject, alternate: undefined }]);
  assert.deepEqual(diagnostic(await noAlternate), ["setup-error", "alternate"]);
  await write("alternate.uv", "module Limits type Size: point Int = 4 end type end module");
  assert.deepEqual(diagnostic(await challenge(definition, neverProject)), ["setup-error", "comparability"]);
  await write("alternate.uv", source("recursive X . Restricted(List(X), xs => Unit)"));
  assert.deepEqual(diagnostic(await challenge(definition, options)), ["observation-error", "alternate"]);
  const cause = new Error("cannot derive expected");
  assert.deepEqual(await challenge(definition, { ...options, expected: () => { throw cause; } }), { kind: "observation-error", stage: "expected", cause });
  assert.deepEqual(await challenge(definition, { ...options, project: () => { throw cause; } }), { kind: "observation-error", stage: "baseline", cause });
});
