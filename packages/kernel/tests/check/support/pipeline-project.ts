import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext } from "node:test";
import { type Point } from "@archeonis/unvibe-language";
import { buildVerificationPlan, refinement, runVerifier, source, specification, type EvidenceBasis, type Verifier } from "@archeonis/unvibe-verification";
import { cliObserver } from "@archeonis/unvibe-verification/cli-observer";

export type Layout = Readonly<{ script: string; code: string; spec: string }>;
export type ProjectOptions = Readonly<{ specPath?: string; files?: Readonly<Record<string, string>> }>;

/** A project whose file layout, names and command-line grammar are chosen by the caller. */
export async function project(t: TestContext, { script, code, spec }: Layout, { specPath = "model.uv", files = {} }: ProjectOptions = {}) {
  const root = await mkdtemp(join(tmpdir(), "uv-pipeline-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "refinements"));
  await writeFile(join(root, "refinements/main.refinement.ts"), "export default {};");
  await mkdir(dirname(join(root, script)), { recursive: true });
  await writeFile(join(root, script), code);
  await cp(new URL("../../../../language/stdlib/", import.meta.url), join(root, "stdlib"), { recursive: true });
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  await mkdir(dirname(join(root, specPath)), { recursive: true });
  await writeFile(join(root, specPath), spec);
  const plan = (claim: string, verifier: Verifier, exportName?: string) => buildVerificationPlan({ projectRoot: root, loadBindings: async () => ({
    claim: refinement(specification(`../${specPath}`).claim(claim),
      source(`../${script}`, exportName === undefined ? undefined : { kind: "executable", export: exportName }), { verifiers: { check: verifier }, ...(requirement ?? {}) }),
  }) });
  let requirement: Readonly<{ require: readonly string[]; requireBasis: Readonly<Record<string, EvidenceBasis>> }> | undefined;
  const run = async (claim: string, verifier: Verifier, exportName?: string) => {
    const { obligations: [binding] } = await plan(claim, verifier, exportName);
    return runVerifier(binding, binding.verifiers[0], { projectRoot: root });
  };
  return { root, plan, run, edit: (text: string) => writeFile(join(root, specPath), text), write: (path: string, text: string) => writeFile(join(root, path), text),
    require: (basis: EvidenceBasis) => { requirement = { require: ["check"], requireBasis: { check: basis } }; } };
}

export const integer = (text: string) => BigInt(text.trim());

/** One observer implementation for every mode. `toArgs` is the project's own command-line grammar. */
export function observer(toArgs: (args: readonly Point[]) => readonly string[], seen: string[][] = [], id = "arithmetic") {
  return cliObserver({ id, version: "1", runtime: "node", async observe({ run }, args) {
    const result = await run({ args: [...toArgs(args)], tree: "paths" });
    // Every observation starts from fresh state: nothing written by an earlier run is visible.
    assert.deepEqual(result.before, []);
    seen.push([...toArgs(args)]);
    return integer(result.stdout);
  } });
}

export const a: Layout = {
  script: "apps/a/tools/double.mjs",
  code: `import { writeFileSync } from 'node:fs'; writeFileSync('state.txt', 'written');
const [operation, ...values] = process.argv.slice(2).map((value, index) => index ? BigInt(value) : value);
console.log(String(operation === 'double' ? values[0] + values[0] : operation === 'sum' ? values[0] + values[1] : 0n));`,
  spec: `module Pipeline
    type Double(n: Int): point Int = n + n end type
    type doubleInputs: point Set(Int) = set[1, 2, 3] end type
    type Sum(a: Int, b: Int): point Int = a + b end type
    type pairs: point Set(List(Int)) = set[[1, 2], [3, 4]] end type
    type Opaque(q: Quote(Int)): point Int = 0 end type
  end module`,
};
export const b: Layout = {
  script: "lib/arith/triple-cli.mjs",
  code: `const value = process.argv.find((item) => item.startsWith('value='));
console.log(String(BigInt(value.slice(6)) * 3n));`,
  spec: `module Triples
    type Triple(n: Int): point Int = n + n + n end type
    type samples: point Set(Int) = set[0, 5, 9] end type
  end module`,
};
export const doubling = (args: readonly Point[]) => ["double", String(args[0])];
export const tripling = (args: readonly Point[]) => [`value=${args[0]}`];

export const scaffolds = `module Scaffolds
  type kinds: point Set(String) = set["component", "connector", "composite-component", "composite-connector"] end type
  type Scaffold = product kind: Restricted(String, kind => kind in kinds), applicationDomain: Bool end product end type
  type cases: point Set(Scaffold) = collect set kind in kinds, applicationDomain in set[false, true]
    yield record kind: kind, applicationDomain: applicationDomain end record end collect end type
  type Directories(scaffold: Scaffold): point Int =
    (if scaffold.kind in set["composite-component", "composite-connector"] then 7 else 8) + (if scaffold.applicationDomain = true then 2 else 0) end type
end module`;
export const scaffoldCli: Layout = { script: "tools/scaffold.mjs", spec: scaffolds,
  code: `const [kind, flag] = process.argv.slice(2);
console.log(String((kind.startsWith('composite') ? 7 : 8) + (flag === '--application-domain' ? 2 : 0)));` };
export const scaffoldArgs = (args: readonly Point[]) => {
  const fields = (args[0] as unknown as { fields: Record<string, Point> }).fields;
  return [String(fields.kind), ...(fields.applicationDomain === true ? ["--application-domain"] : [])];
};


export const machine: Layout = { ...a, spec: `import "stdlib/behavior.uv"
  module Echo requires Behavior.ValidLTS end requires
    type Machine: point Behavior.ValidLTS(Quote(Int), Quote(String), Quote(Int), Quote(Int)) = record
      nodes: set[0], initial: set[0], terminal: set[0], labels: set["double"], inputLabels: set["double"],
      edges: set[1, 2, 3].map end record end type
  end module`.replace("set[1, 2, 3].map", `set[
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 1, output: 2 end record) end record,
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 2, output: 4 end record) end record,
        record source: 0, target: 0, observation: Variant("Visible", record label: "double", input: 3, output: 6 end record) end record
      ]`) };

