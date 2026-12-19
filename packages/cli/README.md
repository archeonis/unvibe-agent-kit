# Unvibe CLI

Install `@archeonis/unvibe-cli` as a project dev dependency from GitHub Packages.
It provides the `unvibe` executable; it does not modify project scripts.

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe obligations list
npm exec -- unvibe obligations status
npm exec -- unvibe obligations evaluate
npm exec -- unvibe obligations review RELATION_ID OBLIGATION_ID BINDING_ID
```

`validate` checks syntax and supported static rules. It accepts repeatable
`--entry` and `--module-source MODULE=FILE` options. It replaces the old
`unvibe-validate` executable.

The obligations commands load exactly one of `obligations.config.mjs`, `.js`,
`.mts` or `.ts` in the current working directory. TypeScript configuration uses
Node's native type stripping, so keep it to erasable syntax. Default-export the result of `createObligationWorkflow()` from
`@archeonis/unvibe-check`. Declare that package as a direct dependency if your
project imports it. See the [relation workflow example](https://github.com/archeonis/unvibe-agent-kit/blob/main/packages/check/README.md#relation-obligations-with-the-cli).

List and status do not write to disk. Status exits with 1 if the inventory has
changed or an obligation lacks current corroboration. Evaluate and review
update `proof-obligations.lock`; evaluation does not approve a review.
Use `--json` for machine-readable output, or `list --details` to include
statements and artifact paths. Usage or configuration errors in obligations
commands exit with 2.
