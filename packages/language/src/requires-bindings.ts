import { has, nameOf, rules, tokens, type RuleNode, type Span } from "./model.ts";

type BindingLeaf = Readonly<{ path: readonly string[]; term: RuleNode; span: Span }>;

/** Section 14: a slot and decoded field path per equality, in source order. */
export function* requiresBindingLeaves(call: RuleNode): Generator<BindingLeaf> {
  function* leaves(value: RuleNode, path: readonly string[]): Generator<BindingLeaf> {
    if (has(value, "LBRACE")) {
      const children = rules(value, "bindingValue");
      for (const [i, name] of rules(value, "name").entries()) {
        yield* leaves(children[i], [...path, nameOf(name)]);
      }
    } else {
      yield { path, term: rules(value, "term")[0], span: value.span };
    }
  }
  for (const entry of rules(call, "binding")) {
    yield* leaves(rules(entry, "bindingValue")[0], [tokens(entry)[0].text]);
  }
}
