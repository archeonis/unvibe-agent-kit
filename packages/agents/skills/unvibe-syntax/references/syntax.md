# Unvibe v7 syntax reference

The [ANTLR grammar](../../unvibe-specification/references/Unvibe.g4) is authoritative for surface syntax. The examples are complete parser inputs; they make no claim about linking, typing, or evaluation.

## Tokens and file structure

- Keywords and identifiers are case-sensitive. Identifiers start with an ASCII letter or `_`; subsequent characters may also include ASCII digits and subscript digits `₀`–`₉`. A quoted string is not a general replacement for an identifier, but it can appear where the grammar accepts a field name or pattern label.
- Strings use double quotes and JSON escapes. Decimal integers have no leading zero except for `0`; the `-` in `-1` is a unary operator. Other literal spellings include `true`, `false`, `null`, and `unit`.
- Use `//` for line comments and `/* ... */` for block comments. Indentation and line breaks do not delimit blocks. There are no braces or semicolons as block or statement delimiters.
- Top-level items are `import "./file.uv"`, `import Module.*`, and `module Name ... end module`. One file can contain several modules. Declarations go inside a module. Optional `describe "text"` or `description "text"` goes immediately before a module or declaration.
- `requires ... end requires` lists one or more `Module.Name` or `Module.*` references. `provides ... end provides` lists one or more bare identifiers. Neither list uses commas. `import Module.Name` and annotated `provides` entries are not v7 syntax.

```uv
import "./bounds.uv"
import Core.*

describe "Module and declaration forms"
module Example
    requires Bounds.Small Core.* end requires
    provides Count Default Below Identity Same end provides

    type Count = Bounds.Small end type
    term Default : Count = 1 end term
    predicate Below(n : Count, limit : Int) = n < limit end predicate

    refinement Identity(T : U₀)
        abstract : T
        concrete : T
        abstraction concrete end abstraction
    end refinement

    refinement Same
        abstract : Count
        concrete : Count
        gluing concrete = abstract end gluing
    end refinement
end module
```

## Declarations and expressions

`type`, `term`, `predicate`, and `refinement` are the four declaration forms. Each ends with `end` followed by its opening keyword. An optional parameter list follows the declaration name: `(x : T, y : U)`. Only `term` requires a result annotation before the declaration’s `=`. A `refinement` instead takes `abstract : ...` followed by `concrete : ...` and exactly one `gluing ... end gluing` or `abstraction ... end abstraction` block. There are no dedicated `operation`, `session`, or `law` declarations.

| Form | Surface syntax |
|---|---|
| Grouping and postfix | `(expr)`, `F(x, y)`, `value.field`, `value[expr]`; postfix forms may chain. |
| Binder arguments | `F(x => expr)` or `F((x, y) => expr)`. `=>` is a call-argument form, not a standalone expression. |
| Products and sums | `product x: T, y: U end product`, `sum A: T B: U end sum`. Commas between fields are optional. `exact` and `open` can prefix `product`. |
| Recursive form | `recursive X . T` |
| Collection literals | `[a, b]`, `set[a, b]`, `map a -> b, c -> d end map`; the empty forms are `[]`, `set[]`, `map end map`. |
| Conditional and binding | `if P then x else y`, `let n = x in y`. Neither has an `end` keyword. |
| Comprehensions | `collect list n in xs where P yield n end collect`; `set` uses the same form; `map` uses `yield k -> v`. Generators may also use `Tag(x) matches value` and are comma-separated. |
| Match | `match value case Tag(x) then x end case end match`. At least one `case`; each has its own closer. A pattern label can be a bare identifier or a string. |
| Quantifiers | `forall x : T, y in xs where P end forall`; `exists` uses the same binder forms and ends with `end exists`. |

```uv
module Expressions
    type Item = sum Some: Int None: Unit end sum end type
    type Row = exact product "item-id": Int value: Item end product end type
    type Bounded = Restricted(Int, n => n >= 0 and n < 10) end type

    term Examples(xs : List(Item)) : List(Int) =
        collect list item in xs, Some(n) matches item where n > 0 yield n end collect
    end term

    term Unwrap(item : Item) : Int =
        match item
            case Some(n) then n end case
            case None(u) then 0 end case
        end match
    end term

    predicate Ordered(xs : List(Int)) =
        forall n in xs where let next = n + 1 in n < next end forall
    end predicate
end module
```

## Precedence and common errors

From strongest to weakest: postfix forms; unary `-`; `*`; `+`, `-`, `++`; `union`, `intersection`, `difference`; comparison; `not`; `and`; `or`; `implies`; `iff`. `implies` groups to the right. Comparison includes `=`, `!=`, `<`, `<=`, `>`, `>=`, `in`, `not in`, `belongs to`, and `not belongs to`. A comparison takes at most one operator. Write `a < b and b < c`, not `a < b < c`.

The grammar distinguishes `expression` from the narrower `valueExpression`. Declaration bodies accept full expressions; parameter and result annotations use `valueExpression`. Bare `in` ends a `let` initializer, so use parentheses around membership when it is the initializer. Parenthesize a full `if` or `let` when it needs to sit inside an operator operand or a narrower grammar slot.

```uv
module Grouping
    predicate Contains(xs : List(Int)) = let hasZero = (0 in xs) in hasZero = true end predicate
    term Offset(n : Int) : Int = 1 + (if n < 0 then 0 else n) end term
end module
```

The chained comparison below is rejected. Write two comparisons joined by `and`.

```uv-invalid
module Broken
    predicate Between(a : Int, b : Int, c : Int) = a < b < c end predicate
end module
```

The next term omits its required result annotation. Insert `: Int` before `=`.

```uv-invalid
module Broken
    term Zero = 0 end term
end module
```

A declaration outside a module is rejected even when its own opening and closing keywords match. Wrap it in `module Name ... end module`.

```uv-invalid
type Value = Int end type
```
