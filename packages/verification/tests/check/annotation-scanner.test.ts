import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import * as api from "@archeonis/unvibe-verification";

// Contract: spec/check/obligations.uv, AdmitsAnnotationTag.
async function project(t: TestContext, files: Record<string, string>) {
  const projectRoot = await mkdtemp(join(tmpdir(), "unvibe-scan-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(projectRoot, path)), { recursive: true });
    await writeFile(join(projectRoot, path), text);
  }
  return projectRoot;
}

const lines = (...parts: string[]) => parts.join("\n");

test("annotations are read only from real comments and attach to the following test call", async (t) => {
  const projectRoot = await project(t, {
    "src/add.ts": 'import { one } from "./util.js"; export const add = one;',
    "src/util.ts": "export const one = 1;",
    "src/side.ts": "export {};",
    "src/unrelated.ts": "export {};",
    "tests/a.test.ts": lines(
      'import { test } from "node:test";',
      'import { add } from "../src/add.ts";',
      'import "../src/side.ts";',
      'import external from "left-pad";',
      'const text = "/** @unvibe-verifies Fake.InString */";',
      "const regex = /\\/\\*\\* @unvibe-verifies Fake.InRegex \\*\\//;",
      "const quoted = `/** @unvibe-verifies Fake.InTemplate */ ${ \"/** @unvibe-verifies Fake.Nested */\" }`;",
      "const division = 4 / 2 / 1; /* not javadoc @unvibe-verifies Fake.Plain */",
      "/**",
      " * @unvibe-verifies Accounts.Deposit",
      " * @unvibe-observes the balance after",
      " *   a deposit",
      " */",
      'test("deposits \\"twice\\"", () => {});',
      'for (const kind of ["a"]) {',
      "  /** @unvibe-verifies Accounts.Open */",
      "  test(`opens ${kind} account (${kind.length})`, () => {});",
      "}",
      "/**",
      " * @unvibe-verifies Accounts.Balance",
      " * @unvibe-subject src/add.ts",
      " */",
      "it(`plain template`, () => {});",
    ),
  });
  const annotations = await api.scanVerificationAnnotations({ projectRoot, files: ["tests/**/*.test.ts"] });
  assert.equal(annotations.length, 3);
  const [deposit, open, balance] = annotations;
  assert.deepEqual([deposit.name, deposit.verifies, deposit.observes], ['deposits "twice"', ["Accounts.Deposit"], "the balance after a deposit"]);
  assert.deepEqual(deposit.subject, ["src/add.ts", "src/side.ts", "src/util.ts"]);
  assert.equal(open.pattern, "opens .+ account \\(.+\\)");
  assert.equal(new RegExp(`^(?:${open.pattern})$`).test("opens a account (1)"), true);
  assert.deepEqual([balance.name, balance.verifies, balance.subject], ["plain template", ["Accounts.Balance"], ["src/add.ts"]]);
  assert.deepEqual(await api.scanVerificationAnnotations({ projectRoot, files: ["tests/none/**/*.test.ts"] }), []);
});

test("malformed or misplaced annotations fail closed", async (t) => {
  const scan = async (source: string) => {
    const projectRoot = await project(t, { "tests/x.test.ts": source });
    return api.scanVerificationAnnotations({ projectRoot, files: ["tests/x.test.ts"] });
  };
  await assert.rejects(scan('/** @unvibe-verifies A.b */\nconst x = 1;'), /must directly precede test/);
  await assert.rejects(scan('/** @unvibe-verifies A.b */\ntest.skip("x", () => {});'), /must directly precede test/);
  await assert.rejects(scan('/** @unvibe-verifys A.b */\ntest("x", () => {});'), /unknown annotation @unvibe-verifys/);
  await assert.rejects(scan('/** @unvibe-verifies */\ntest("x", () => {});'), /needs a value/);
  await assert.rejects(scan('/** @unvibe-verifies A.b C.d */\ntest("x", () => {});'), /single token/);
  await assert.rejects(scan('/** @unvibe-observes only text */\ntest("x", () => {});'), /needs @unvibe-verifies/);
  await assert.rejects(scan('/** @unvibe-verifies A.b */\ntest(name, () => {});'), /string or template literal/);
  await assert.rejects(scan('/** @unvibe-verifies A.b */\ntest("x", () => {});\n/** @unvibe-verifies A.c */\ntest("x", () => {});'), /duplicate annotation/);
  assert.deepEqual(await scan('/** ordinary documentation @param x */\ntest("x", () => {});'), []);
});
