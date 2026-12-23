# Unvibe syntax

The bundled [ANTLR grammar](../../unvibe-specification/references/Unvibe.g4) defines surface syntax. Parsing does not establish visibility, formation, point membership, truth, or evidence.

## Files and declarations

- Use `.uv` for source files and literal source imports. Use `import "./support.uv"` or `import Support.*`; `import Support.Member` is not a source import.
- Put definitions inside `module Name ... end module`. A `requires` block contains qualified names or module wildcards; a `provides` block contains bare names. Neither block has comma separators.
- `describe "text"` may prefix a module or definition. A named definition is always `type Name` with an optional parameter list and optional `: Result` annotation, followed by `= expression end type`.
- Parameters use `name: Domain`, separated by commas. Types define predicates and values. Use `refinement Name ... end refinement` to select a truth, model, or concrete artifact obligation. [Refinement syntax](../../unvibe-specification/references/language-reference.md#refinement-declarations)

```uv
import "./support.uv"
describe "Example declarations"
module Example
    requires Support.Visible end requires
    provides Entry Select end provides

    type Entry = product item: Support.Visible, label: String end product end type
    type Select(x: Support.Visible): Entry =
        record item: x, label: "selected" end record
    end type
end module
```

## Expressions

- `product ... end product` describes an open domain. `record ... end record` constructs an exact record point. Both delimit fields with commas, as does `sum ... end sum`. There are no `exact product` or `open product` modifiers. Quote a field label that conflicts with a structural keyword.
- Collection literals are `[a, b]`, `set[a, b]`, and `map a -> b end map`. `collect` chooses `set`, `list`, or `map`, followed by comma-separated generators, optional `where`, and `yield`. A map yield has `key -> value`.
- `forall x : T where P end forall` binds over a type; `exists x in items where P end exists` binds over a collection. `match x case Tag(payload) then result end case end match` has one or more cases. A pattern generator uses `Tag(payload) matches source`.
- `Restricted(T, x => P)` and `fold(items, seed, (item, acc) => body)` use lexical binder arguments. An explicit variant construction uses `Variant("Tag", payload)`. Universe arguments such as `Quote(Int)` and domain expressions such as `El(A)` are syntax for ordinary calls; semantic rules determine when they are valid.
- Calls, field projection and indexing bind tighter than unary minus, then `*`, then `+`, `-`, and `++`, then infix set operations. Comparisons sit below these. `not`, `and`, `or`, `implies`, and `iff` bind in that order. `iff` and comparisons do not chain without grouping. When a top-level `in` would terminate a `let` initializer, parenthesize the initializer.
- `true` and `false` are Boolean literals. Use `Unit` and `Never` in truth-domain contexts. Strings use JSON escapes; standalone integers have no leading zeroes, and a negative integer is unary minus applied to a literal.

`parseSpecification(source, file)` retains tokens and ordered trivia with UTF-16 offsets. `unvibe parse FILE.uv` checks syntax only; use `unvibe validate` for linkage and supported structural checks.
