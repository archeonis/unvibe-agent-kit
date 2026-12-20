import { parseLegacySpecification } from "../src/frontend/parse-legacy.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateIntegerMembership } from "@archeonis/unvibe-language";

const declaration = (source: string) => parseLegacySpecification(`module Demo ${source} end module`, "bounds.uv").declarations[1];

test("single integer upper bounds use exact signed arithmetic and distinguish inclusive endpoints", () => {
  for (const [operator, boundary] of [["<", false], ["<=", true]] as const) {
    for (const bound of [-9007199254740993n, 0n, 9007199254740993n]) {
      const target = declaration(`type Limit = Restricted(Int, n => n ${operator} ${bound}) end type`);
      for (const [input, member] of [[bound - 1n, true], [bound, boundary], [bound + 1n, false]] as const) {
        assert.deepEqual(evaluateIntegerMembership(target, input), { kind: "evaluated", member });
      }
    }
  }
});

test("unsupported types, predicates and inputs never evaluate as membership", () => {
  for (const source of ["type T = Literal(4) end type", "type T = Int end type",
    "type T = Restricted(Int, x => x < 5 and x >= 0) end type", "type T = Restricted(Int, x => x < 4 + 1) end type",
    "type T = Restricted(Int, x => x <= -(5)) end type", "type T = Restricted(Int, x => x.y < 5) end type",
    "type T = Restricted(Int, x => 5 > x) end type", "term T:Int = 0 end term"]) {
    const result = evaluateIntegerMembership(declaration(source), 5n);
    assert.equal(result.kind, "unsupported", source);
    assert.equal(result.span.file, "bounds.uv");
  }
  const target = declaration("type T = Restricted(Int, x => x < 5) end type");
  // Deliberately invoke the JavaScript boundary without TypeScript's type check.
  assert.equal(Reflect.apply(evaluateIntegerMembership, undefined, [target, 4]).kind, "unsupported");
});
