import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateIntegerMembership, parseSpecification } from "@archeonis/unvibe-language";

const declaration = (source: string) => parseSpecification(`module Demo ${source} end module`, "bounds.unvibe").declarations[1];

test("single integer upper bounds use exact signed arithmetic and distinguish inclusive endpoints", () => {
  for (const [operator, boundary] of [["<", false], ["<=", true]] as const) {
    for (const bound of [-9007199254740993n, 0n, 9007199254740993n]) {
      const target = declaration(`type "Limit.with.dot" int where self ${operator} ${bound} end type`);
      for (const [input, member] of [[bound - 1n, true], [bound, boundary], [bound + 1n, false]] as const) {
        assert.deepEqual(evaluateIntegerMembership(target, input), { kind: "evaluated", member });
      }
    }
  }
});

test("unsupported types, predicates and inputs never evaluate as membership", () => {
  for (const source of ["type T literal 4 where self < 5 end type", "type T int end type",
    "type T int where self < 5 and self >= 0 end type", "type T int where self < 4 + 1 end type",
    "type T int where self <= -(5) end type", "type T int where self.x < 5 end type",
    "type T int where 5 > self end type", "operation T end operation"]) {
    const result = evaluateIntegerMembership(declaration(source), 5n);
    assert.equal(result.kind, "unsupported", source);
    assert.equal(result.span.file, "bounds.unvibe");
  }
  const target = declaration("type T int where self < 5 end type");
  // Deliberately invoke the JavaScript boundary without TypeScript's type check.
  assert.equal(Reflect.apply(evaluateIntegerMembership, undefined, [target, 4]).kind, "unsupported");
});
