import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import {
  AmbiguousDeclarationError, DeclarationNotFoundError, findDeclaration, loadSpecification, selectDeclaration,
  SpecificationError, SpecificationSyntaxError, type Specification,
} from "../src/index.ts";

async function project(t: TestContext, files: Record<string, string>) {
  const root = await mkdtemp(join(tmpdir(), "unvibe-link-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  for (const [file, text] of Object.entries(files)) {
    const path = join(root, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  }
  return root;
}

const module = (body: string) => `module M\n${body}\nend module\n`;
const provider = `module Lib type Public int end type type Private bool end type provides Public end provides end module\n`;
const member = (name: string, type = "int") => `type ${name} ${type} end type`;
const constraint = (name: string) => `constraint ${name} variables end variables equation true end equation end constraint`;
const refs = (spec: Specification, ...segments: string[]) => spec.references
  .filter((ref) => JSON.stringify(ref.segments) === JSON.stringify(segments)).map(({ targetId }) => targetId);

async function load(t: TestContext, source: string) {
  return loadSpecification({ projectRoot: await project(t, { "main.unvibe": source }), specification: "main.unvibe" });
}

function linkingError(file: string, message: RegExp, syntax = false) {
  return (error: unknown) => {
    assert.ok(error instanceof SpecificationError);
    assert.equal(error instanceof SpecificationSyntaxError, syntax);
    assert.equal(error.span.file, file);
    assert.ok(error.span.start.line >= 1 && error.span.start.column >= 1);
    assert.match(error.message, message);
    return true;
  };
}

test("linking does not establish satisfiability or refinement correctness", async (t) => {
  const spec = await load(t, module(`
    type Impossible int where self < 0 and self >= 0 end type
    type Abstract literal 0 end type
    type Concrete literal 1 end type
    refinement Broken abstract: Abstract concrete: Concrete
      abstraction concrete end abstraction
    end refinement`));
  // No integer satisfies Impossible, and the proposed identity abstraction maps
  // the admitted concrete value 1 outside the abstract domain {0}.
  assert.equal(findDeclaration(spec, "Impossible").kind, "type");
  assert.equal(findDeclaration(spec, "Broken").kind, "refinement");
  assert.deepEqual(refs(spec, "Abstract"), ['["M","Abstract"]']);
  assert.deepEqual(refs(spec, "Concrete"), ['["M","Concrete"]']);
});

test("loads a mapped wildcard source once and expands exactly the public contract", async (t) => {
  const projectRoot = await project(t, {
    "spec/main.unvibe": `import "\\u004cib".* import "../vendor.unvibe" ${module(`
      requires Lib.* Lib.Public end requires
      type T Lib.Public satisfies Lib.Budget end type
    `)}`,
    "vendor.unvibe": `module Lib ${member("Public")} ${member("Hidden")} ${constraint("Budget")}
      provides Public Budget end provides end module module Sibling end module`,
  });
  const spec = await loadSpecification({ projectRoot, specification: "spec/main.unvibe", moduleSources: new Map([["Lib", "vendor.unvibe"]]) });
  assert.deepEqual(spec.files.map(({ path }) => path), ["spec/main.unvibe", "vendor.unvibe"]);
  assert.deepEqual(spec.files[0].imports.map(({ file }) => file), ["vendor.unvibe", "vendor.unvibe"]);
  assert.ok(spec.symbols.some(({ id }) => id === '["Sibling"]'));
  assert.deepEqual(spec.contracts[0].requires.map(({ targetId }) => targetId).sort(), ['["Lib","Budget"]', '["Lib","Public"]']);
  assert.deepEqual(spec.satisfactionObligations.map(({ subjectId, constraintId }) => [subjectId, constraintId]), [['["M","T"]', '["Lib","Budget"]']]);
  assert.deepEqual(refs(spec, "Lib", "Budget"), ['["Lib","Budget"]']);
});

test("resolves unmapped wildcard imports from explicitly loaded files regardless of order", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": `import Lib.* ${module("requires Lib.* end requires type T Lib.Public end type")}`,
    "lib.unvibe": provider,
  });
  const spec = await loadSpecification({ projectRoot, specification: ["main.unvibe", "lib.unvibe"] });
  assert.equal(spec.files[0].imports[0].file, "lib.unvibe");
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.unvibe" }), linkingError("main.unvibe", /Unknown wildcard import module/));
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.unvibe", moduleSources: new Map([["Lib", "main.unvibe"]]) }),
    linkingError("main.unvibe", /does not declare module/));
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.unvibe", moduleSources: new Map([["Lib", "../lib.unvibe"]]) }),
    linkingError("main.unvibe", /escapes project root/));
});

test("rejects an ambiguous wildcard import among selected sources", async (t) => {
  const specification = ["main.unvibe", "first.unvibe", "second.unvibe"];
  const projectRoot = await project(t, { "main.unvibe": "import Lib.*", "first.unvibe": provider, "second.unvibe": 'module "Lib" end module' });
  await assert.rejects(loadSpecification({ projectRoot, specification }), linkingError("main.unvibe", /Ambiguous wildcard import module/));
});

test("a wildcard import does not independently grant visibility", async (t) => {
  const projectRoot = await project(t, { "main.unvibe": `import Lib.* ${module("type T Lib.Public end type")}`, "lib.unvibe": provider });
  await assert.rejects(loadSpecification({ projectRoot, specification: "main.unvibe", moduleSources: new Map([["Lib", "lib.unvibe"]]) }),
    linkingError("main.unvibe", /Missing explicit requires/));
});

test("empty wildcard expansion adds no dependency, and quoted star is a literal symbol", async (t) => {
  const spec = await load(t, `module Empty requires M.* end requires end module
    module Lib ${member('"*"')} ${member("Other")} provides "*" Other end provides end module
    ${module('requires Empty.* Lib."*" end requires type T Lib."*" end type provides T end provides')}`);
  assert.deepEqual(spec.contracts.map(({ requires }) => requires.map(({ targetId }) => targetId)), [['["M","T"]'], [], ['["Lib","*"]']]);
});

test("links repeatable module and member attachments without inheriting obligations", async (t) => {
  const spec = await load(t, `external module Vendor
    ${constraint("Budget")} satisfies Budget
    ${constraint("Reliability")} satisfies Reliability
    predicate Ready() true satisfies Reliability satisfies Budget end predicate
    type Unattached int end type
    adapter: "opaque:v1" end external module`);
  assert.deepEqual(spec.satisfactionObligations.map(({ subjectId, constraintId }) => [subjectId, constraintId]), [
    ['["Vendor"]', '["Vendor","Budget"]'], ['["Vendor"]', '["Vendor","Reliability"]'],
    ['["Vendor","Ready"]', '["Vendor","Reliability"]'], ['["Vendor","Ready"]', '["Vendor","Budget"]'],
  ]);
  const declarations = new Map(spec.files.flatMap(({ declarations }) => declarations.map((item) => [item.id, item] as const)));
  assert.deepEqual(spec.satisfactionObligations.map(({ subjectId, constraintId, span }) => [
    span.file, span.start.line, declarations.get(subjectId)?.kind, declarations.get(constraintId)?.kind,
    declarations.get(constraintId)?.syntax.span.start.line,
  ]), [
    ["main.unvibe", 2, "externalModule", "constraint", 2],
    ["main.unvibe", 3, "externalModule", "constraint", 3],
    ["main.unvibe", 4, "predicate", "constraint", 3],
    ["main.unvibe", 4, "predicate", "constraint", 2],
  ]);
});

for (const [body, error] of [
  ['requires Lib.* "Lib".* end requires', /Duplicate wildcard require/],
  ["requires M.* end requires", /cannot require its own declaration/],
  ["requires Missing.* end requires", /Unknown required module/],
  ["requires Lib.* end requires type T Lib.Private end type", /is private/],
  ["satisfies Missing", /Unknown declaration/],
  ["type T int end type satisfies T", /Expected constraint reference/],
  [`${constraint("C")} satisfies C satisfies "C"`, /Duplicate satisfaction attachment/],
  [`${constraint("C")} type T int satisfies C end type provides T end provides`, /depends on private declaration/],
] as const) {
  test(`rejects invalid v6.25 model: ${body}`, async (t) => {
    await assert.rejects(load(t, provider + module(body)), linkingError("main.unvibe", error));
  });
}

test("rejects dependency cycles introduced by wildcard expansion", async (t) => {
  const lib = provider.replace("module Lib", "module Lib requires M.* end requires");
  await assert.rejects(load(t, lib + module("requires Lib.* end requires type T int end type provides T end provides")),
    linkingError("main.unvibe", /Module dependency cycle/));
});

for (const name of ["v624-section3-modules", "v624-section15-account", "v624-section15-validation"]) {
  test(`links normative fixture ${name}`, async () => {
    const spec = await loadSpecification({ projectRoot: join(import.meta.dirname, "../fixtures"), specification: `${name}.unvibe` });
    assert.ok(spec.contracts.every(({ provides }) => provides.length));
    assert.ok(spec.references.every(({ targetId }) => spec.symbols.some(({ id }) => id === targetId)));
  });
}

test("explicit external contracts link across relative, transitive, repeated, aliased and cyclic file imports", async (t) => {
  const projectRoot = await project(t, {
    "spec/main.unvibe": `import "./sub/bridge.unvibe"\nimport "./sub/../alias.unvibe"\nimport "./sub/bridge.unvibe"\n${module(`requires Vendor.Public end requires ${member("Mine", "Vendor.Public")} provides Mine end provides`)}`,
    "spec/sub/bridge.unvibe": 'import "../data/vendor.unvibe"\nimport "../main.unvibe"',
    "spec/data/vendor.unvibe": `external module Vendor ${member("Public")} ${member("Hidden")} provides Public end provides adapter: "opaque:v1" end external module`,
  });
  await symlink("data/vendor.unvibe", join(projectRoot, "spec/alias.unvibe"));
  const spec = await loadSpecification({ projectRoot, specification: "spec/main.unvibe" });
  assert.deepEqual(spec.files.map(({ path }) => path), ["spec/main.unvibe", "spec/sub/bridge.unvibe", "spec/data/vendor.unvibe"]);
  assert.deepEqual(spec.files[0].imports.map(({ file }) => file), ["spec/sub/bridge.unvibe", "spec/data/vendor.unvibe", "spec/sub/bridge.unvibe"]);
  const [consumer, vendor] = spec.contracts;
  assert.equal(consumer.moduleId, '["M"]');
  assert.deepEqual(consumer.requires.map(({ segments }) => segments), [["Vendor", "Public"]]);
  assert.equal(consumer.provides[0].targetId, '["M","Mine"]');
  assert.equal(vendor.provides[0].targetId, '["Vendor","Public"]');
  assert.deepEqual(refs(spec, "Vendor", "Public"), [vendor.provides[0].targetId, vendor.provides[0].targetId]);
  const wrapper = spec.files[2].declarations[0];
  assert.equal(wrapper.kind, "externalModule");
  assert.equal(wrapper.adapter, "opaque:v1");
  assert.equal(findDeclaration(spec, "Vendor.Public").id, vendor.provides[0].targetId);
  assert.throws(() => findDeclaration(spec, '["Vendor","Hidden"]'), DeclarationNotFoundError);
  assert.deepEqual(JSON.parse(JSON.stringify(spec)), spec);
});

test("imports merge one program, so an imported module can explicitly require a root-owned public member", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": `import "child.unvibe"\n${provider}`,
    "child.unvibe": module(`requires Lib.Public end requires ${member("T", "Lib.Public")}`),
  });
  const spec = await loadSpecification({ projectRoot, specification: "main.unvibe" });
  assert.equal(findDeclaration(spec, "Lib.Public", "child.unvibe").id, '["Lib","Public"]');
  assert.throws(() => findDeclaration(spec, "M.T"), DeclarationNotFoundError);
});

test("decoded dots stay within their own segments and host lookup does not bypass permission", async (t) => {
  const spec = await load(t, `module "A.B" ${member('"C.D"')} ${member("Other")} provides "C.D" Other end provides end module
    ${module(`requires "A.B"."C.D" end requires ${member("Local", '"A.B"."C.D"')} ${member('"A.B"')} ${member("Same")} ${member('"pick"')}`)}
    module Other ${member("Same")} end module`);
  assert.deepEqual(refs(spec, "A.B", "C.D"), ['["A.B","C.D"]', '["A.B","C.D"]']);
  assert.equal(findDeclaration(spec, ["A.B", "C.D"]).id, '["A.B","C.D"]');
  assert.equal(findDeclaration(spec, "A.B").id, '["M","A.B"]');
  assert.equal(findDeclaration(spec, "Local").id, '["M","Local"]');
  assert.equal(findDeclaration(spec, "M.pick").id, '["M","pick"]');
  assert.equal(findDeclaration(spec, '["M","Local"]').id, '["M","Local"]');
  assert.throws(() => findDeclaration(spec, "Same"), AmbiguousDeclarationError);
  assert.throws(() => findDeclaration(spec, "A.B.C.D"), DeclarationNotFoundError);
  assert.throws(() => findDeclaration(spec, ["M", "Local"], "missing.unvibe"), (error) =>
    error instanceof SpecificationError && !(error instanceof DeclarationNotFoundError));
});

test("host can see only entry-owned members and exactly required public contracts in its file context", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": `import "lib.unvibe"\n${module(`requires Lib.Public end requires ${member("Local")}`)}`,
    "lib.unvibe": provider.replace("provides Public", `${member("Ambient")} provides Public Ambient`),
  });
  const spec = await loadSpecification({ projectRoot, specification: "main.unvibe" });
  for (const target of ["Public", "Lib.Private", '["Lib","Private"]', "Lib.Ambient", '["Lib","Ambient"]']) {
    assert.throws(() => findDeclaration(spec, target), DeclarationNotFoundError);
  }
  assert.equal(findDeclaration(spec, '["Lib","Public"]').id, '["Lib","Public"]');
  assert.equal(findDeclaration(spec, "Private", "lib.unvibe").id, '["Lib","Private"]');
});

test("multiple roots share canonical identities but not their private import closures", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": `import "shared.unvibe"\n${provider}`,
    "other.unvibe": `import "shared.unvibe"\nmodule Other end module`,
    "shared.unvibe": module(`requires Lib.Public end requires ${member("T", "Lib.Public")}`),
  });
  await loadSpecification({ projectRoot, specification: "main.unvibe" });
  await assert.rejects(loadSpecification({ projectRoot, specification: ["main.unvibe", "other.unvibe"] }), linkingError("shared.unvibe", /Unknown declaration/));
  await writeFile(join(projectRoot, "other.unvibe"), 'import "main.unvibe"\nmodule Other end module');
  const spec = await loadSpecification({ projectRoot, specification: ["main.unvibe", "other.unvibe", "./main.unvibe"] });
  assert.deepEqual(spec.entries, ["main.unvibe", "other.unvibe"]);
  assert.equal(spec.entry, "main.unvibe");
  assert.throws(() => findDeclaration(spec, "Lib.Public", "other.unvibe"), DeclarationNotFoundError);
  await writeFile(join(projectRoot, "other.unvibe"), 'module "Lib" end module');
  await assert.rejects(loadSpecification({ projectRoot, specification: ["main.unvibe", "other.unvibe"] }), linkingError("other.unvibe", /Duplicate module/));
});

test("explicit module identity does not shadow a member or admit unrelated entry declarations", async (t) => {
  const projectRoot = await project(t, {
    "root.unvibe": `import "middle.unvibe"\nmodule "A.B" ${member('"A.B"')} ${member("Same")} end module\n${module(member("Same"))}`,
    "middle.unvibe": 'import "vendor.unvibe"\nmodule Middle end module',
    "vendor.unvibe": `external module Vendor ${member("Hidden")} adapter: "opaque:v1" end external module`,
    "other.unvibe": `module Other ${member("Solo")} end module`,
  });
  const single = await loadSpecification({ projectRoot, specification: "root.unvibe" });
  assert.equal(selectDeclaration(single, { module: ["A.B"] }).target.id, '["A.B"]');
  assert.equal(selectDeclaration(single, "A.B").target.id, '["A.B","A.B"]');
  assert.equal(selectDeclaration(single, ["A.B", "A.B"]).target.id, '["A.B","A.B"]');
  assert.throws(() => selectDeclaration(single, "Same"), AmbiguousDeclarationError);
  assert.throws(() => selectDeclaration(single, "Vendor.Hidden"), DeclarationNotFoundError);
  for (const specification of [["root.unvibe", "other.unvibe"], ["other.unvibe", "root.unvibe"]]) {
    const spec = await loadSpecification({ projectRoot, specification });
    assert.throws(() => selectDeclaration(spec, { module: ["Vendor"] }), /explicit entry/);
    const vendor = selectDeclaration(spec, { module: ["Vendor"] }, "root.unvibe");
    assert.equal(vendor.entry, "root.unvibe");
    assert.equal(vendor.target.kind, "externalModule");
    assert.equal(vendor.target.syntax.span.file, "vendor.unvibe");
    assert.equal(selectDeclaration(spec, "Solo", "other.unvibe").target.id, '["Other","Solo"]');
    assert.throws(() => selectDeclaration(spec, { module: ["Vendor"] }, "other.unvibe"), DeclarationNotFoundError);
    assert.throws(() => selectDeclaration(spec, { module: ["Vendor"] }, "middle.unvibe"), /not a canonical specification entry/);
  }
  await writeFile(join(projectRoot, "root.unvibe"), `import "middle.unvibe"\n${module(member("Local", "Vendor.Hidden"))}`);
  await assert.rejects(loadSpecification({ projectRoot, specification: "root.unvibe" }), linkingError("root.unvibe", /Vendor.*Hidden.*private/));
});

const requiredRelation = (equation: string) => module(`
  type Argument product x: int nested: product left: int right: int end product end product end type
  operation A input: Argument end operation
  operation O
    context requires a: A end requires end context
    input: Argument
    equation ${equation} end equation
  end operation
`);
const requiresA = (bindings: string) => `context.requires.a(${bindings})`;

for (const [label, equation] of [
  ["empty slot group before a bound field", requiresA("input: {}, input: {x: 1}")],
  ["empty repeated slot groups", requiresA("input: {}, input: {}")],
  ["empty repeated field groups", requiresA("input: {nested: {}, nested: {}}")],
  ["empty field group beside a term at the same path", requiresA("input: {nested: input.nested, nested: {}}")],
  ["repeated field groups with disjoint sibling leaves", requiresA("input: {nested: {left: 1}, nested: {right: 2}}")],
  ["same path in independent occurrences", `${requiresA("input: {x: 1}")} and ${requiresA("input: {x: 2}")}`],
]) {
  test(`required relation accepts ${label}`, async (t) => {
    await load(t, requiredRelation(equation));
  });
}

for (const [label, bindings] of [
  ["duplicate leaves across slot groups", "input: {x: 1}, input: {x: 2}"],
  ["duplicate leaves with decoded quoted names", 'input: {x: 1, "\\u0078": 2}'],
  ["ancestor equality before descendant equality", "input: input, input: {x: 1}"],
  ["descendant equality before ancestor equality", "input: {x: 1}, input: input"],
]) {
  test(`required relation rejects ${label}`, async (t) => {
    await assert.rejects(load(t, requiredRelation(requiresA(bindings))),
      linkingError("main.unvibe", /Duplicate or overlapping required relation binding/));
  });
}

const failures: [string, string, RegExp][] = [
  ["unknown module", module('requires Missing.T end requires'), /Unknown declaration/],
  ["unknown required member", provider + module('requires Lib.Missing end requires'), /Unknown declaration/],
  ["unknown local member", module(member("X", "Missing")), /Unknown declaration/],
  ["private required member", provider + module('requires Lib.Private end requires'), /is private/],
  ["private external reference", provider + module(member("X", "Lib.Private")), /is private/],
  ["missing exact permission despite another require", provider + module('requires Lib.Public end requires') +
    `module Consumer ${member("X", "Lib.Public")} end module`, /Missing explicit requires/],
  ["another member of the same provider grants no permission",
    provider.replace("provides Public", `${member("Other")} provides Public Other`) +
      module(`requires Lib.Public end requires ${member("X", "Lib.Other")}`), /Missing explicit requires/],
  ["required names are not local aliases", provider + module(`requires Lib.Public end requires ${member("X", "Public")}`), /Unknown declaration/],
  ["transitive permission", provider + `module Middle requires Lib.Public end requires ${member("T", "Lib.Public")} provides T end provides end module
    ` +
    module(`requires Middle.T end requires ${member("X", "Lib.Public")}`), /Missing explicit requires/],
  ["self require", module(`${member("T")} provides T end provides requires "M".T end requires`), /cannot require its own/],
  ["qualified self", module(`${member("T")} ${member("U", "M.T")}`), /must be unqualified/],
  ["too many segments", module(member("T", "M.T.U")), /exact qualified external name/],
  ["duplicate requires clause", provider + module('requires Lib.Public end requires requires Lib.Public end requires'), /Duplicate requires clause/],
  ["duplicate provides clause", module(`${member("T")} provides T end provides provides T end provides`), /Duplicate provides clause/],
  ["duplicate require decoded", provider + module('requires Lib.Public "Lib"."\\u0050ublic" end requires'), /Duplicate require/],
  ["duplicate provide decoded", module(`${member("T")} provides T "\\u0054" end provides`), /Duplicate provide/],
  ["non-owned provide", provider + module('provides Public end provides'), /Unknown declaration/],
  ["duplicate member decoded across kinds", module(`${member("T")} operation "\\u0054" end operation`), /Duplicate declaration/],
  ["duplicate module decoded", module("") + 'external module "\\u004d" adapter: "a" end external module', /Duplicate module/],
  ["unused require cycle", `module A ${member("X")} provides X end provides requires B.Y end requires end module
    module B ${member("Y")} provides Y end provides requires A.X end requires end module`, /Module dependency cycle/],
  ["parameter type leak", module(`${member("Private")} predicate P(x: Private) true end predicate provides P end provides`), /depends on private declaration/],
  ["predicate leak", module(`predicate P() true end predicate type T int where P() end type provides T end provides`), /depends on private declaration/],
  ["refinement leak", module(`${member("A")} ${member("B")} refinement R abstract: A concrete: B gluing true end gluing end refinement provides A R end provides`), /depends on private declaration/],
  ["wrong type kind", module(`operation O end operation ${member("T", "O")}`), /Expected type reference/],
  ["wrong predicate kind in guard", module(`${member("T")} predicate P() false and T() end predicate`), /Expected predicate reference/],
  ["type arity", module(`type T(n: int) int end type ${member("U", "T")}`), /expected 1, got 0/],
  ["recursive reference arity", module(`type T(n: int) int end type ${member("U", "ref T")}`), /expected 1, got 0/],
  ["predicate arity", module('predicate P() true end predicate predicate Q() P(1) end predicate'), /expected 0, got 1/],
  ["predicate self cycle", module('predicate P() false and P() end predicate'), /Predicate dependency cycle/],
  ["predicate mutual cycle", module('predicate P() Q() end predicate predicate Q() P() end predicate'), /Predicate dependency cycle/],
  ["predicate cycle through parameter type and another type", module('predicate P(n: A) true end predicate type A B end type type B int where P(self) end type'), /Predicate dependency cycle/],
  ["predicate cycle through behavior", module(`predicate P() progress Machine end predicate type T int where P() end type
    typestate Machine states: T initial: T operations end operations end typestate`), /Predicate dependency cycle/],
  ["forward parameter", module('type T(a: relation int where self = b end relation, b: int) int end type'), /Unknown binding "b"/],
  ["duplicate parameter", module('predicate P(a: int, a: int) true end predicate'), /Duplicate parameter/],
  ["unknown self", module('predicate P() self = 0 end predicate'), /Unknown binding "self"/],
  ["unknown value instead of type name", module(`${member("T")} predicate P() T = 0 end predicate`), /Unknown binding "T"/],
  ["duplicate decoded fields", module(member("T", 'product a: int "a": bool end product')), /Duplicate product field/],
  ["dependent field cycle through nested product", module(member("T", 'product a: product nested: relation int where b = self end relation end product b: relation int where a = self end relation end product')), /Dependent field cycle/],
  ["dependent field self cycle", module(member("T", 'product a: relation int where a = self end relation end product')), /Dependent field cycle/],
  ["field shadows parameter", module('type T(x: int) product x: int end product end type'), /shadows an outer binding/],
  ["field shadows sibling from outer product", module(member("T", 'product x: product y: int end product y: int end product')), /shadows an outer binding/],
  ["context field cycle", module('operation O context a: relation int where b = self end relation b: relation int where a = self end relation end context end operation'), /Dependent field cycle/],
  ["context field duplicates state", module('operation O context state: int "state": int end context end operation'), /Duplicate context field/],
  ["context cannot see input", module('operation O context n: relation int where input = self end relation end context end operation'), /Unknown binding "input"/],
  ["input cannot see itself", module('operation O input: relation int where input = self end relation end operation'), /Unknown binding "input"/],
  ["next cannot see output", module('operation O next: relation int where output = self end relation end operation'), /Unknown binding "output"/],
  ["unknown explicit context field", module('operation O context state: int end context equation context.missing = unit end equation end operation'), /Unknown context field/],
  ["unknown operation alias", module('operation O equation context.requires.missing(input: unit) end equation end operation'), /Unknown operation requires alias/],
  ["operation alias kind", module(`${member("T")} operation O context requires check: T end requires end context end operation`), /Expected operation reference/],
  ["operation alias duplicate", module('operation A end operation operation O context requires a: A "a": A end requires end context end operation'), /Duplicate operation requires alias/],
  ["duplicate variable", module('constraint C variables x: int "x": int end variables equation true end equation end constraint'), /Duplicate variable/],
  ["quantifier own domain", module('predicate P() forall x in x true end forall end predicate'), /Unknown binding "x"/],
  ["map own domain", module('predicate P() map x in x yield x end map = unit end predicate'), /Unknown binding "x"/],
  ["filter own domain", module('predicate P() filter x in x where true end filter = unit end predicate'), /Unknown binding "x"/],
  ["match binder does not escape case", module('predicate P(x: int) match x case int as y true end case else y = x end else end match end predicate'), /Unknown binding "y"/],
  ["match target outside equation", module('predicate P(x: int) match x case int as y to int true end case end match end predicate'), /requires an operation equation/],
  ["wrong behavior term kind", module(`${member("T")} predicate P() behavior_graph(T) = unit end predicate`), /Expected typestate or session or role or composition reference/],
  ["wrong behavior atom kind", module('operation O end operation predicate P() progress O end predicate'), /Expected typestate or session or role or composition reference/],
  ["typestate alias kind", module(`${member("T")} typestate S states: T initial: T operations go: T end operations end typestate`), /Expected operation reference/],
  ["refinement endpoint pair", module(`${member("T")} operation O end operation refinement R abstract: T concrete: O gluing true end gluing end refinement`), /Expected type reference/],
  ["abstract unavailable in abstraction", module(`${member("T")} refinement R abstract: T concrete: T abstraction abstract end abstraction end refinement`), /Unknown binding "abstract"/],
  ["missing operation input gluing", module('operation O end operation refinement R abstract: O concrete: O gluing true end gluing end refinement'), /requires inputs gluing/],
  ["operation input gluing cannot see results", module('operation O end operation refinement R abstract: O concrete: O gluing true end gluing inputs concrete.output = abstract.input end inputs end refinement'), /Unavailable refinement slot "output"/],
  ["input gluing wrong refinement kind", module(`${member("T")} refinement R abstract: T concrete: T gluing true end gluing inputs true end inputs end refinement`), /requires an operation refinement/],
  ["duplicate sum tags", module(member("T", 'sum A: unit "A": unit end sum')), /Duplicate sum tag/],
  ["duplicate picks decoded", module(member("T", 'sum A: unit end sum.pick(A, "A")')), /Duplicate selected tag/],
  ["unknown named result tag", module(`type Result(x: int) result[int, int] end type ${member("T", "Result(1).pick(Bad)")}`), /Unknown sum tag "Bad"/],
  ["removed variant not selectable", module(`type S sum A: unit B: unit end sum.pick(A) end type ${member("T", "S.pick(B)")}`), /Unknown sum tag "B"/],
  ["non-sum pick", module(member("T", "(int).pick(A)")), /statically known sum shape/],
  ["indeterminate pick through alias cycle", module(`${member("A", "B")} ${member("B", "A")} ${member("T", "A.pick(A)")}`), /statically known sum shape/],
];

for (const [label, source, error] of failures) {
  test(`rejects ${label}`, async (t) => {
    await assert.rejects(load(t, source), linkingError("main.unvibe", error));
  });
}

test("isolates missing imports, outside paths, symlink escapes and imported syntax failures", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": '',
    "ambient.unvibe": provider,
    "broken.unvibe": "type T int end type",
  });
  await symlink("..", join(projectRoot, "escape"));
  for (const [source, file, diagnostic, syntax] of [
    [module('requires Lib.Public end requires'), "main.unvibe", /Unknown declaration/, false],
    ['import "not-present.unvibe"', "main.unvibe", /Cannot locate specification/, false],
    ['import "../outside.unvibe"', "main.unvibe", /escapes project root/, false],
    ['import "escape"', "main.unvibe", /escapes project root/, false],
    ['import "/absolute.unvibe"', "main.unvibe", /relative file path/, false],
    ['import "broken.unvibe"', "broken.unvibe", /Syntax error/, true],
  ] as const) {
    await writeFile(join(projectRoot, "main.unvibe"), source);
    await assert.rejects(loadSpecification({ projectRoot, specification: "main.unvibe" }), linkingError(file, diagnostic, syntax));
  }
});

test("a failed import still traces later inputs when requested, even with a file cycle", async (t) => {
  const projectRoot = await project(t, {
    "main.unvibe": 'import "missing.unvibe"\nimport "child.unvibe"',
    "child.unvibe": 'import "main.unvibe"\nimport "leaf.unvibe"',
    "leaf.unvibe": provider,
  });
  const traced: string[] = [];
  await assert.rejects(loadSpecification({
    projectRoot, specification: "main.unvibe", onFile(path) { traced.push(path); },
  }), linkingError("main.unvibe", /Cannot locate specification "missing.unvibe"/));
  assert.deepEqual(traced, ["main.unvibe", "missing.unvibe", "child.unvibe", "main.unvibe", "leaf.unvibe"]);
});

test("alternates retain the replaced file identity and relative import base", async (t) => {
  const projectRoot = await project(t, {
    "spec/main.unvibe": module(member("Original")),
    "spec/lib.unvibe": provider,
    "alt/new.unvibe": `import "lib.unvibe"\n${module(`requires Lib.Public end requires ${member("Alternate", "Lib.Public")}`)}`,
  });
  const spec = await loadSpecification({
    projectRoot, specification: "spec/main.unvibe", alternate: { replaces: "spec/main.unvibe", file: "alt/new.unvibe" },
  });
  assert.deepEqual(spec.files.map(({ path }) => path), ["spec/main.unvibe", "spec/lib.unvibe"]);
  assert.equal(findDeclaration(spec, "Alternate").syntax.span.file, "spec/main.unvibe");
  assert.throws(() => findDeclaration(spec, "Original"), DeclarationNotFoundError);
});

test("lexical lookup picks the nearest binder, leaves own sources outside, and is stable across trivia", async (t) => {
  const body = `
    predicate P(x: int)
      forall x in x
        map x in x yield x end map = filter x in x where x = x end filter
        and match x case int as x x = x end case else x = x end else end match
      end forall
    end predicate`;
  const spec = await load(t, module(body));
  const bindingIds = spec.symbols.filter(({ kind, name }) => kind === "binding" && name === "x").map(({ id }) => id);
  const [parameter, quantifier, map, filter, match] = bindingIds;
  assert.equal(new Set(bindingIds).size, 5);
  assert.deepEqual(refs(spec, "x"), [parameter, quantifier, map, quantifier, filter, filter, quantifier, match, match, quantifier, quantifier]);
  const withTrivia = await load(t, module(body.replace("map x", "(* keep *) map x")));
  assert.deepEqual(refs(withTrivia, "x"), refs(spec, "x"));
});

test("dependent fields resolve forward, and shadowed reads do not manufacture a cycle", async (t) => {
  const spec = await load(t, module(`type T(n: int, m: relation int where self = n end relation)
     product a: relation int where b = m end relation
             b: relation int where forall a in m self = a end forall end relation end product
    end type`));
  const binder = (name: string, role: string) => spec.symbols.find((symbol) => symbol.name === name && symbol.id.includes(`/binding:${role}:`))!.id;
  assert.deepEqual(refs(spec, "b"), [binder("b", "product field")]);
  assert.deepEqual(refs(spec, "a"), [binder("a", "quantifier")]);
  assert.deepEqual(refs(spec, "n"), [binder("n", "parameter")]);
});

test("operation types see earlier slots, equations see omitted slots, and keyword fields cannot capture slots", async (t) => {
  const spec = await load(t, module(`
    operation O
      context state: relation int where self = limit end relation limit: int "input": int end context
      input: relation int where self = context.state end relation
      next: relation int where self = input end relation
      output: relation int where self = next end relation
      equation match input case int as x to int x = output end case end match and context."input" = input end equation
    end operation
    operation Default equation context = unit and input = unit and next = unit and output = unit end equation end operation
    refinement R abstract: O concrete: Default
      gluing concrete.output = abstract.output end gluing
      inputs concrete.input = abstract.input end inputs
    end refinement`));
  for (const slot of ["context", "input", "next", "output"]) {
    assert.ok(refs(spec, slot).some((id) => id.startsWith('["M","Default"]/binding:operation:')));
  }
  assert.ok(refs(spec, "input").some((id) => id.includes('/binding:context field:')));
  assert.ok(refs(spec, "input").some((id) => id.startsWith('["M","O"]/binding:operation:')));
});

test("pick follows parameterized named sums and results through aliases and earlier selections without evaluating actuals", async (t) => {
  const spec = await load(t, module(`
    type Choice(n: int) sum A: unit "B.B": product v: relation int where self = n end relation end product end sum end type
    type R(n: int) result[Choice(n), unit] end type
    type Only(n: int) (relation Choice(n) where true end relation).pick("B.B") end type
    type T Only(true).pick("B.B") end type
    type U R(unit).pick(Ok, Err) end type
  `));
  assert.deepEqual(refs(spec, "Only"), ['["M","Only"]']);
  assert.deepEqual(refs(spec, "R"), ['["M","R"]']);
});

const protocol = `
  operation Ping end operation
  session Wire participants Alice, Bob send Alice -> Bob: Ping end session
  role Left project Wire for Alice end role
  role Right project Wire for Bob end role
  typestate Machine states: unit initial: unit operations sendPing: Ping end operations end typestate
  refinement LeftStep abstract: Left concrete: Machine abstraction concrete end abstraction actions sendPing: "send:Bob:Ping" end actions end refinement
  refinement RightStep abstract: Right concrete: Machine abstraction concrete end abstraction actions sendPing: "recv:Alice:Ping" end actions end refinement
  composition Both session: Wire participants Alice: LeftStep Bob: RightStep end participants end composition`;

test("protocol participant and action-alias uses link to the right owner", async (t) => {
  const spec = await load(t, module(protocol));
  for (const name of ["Alice", "Bob"]) {
    const id = spec.symbols.find((symbol) => symbol.name === name && symbol.id.includes("/binding:participant:"))?.id;
    assert.ok(id);
    assert.deepEqual(refs(spec, name), [id, id, id]);
  }
  const alias = spec.symbols.find(({ id }) => id.includes("/binding:typestate operation alias:"));
  assert.deepEqual(refs(spec, "sendPing"), [alias?.id, alias?.id]);
});

for (const [label, source, error] of [
  ["unknown send participant", protocol.replace("send Alice -> Bob", "send Charlie -> Bob"), /Unknown participant "Charlie"/],
  ["duplicate decoded participant", protocol.replace("participants Alice, Bob", 'participants Alice, "Alice"'), /Duplicate participant/],
  ["one participant", protocol.replace("participants Alice, Bob", "participants Alice"), /requires at least two participants/],
  ["self-send", protocol.replace("send Alice -> Bob", "send Alice -> Alice"), /cannot target its sender/],
  ["duplicate protocol case", protocol.replace("send Alice -> Bob: Ping", 'branch Alice case Yes send Alice -> Bob: Ping end case case "Yes" send Alice -> Bob: Ping end case end branch'), /Duplicate protocol case/],
  ["incorrect message kind", protocol.replace("-> Bob: Ping", "-> Bob: Left"), /Expected operation reference/],
  ["incorrect local message kind", protocol + " role Sender send Bob: Left end role", /Expected operation reference/],
  ["projection of non-session", protocol.replace("project Wire for Alice", "project Ping for Alice"), /Expected session reference/],
  ["projection of unknown participant", protocol.replace("project Wire for Alice", "project Wire for Carol"), /Unknown participant "Carol"/],
  ["conjugation of non-role", protocol + " role Peer conjugate Wire end role", /Expected role reference/],
  ["duplicate typestate alias", protocol.replace("sendPing: Ping end operations", 'sendPing: Ping "sendPing": Ping end operations'), /Duplicate typestate operation alias/],
  ["unknown action alias", protocol.replace('actions sendPing: "send:Bob:Ping"', 'actions wrong: "send:Bob:Ping"'), /Unknown typestate operation alias/],
  ["duplicate participant assignment", protocol.replace("Bob: RightStep", '"Alice": RightStep'), /Duplicate participant assignment/],
  ["missing participant assignment", protocol.replace("Bob: RightStep", ""), /Missing participant assignment/],
  ["assignment without refinement", protocol.replace("Bob: RightStep", "Bob: Machine"), /Expected refinement reference/],
  ["assignment with wrong refinement pair", member("D") + ` refinement Data abstract: D concrete: D abstraction concrete end abstraction end refinement ${protocol.replace("Bob: RightStep", "Bob: Data")}`, /requires a role-to-typestate refinement/],
  ["assignment for wrong projected participant", protocol.replace("Bob: RightStep", "Bob: LeftStep"), /Projected role does not match/],
] as const) {
  test(`rejects ${label}`, async (t) => {
    await assert.rejects(load(t, module(source)), linkingError("main.unvibe", error));
  });
}
