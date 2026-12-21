#!/usr/bin/env bash
# Run from a disposable checkout of 7388e66 on a local replay branch.
# The target is a main-line implementation commit, not a branch to rewrite.
set -euo pipefail

final=$(git rev-parse --verify "${1:?expected a final implementation commit}^{commit}")
resume=${2:-}
if [[ "$resume" == --resume-after-08 ]]; then
  [[ $(git log -1 --format=%s) == "Task 08: verify canonical point transport and scope identity" ]]
else
  test "$(git rev-parse --short HEAD)" = 7388e66
fi
test -n "$(git branch --show-current)"
test "$(git branch --show-current)" != main
test -z "$(git status --porcelain)"

copy() {
  local source=$1 target=${2:-$1}
  mkdir -p "$(dirname "$target")"
  git show "$final:$source" > "$target"
}
freeze() {
  for file in INVENTORY.md deltas.json; do copy "packages/language/tests/fixtures/refinement-migration/$file"; done
  copy scripts/audit-refinement-baseline.mjs
}
bundle_checks() {
  freeze
  for file in migration-deltas.test.ts refinement-library.test.ts fixtures/composition-assignment.uv; do copy "packages/language/tests/$file"; done
}
termination_checks() {
  bundle_checks
  copy packages/language/tests/size-change.test.ts
  local model=packages/language/src/runtime/model.ts
  if [[ -f "$model" ]]; then
    local loader=packages/language/src/frontend/load.ts
    git show "$final:$loader" | python3 -c '
import pathlib, sys
p = pathlib.Path(sys.argv[1])
current, staged = sys.stdin.read(), p.read_text()
begin = current.index("      const hash = createHash(")
end = current.index("      if ((\"digest\" in source", begin)
old = "      const sourceDigest = createHash(\"sha256\").update(text, \"utf8\").digest(\"hex\");\n"
assert staged.count(old) == 1
p.write_text(staged.replace(old, current[begin:end]))
' "$loader"
    # Keep the stage's host API; carry only obligation dependency analysis.
    git show "$final:$model" | python3 -c '
import pathlib, sys
p = pathlib.Path(sys.argv[1])
current, staged = sys.stdin.read(), p.read_text()
begin, end = "function obligationsFor(", "/** Form an immutable source snapshot."
staged = staged[:staged.index(begin)] + current[current.index(begin):current.index(end)] + staged[staged.index(end):]
p.write_text(staged.replace("SpecificationError, type Specification", "SpecificationError, type Span, type Specification", 1))
' "$model"
  fi
}
annotation_checks() {
  # The dynamic observer predates scoped comparison and must be present at
  # the annotation gate, including for quotations compiled beforehand.
  local scalar=packages/language/src/runtime/scalar.ts
  git show --format= 8275603 -- "$scalar" | git apply
  # Carry the current quotation helpers into the earlier evaluator snapshots,
  # without bringing forward unrelated grammar, registration, or model APIs.
  git show "$final:$scalar" | python3 -c '
import pathlib, re, sys
p = pathlib.Path(sys.argv[1])
current, staged = sys.stdin.read(), p.read_text()
begin = current.index("function scopeCompleteness(")
end = current.index("export function identifyScope(", begin)
staged = staged.replace("export function identifyScope(", current[begin:end] + "export function identifyScope(", 1)
staged = staged.replace("scope.completeness ?? \"complete\"", "scopeCompleteness(scope)", 1)
staged, count = re.subn(r"  const identity = createHash\([^\n]*\]\)\)\.digest", lambda match: match[0].replace("])).digest", "]), \"utf16le\").digest"), staged, count=1)
assert count == 1
staged = re.sub(r"unvibe-scope-v[12]", "unvibe-scope-v3", staged)
staged = staged.replace("try { checkedCatalogs(scope); }", "try { scopeCompleteness(scope); checkedCatalogs(scope); }", 1)
if "function checkedCatalogs(" in staged:
    regions = [
        ("type Descriptor =", "type Env =", "// Thread coverage", "// Deferred bindings"),
        ("function member(value:", "const quotedDescriptors", "function member(value:", "const quotedDescriptors"),
        ("  function completeScope(", "  function iterate(", "  let validatedScope:", "  function iterate("),
    ]
    for begin, end, source_begin, source_end in regions:
        start = staged.index(begin)
        source_start = current.index(source_begin)
        fragment = current[source_start:current.index(source_end, source_start)]
        staged = staged[:start] + fragment + staged[staged.index(end, start):]
    staged = staged.replace("unfold: (value) => budget(node, () => member(value, resolve()))", "unfold: (value, requireCatalog) => budget(node, () => member(value, resolve(), requireCatalog))", 1)
    staged = staged.replace("restriction: (candidate) => {", "restriction: (candidate, requireCatalog) => {", 1)
    staged = staged.replace("member(value, independent.get(label) ?? field.evaluate(local))", "member(value, independent.get(label) ?? field.evaluate(local), requireCatalog)", 1)
    staged = staged.replace("bound: base.bound, level: descriptorLevel(descriptor), identity:", "bound: base.bound, catalogBase: descriptor, level: descriptorLevel(descriptor), identity:", 1)
    staged = staged.replace("restriction: (value) => member(value, descriptor) &&", "restriction: (value, requireCatalog) => member(value, descriptor, requireCatalog) &&", 1)
    staged = staged.replace("for (const candidate of completeScope(node).carrier.items)", "const {scope, requireCatalog} = scopedCarrier(node, computed, expected);\n      for (const candidate of scope.carrier.items)", 1)
    for operand in ("computed", "expected"):
        staged = staged.replace(f"member(candidate, {operand})", f"member(candidate, {operand}, requireCatalog)", 1)
begin = current.index("// Structural values carry their own semantics.")
end = current.index("function frameKey", begin)
helpers = current[begin:end]
if "function quoteDescriptor(" in staged:
    staged, count = re.subn(r"function quoteDescriptor\(.*?\n}\n", lambda _: helpers, staged, count=1, flags=re.S)
    assert count == 1
else:
    staged = staged.replace("function frameKey", helpers + "function frameKey", 1)
staged = staged.replace("{ descriptor: Descriptor; shape: DescriptorShape }>();", "{ descriptor: Descriptor; shape: DescriptorShape; scopeIdentity?: string }>();")
begin = current.index("export type AnnotationPrerequisite")
end = current.index("export type FormedDeclaration", begin)
start = staged.index("export type AnnotationPrerequisite")
staged = staged[:start] + current[begin:end] + staged[staged.index("export type FormedDeclaration", start):]
staged = staged.replace("  const span = atStart(spec.entry);", "  const span = atStart(spec.entry);\n  const evaluationScope = scope;\n  let premiseRevision: string | undefined;", 1)
begin = current.index("            const revision = premiseRevision")
end = current.index("            // Verification validates", begin)
staged = staged.replace("            // Verification validates", current[begin:end] + "            // Verification validates", 1)
staged = staged.replace("observer?.({ declarationId: target.id, kind:", "observer({ declarationId: target.id, specificationRevision: revision, kind:", 1)
staged = staged.replace("const observer = prerequisiteObserver ?? options?.onAcceptedPrerequisite;\n          if (premise && (checkingAnnotation || observer))", "const observer = prerequisiteObserver;\n          if (premise && observer)", 1)
staged = staged.replace("  let checkingAnnotation = false;\n", "", 1)
begin = current.index("  function attempt<T>")
end = current.index("  function plan(", begin)
start = staged.index("  function attempt<T>")
staged = staged[:start] + current[begin:end] + staged[staged.index("  function plan(", start):]
staged, count = re.subn(r"      verifyAnnotation: \(args\) => attempt\(\(\) => \{.*?\n      \}\),", "      verifyAnnotation: (args) => attempt(() => observeAnnotation(args), \"contract\"),", staged, count=1, flags=re.S)
assert count == 1
assert staged.count("    } satisfies FormedDeclaration;\n  });") == 1
staged = staged.replace("    } satisfies FormedDeclaration;\n  });", "    } satisfies FormedDeclaration;\n  }, \"formation\");")
inline = re.compile(r"        const descriptor = input.evaluate\(env\);\n        const identity = input.comparable .*?\n        return point\(value\);", re.S)
staged = inline.sub("        return point(quoteDescriptor(input.evaluate(env), input));", staged, count=1)
staged = staged.replace("quoteDescriptor(input.evaluate(env), input)", "quoteDescriptor(input.evaluate(env), input, evaluationScope)")
staged = staged.replace("quoteDescriptor(body.evaluate(admitted(args)), body)", "quoteDescriptor(body.evaluate(admitted(args)), body, evaluationScope)")
assert "return quote ? quote.descriptor" in staged
staged = staged.replace("return quote ? quote.descriptor", "return quote ? decodeQuotation(quote, evaluationScope, node)")
p.write_text(staged)
' "$scalar"
  copy packages/language/src/core/values.ts
  copy packages/language/src/runtime/verify.ts
  sed -i 's/export { compileDeclaration, identifyScope, type /export { compileDeclaration, identifyScope, withAnnotationPrerequisites, type /' packages/language/src/index.ts
  copy packages/language/tests/annotation-contracts.test.ts
  old_package_file src/specification/point-oracle.ts
  old_package_file tests/check/point-oracle.test.ts
}
comparison_checks() {
  copy packages/language/src/runtime/equivalence.ts
  copy packages/language/tests/equivalence.test.ts
  copy scripts/audit-acceptance.mjs
}
checkpoint() {
  git diff --check
  git add -A
  git diff --cached --check
  git commit -m "$1"
  printf 'Accepted replay checkpoint: %s %s\n' "$(git rev-parse --short HEAD)" "$1"
}
old_package_file() {
  local file=$1
  copy "packages/verification/$file" "packages/check/$file"
  sed -i 's|@archeonis/unvibe-verification|@archeonis/unvibe-check|g' "packages/check/$file"
}
registration_engine() {
  for file in runtime/scalar.ts runtime/model.ts runtime/verify.ts index.ts; do copy "packages/language/src/$file"; done
  copy packages/language/tests/annotation-contracts.test.ts
  copy packages/language/src/core/values.ts
  copy packages/language/src/runtime/point-codec.ts
  old_package_file src/specification/point-oracle.ts
  old_package_file tests/check/point-oracle.test.ts
  if [[ ! -f packages/language/src/runtime/equivalence.ts ]]; then
    sed -i '/runtime\/equivalence\.ts/d' packages/language/src/index.ts
    local index
    index=$(< packages/language/src/index.ts)
    printf '%s\n' "$index" > packages/language/src/index.ts
  fi
  old_package_file src/refinement/registration.ts
}
registration_tests() {
  old_package_file tests/check/refinement-registration.test.ts
}
live_engine() {
  registration_engine
  for file in src/refinement/node-acquisition.ts src/refinement/node-worker.ts src/refinement/verification.ts \
    tests/check/node-acquisition.test.ts tests/check/refinement-verification.test.ts; do old_package_file "$file"; done
  registration_tests
  # Use a complete export block rather than removing individual lines from a multiline export.
  old_package_file src/index.ts
  sed -i '/refinement\/project\.ts/d' packages/check/src/index.ts
  if ! grep -q '^export type ArtifactClaimBinding' packages/check/src/core/obligation.ts; then
    sed -i 's/SemanticClaimBinding, ArtifactClaimBinding,/SemanticClaimBinding,/' packages/check/src/index.ts
  fi
}

if [[ "$resume" != --resume-after-08 ]]; then
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run build -w @archeonis/unvibe-language
node scripts/audit-refinement-baseline.mjs --before-migration
git diff --exit-code 23ea1dc -- packages/language/grammar packages/language/stdlib packages/language/examples
printf 'Accepted replay checkpoint: %s Task 01 exact inventory on unmigrated sources\n' "$(git rev-parse --short HEAD)"

git read-tree --reset -u 9d72b27
freeze
npm run check:unvibe-parser -w @archeonis/unvibe-language
npm run build:libraries
node --test packages/language/tests/ast.test.ts
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSpecification } from "@archeonis/unvibe-language";
const { files } = JSON.parse(readFileSync("packages/language/tests/fixtures/refinement-migration/constructive-baseline.json", "utf8"));
let count = 0;
for (const { path, declarations } of files) {
  const actual = parseSpecification(readFileSync(path, "utf8"), path).ast.modules.flatMap((m) =>
    m.declarations.filter((d) => d.result?.kind === "point").map((d) => `${m.name.name}.${d.name.name}`));
  assert.deepEqual(actual, declarations, path);
  count += actual.length;
}
assert.equal(count, 112);
console.log(`Preserved ${count} constructive annotations before bundle replacement.`);
JS
checkpoint 'Task 02: split annotations and preserve constructive syntax'

git read-tree --reset -u f6a1175
freeze
annotation_checks
npm run build:libraries
node --test packages/language/tests/annotation-contracts.test.ts packages/check/tests/check/point-oracle.test.ts
checkpoint 'Task 03: check annotation judgments and recursive prerequisites'

git read-tree --reset -u 5aef55d
bundle_checks
annotation_checks
npm run build
node scripts/audit-semantics.mjs --strict > /tmp/uv-ordered-task04-formation.tsv
node --test packages/language/tests/{link,migration-deltas,refinement-library}.test.ts
npm run prepare:pack-cache
npm run test:pack
checkpoint 'Task 04: accept candidate bundle with exact deltas and executable behavioral distinctions'

git read-tree --reset -u 07cd3c3
bundle_checks
annotation_checks
# Carry only the carrier-independence assertions, not later semantic fixtures.
semantics=packages/language/tests/semantics.test.ts
git show "$final:$semantics" | python3 -c '
import pathlib, sys
p = pathlib.Path(sys.argv[1])
current, staged = sys.stdin.read(), p.read_text()
begin = "  const otherCarrier = await compile(t, source, setPoint([1n]));"
end = "  fc.assert(fc.property(fc.bigInt({ min: -99n, max: 99n }), fc.constantFrom(\"Left\", \"Right\"),"
p.write_text(staged[:staged.index(begin)] + current[current.index(begin):current.index(end)] + staged[staged.index(end):])
' "$semantics"
npm run build:libraries
node --test --test-name-pattern 'contextual|rank-boundaries|static tags' packages/language/tests/semantics.test.ts
checkpoint 'Task 05: check contextual formation and rank constraints'

git read-tree --reset -u beb3695
termination_checks
annotation_checks
npm run build:libraries
node --test packages/language/tests/{size-change,semantics}.test.ts
checkpoint 'Task 06: check termination and generated recursive graph identity'

git read-tree --reset -u ec50f2a
termination_checks
annotation_checks
npm run build:libraries
copy packages/language/tests/model-snapshot.test.ts
node --test packages/language/tests/model-snapshot.test.ts
checkpoint 'Task 07: verify immutable model snapshots and explicit resolvers'

git read-tree --reset -u 9a92e6b
termination_checks
annotation_checks
copy packages/language/tests/point-codec.test.ts
copy packages/language/src/runtime/point-codec.ts
# Port only the reference store, preserving the historical descriptor API.
python3 - packages/language/src/runtime/model.ts <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
s = p.read_text()
begin = s.index("type PortableQuote =")
end = s.index("function containsQuote", begin)
s = s[:begin] + s[end:]
s = s.replace("type Point, QuotedPoint }", "type Point, QuotedPoint, bindPortableQuote, portableQuoteReference }")
s = s.replace("quoteReferences.get(", "portableQuoteReference(").replace("quoteReferences.has(", "portableQuoteReference(").replace("quoteReferences.set(", "bindPortableQuote(")
p.write_text(s)
PY
npm run build:libraries
node --test packages/language/tests/point-codec.test.ts
checkpoint 'Task 08: verify canonical point transport and scope identity'

fi

git read-tree --reset -u 6be6e39
termination_checks
registration_engine
registration_tests
# Model verification first appears at Task 11; run the registration-only cases now.
sed -i '/^test("refinement cannot discard/,$d' packages/check/tests/check/refinement-registration.test.ts
registration_only=$(< packages/check/tests/check/refinement-registration.test.ts)
printf '%s\n' "$registration_only" > packages/check/tests/check/refinement-registration.test.ts
printf '\nexport { createRegistration as createUnvibe } from "./refinement/registration.ts";\n' >> packages/check/src/index.ts
npm run build:libraries
node --test packages/check/tests/check/refinement-registration.test.ts
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createUnvibe } from "@archeonis/unvibe-check";
import { setPoint } from "@archeonis/unvibe-language";
const runtime = createUnvibe();
const result = await runtime.load({ roots: [{ id: "rank.uv", text: `import "./refinement.uv"
  module Replay requires Refinement.* end requires
    type A = Int end type
    type TooHigh(x:Restricted(Int,n=>n in Members(Int))) = if x=0 then U₀ else U₁ end type
    type NestedHigh(x:Restricted(Int,n=>n in Members(Int))) = List(if x=0 then U₀ else U₁) end type
    type TaggedHigh(x:Restricted(Int,n=>n in Members(Int))) = Variant("tag", if x=0 then Quote(U₀) else Quote(U₁)) end type
    type TaggedCarrier(x:Restricted(Int,n=>n in Members(Int))) = Variant("tag", if x in Members(Int) then Quote(U₀) else Quote(U₁)) end type
    type ProjectedCarrier(x:Restricted(Int,n=>n in Members(Int))) = let r=record q:if x in Members(Int) then Quote(U₀) else Quote(U₁) end record in r.q end type
    type JoinedProjection(x:Restricted(Int,n=>n in Members(Int))) = let r=if x in Members(Int) then record q:Quote(U₀) end record else record q:Quote(U₁) end record in r.q end type
    type DistinctTags(x:Restricted(Int,n=>n in Members(Int))) =
      let t=if x in Members(Int) then Variant("Left",Quote(U₀)) else Variant("Right",Quote(U₁)) in
      match t case Left(q) then q end case case Right(q) then q end case end match end type
    type QuotedTags(x:Restricted(Int,n=>n in Members(Int))) =
      let t=El(if x in Members(Int) then Quote(Variant("Left",Quote(U₀))) else Quote(Variant("Right",Quote(U₁)))) in
      match t case Left(q) then q end case case Right(q) then q end case end match end type
    type Admissible(x:Restricted(Int,n=>n in Members(Int))) = if x=0 then U₀ else Int end type
  end module` }], resolver: { async byPath(_, path) {
    return { id:path.slice(2), text:await readFile(new URL(import.meta.resolve("@archeonis/unvibe-language/stdlib/"+path.slice(2))),"utf8") };
  }, async byModule() { return []; } } });
assert.equal(result.status,"loaded");
const model = result.model.digest;
const endpoint = (name, args) => ({kind:"model",descriptor:{model,symbol:{module:"Replay",name},arguments:args}});
const register = (name) => runtime.refinement({id:name,abstract:endpoint("A",[]),concrete:endpoint(name,[1n]),
  claim:{model,family:{module:"Refinement",name:"Included"},arguments:[{kind:"quote",endpoint:"abstract"},{kind:"quote",endpoint:"concrete"}]},evidenceSlots:[]});
assert.throws(() => register("TooHigh"), {status:"invalid"});
assert.throws(() => register("NestedHigh"), {status:"invalid"});
assert.throws(() => register("TaggedHigh"), {status:"invalid"});
assert.throws(() => register("TaggedCarrier"), {status:"invalid"});
assert.throws(() => register("ProjectedCarrier"), {status:"invalid", code:"shape"});
assert.throws(() => register("JoinedProjection"), {status:"invalid", code:"shape"});
assert.throws(() => register("DistinctTags"), {status:"invalid", code:"shape"});
assert.throws(() => register("QuotedTags"), {status:"invalid", code:"shape"});
const deferred = register("Admissible");
assert.ok(deferred.obligations.some(({kind}) => kind === "endpoint-admission"));
assert.throws(() => runtime.instantiate(deferred,[],{carrier:setPoint([2n])}), {status:"invalid"});
assert.equal(runtime.instantiate(deferred,[],{carrier:setPoint([1n])}).args.length,2);
JS
checkpoint 'Task 09: reject static binding errors and verify zero acquisition calls'

git read-tree --reset -u 9fe591d
termination_checks
registration_engine
for file in src/refinement/node-acquisition.ts src/refinement/node-worker.ts tests/check/node-acquisition.test.ts; do old_package_file "$file"; done
npm run build:libraries
node --test packages/check/tests/check/node-acquisition.test.ts
checkpoint 'Task 10: verify pinned Node acquisition and receipts'

git read-tree --reset -u b0cdd24
termination_checks
live_engine
npm run build:libraries
node --experimental-test-module-mocks --test packages/check/tests/check/{refinement-registration,refinement-verification}.test.ts
checkpoint 'Task 11: verify authorized complete inputs before acquisition and refutation'

git read-tree --reset -u 54f6745
termination_checks
live_engine
comparison_checks
npm run build:libraries
npm run test:acceptance
checkpoint 'Task 12: verify scoped equivalence and executable acceptance inventory'

git read-tree --reset -u 57931e0
termination_checks
live_engine
comparison_checks
old_package_file src/workflow/obligations.ts
old_package_file src/workflow/lock.ts
old_package_file tests/check/refinement-evidence.test.ts
npm run build:libraries
node --test packages/check/tests/check/node-acquisition.test.ts
node --experimental-test-module-mocks --test packages/check/tests/check/refinement-evidence.test.ts
node --experimental-test-module-mocks --test --test-name-pattern 'artifact input identity|withdrawal-live' packages/check/tests/check/refinement-verification.test.ts
node --test --test-name-pattern 'stale recursive premises|preserves supplied incomplete scope' packages/check/tests/check/refinement-registration.test.ts
checkpoint 'Task 13: evaluate and review artifact evidence after trusted verification passes'

git read-tree --reset -u "$final"
git clean -fdX -- packages/check
rmdir packages/check 2>/dev/null || test ! -e packages/check
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run build
npm run validate
npm run prepare:pack-cache
npm run test:pack
checkpoint 'Task 14: accept cutover only after upstream verification and review gates'
git diff --exit-code "$final" HEAD
printf 'Replay tree: %s\n' "$(git rev-parse HEAD^{tree})"
