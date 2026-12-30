# Unvibe

Unvibe gives coding agents and developers a shared, version-controlled specification of what software should do. Use `.uv` to describe allowed inputs and outcomes, protocols, relations between models and implementations, or source-code rules. The CLI derives checks from declared claims and records the evidence for review.

Use Unvibe directly from the CLI or Node API. The optional agent kit guides specification, implementation and assessment in Pi, Claude Code, Codex and ChatGPT. Use the project's existing test runner for independently derived checks when it fits the claim. [Agent installation](packages/agents/README.md)

## Get started

### GitHub Packages authentication

The npm packages require Node.js **26.15.0 or later**. Configure the `@archeonis` scope and authenticate with a GitHub account that has package access.

```sh
npm config set @archeonis:registry https://npm.pkg.github.com --location=user
npm login --scope=@archeonis --registry=https://npm.pkg.github.com --auth-type=legacy
npm install --save-dev --save-exact @archeonis/unvibe-cli@0.10.0 @archeonis/unvibe-plugin-fast-check@0.3.0
```

At the npm prompts, use your GitHub username and a classic personal access token with `read:packages`. Keep credentials in your user settings.

### Check a real function

Save this as `spec/next.uv`. The point contract defines the admissible inputs and the expected value.

```uv
module Next
  type Allowed = Restricted(Int,n=>n>=0 and n<=2) end type
  type Expected(n:Allowed): point Int = n+1 end type
  type Inputs:point Set(Allowed) = set[0,1,2] end type
  type Scope:point product kind:String,runs:Int end product = record kind:"inputs",runs:10 end record end type

  refinement IsSuccessor
    abstract operation Next.Expected end abstract
    concrete "../src/next.mjs"
    carrier Next.Inputs
    scope Next.Scope
  end refinement
end module
```

Save the implementation as `src/next.mjs`. Node receives Unvibe integers as `bigint`.

```js
export default function next(n) { return n + 1n; }
```

```sh
npm exec -- unvibe validate --root . --semantics
npm exec -- unvibe verify --list --json
npm exec -- unvibe verify --obligation Next.IsSuccessor --json
```

Validation checks syntax, linking and supported formation. Verification runs examples and property-based tests against the exported function and records results in `proof-obligations.lock`. Change `n + 1n` to `n + 2n` to see a refutation. Read each check's verdict and evidence basis in the report. An obligation with a required empirical check can stay open after sampling finds no counterexample. [CLI reference](packages/cli/README.md)

Specify a sampling goal with a `.uv` predicate over actual calls or traces. The predicate directs case selection and is checked against the execution evidence. [PBT and MBT coverage](examples/sampling-coverage.md)

## Choose evidence for your claim

The clauses below go inside `.uv` refinement declarations. Link a `scope` point for scoped checks and a `carrier` where the check needs a finite set of values. Use `concrete` for the artifact path relative to the declaring file or link an `observation` type for an external projection.

| What to check | How to state or bind it | What runs |
| --- | --- | --- |
| A predicate on the spec | `abstract truth Model.Claim end abstract` | The Unvibe evaluator or a registered model checker for supported finite scalar, set and relation formulas |
| At least one admissible initial value | `abstract inhabitation Counter.InitialDomain end abstract` | The model checker searches the selected finite domain and Unvibe rechecks any witness |
| A defined and admissible result for admitted inputs | `abstract constructive Next.Expected end abstract` with a finite signature or a linked `cases` declaration | The model checker searches for admitted arguments and construction failures. Unvibe rechecks saved failures against the point contract |
| An invariant, deadlock freedom, or eventual response | `abstract safety Switch.Model end abstract`, `abstract deadlock Switch.Model end abstract`, or `abstract leadsTo Switch.Model Switch.Pending Switch.Done end abstract` | TLC checks the projected state graph. Leads-to uses a complete finite graph and can include fairness assumptions |
| Reach a state or check event order | `abstract reachability Switch.Model Switch.Done end abstract` or an event rule using `precedence`, `neverAfter` or `atMostOnce` | The state checker returns a path to the target or a path that violates the event rule. Event rules correlate visible events by a linked `key` point function |
| A concrete model simulates an abstract one | `abstract simulation Transfer.Mapping end abstract` over a `Behavior.MappedRefinement` | Alloy checks the weak simulation relation. TLC checks silent divergence and, when requested, deadlock freedom |
| A function or stateful implementation conforms | `abstract operation Next.Expected end abstract` for a function, or `abstract behavior Switch.Model end abstract` with `gluing` for a machine. An explicit `initial` and `step` binding also works | Examples and fast-check PBT for calls. MBT and targeted PBT for traces. `--trace-coverage` can exhaust admitted prefixes for a deterministically resettable Step binding without passive events |
| TypeScript style, architecture or metrics | `abstract predicate SourceRules.OneStatement end abstract` or a predicate over `Dependency.ScopedEdge` or `Metrics.Function` | The TypeScript plugin extracts typed observations. Unvibe evaluates the declared rule on the selected source scope |
| Qualitative criteria for written material | `abstract predicate Documentation.Accepted end abstract` over `Judge.Assessment` | An authorized Pi Judge setup supplies cited findings. Unvibe evaluates the acceptance predicate |

See the worked model, AST rule and replay commands in [Verification examples](examples/claims.md). For participant roles, protocol composition and other modeling vocabularies, see the [standard library guide](packages/agents/skills/unvibe-specification/references/stdlib-modeling.md).

## Architecture

```mermaid
flowchart LR
    UV[".uv specs and standard library"] --> Lang["Language: parse, link, form, evaluate"]
    Lang --> Verify["Verification: select obligations and check evidence"]
    Spec["Linked scopes and concrete artifacts"] --> Verify
    CLI["CLI or Node API"] --> Verify
    Verify <-->|Plugin API| Tools["Model checkers, observers and samplers"]
    Verify --> State["Reports and proof-obligations.lock"]
```

The **Language** package owns `.uv` syntax, linking, formation, typed values and executable semantics. **Kernel** runs validation, verification and generation. It resolves artifacts and linked scopes, loads plugin capabilities on demand and records evidence. The **SUT API** defines the state-observation hook for stateful implementations. The **Plugin API** defines the type-only contracts for external engines, typed observations, sampling and artifact generation. Alloy and TLC check supported model fragments. Observation plugins map external artifacts into `.uv` vocabulary, and the fast-check plugin supplies generation and shrinking. The **CLI** exposes the kernel workflows and replay. **Agents** distributes skills and roles independently of executable tooling. [Plugin contract and selection](packages/kernel/README.md#plugin-registration-and-selection)

Model checkers are optional packages with Java engines configured in the project. Source and qualitative observers can have their own tool and setup requirements. `verify --list --json` reports the selected check, evidence basis and scope. [Register Alloy and TLC](packages/kernel/README.md#external-model-checker-contract) · [Plugin API](packages/plugin-api/index.d.mts)

## Scope and limits

- **Model evidence** applies to the selected specification, supported translation, carrier and scope. A depth bound covers paths through that depth. A complete finite graph can establish the configured graph property under its stated assumptions. Feasibility, point construction and refinement preservation are separate claims.
- **Backend limits** include Alloy’s supported finite collection fragment and exact encodings up to 12 bits for integer truth and inhabitation. TLC can use a `Behavior` projection or generate successors from an initial and next-state predicate on a finite state carrier. The symbolic fragment supports safety, reachability, deadlock and leads-to. Leads-to requires a finite scope and can include fairness assumptions.
- **Implementation evidence** depends on the actual binding. Examples, PBT and MBT exercise selected calls and traces. A reproducible violation can refute the claim. Scoped exhaustive conformance requires independently justified coverage of reset, determinism and observed inputs and outputs.
- **Observation evidence** covers the selected material and the facts the configured observer supplies. A resolved TypeScript edge is a static observation. Cited Pi findings support a qualitative assessment. Runtime behavior needs runtime evidence.
- **Open obligations** include unsupported translations, unavailable observations, missing capabilities for model checks and exceeded budgets. Changes to tracked inputs can make recorded evidence stale. Review the current verdict, scope and basis together.
- **Trust** matters when running Node bindings or plugins. Use dependencies and project code you trust. Agent roles operate within the host's permissions.

## Repository guides

For repository contributions, use [Agent OS](.agents/workflows/git/index.md) to verify your assignment, work in the prepared checkout, and submit evidence for the tested revision. Use Conventional Commits.

- [Language and TypeScript API](packages/language/README.md)
- [Verification and plugin setup](packages/kernel/README.md)
- [CLI commands and evidence replay](packages/cli/README.md)
- [Agent installation and runtime smoke tests](packages/agents/README.md)
- [Regression fixtures](evals/fixtures/README.md) and [agent evaluation scenarios](evals/scenarios.md)
- [Publishing and clean registry tests](PUBLISHING.md)

From the repository root, use `npm ci`, `npm run build` and `npm test`. Use `npm run pack:check` to check the agent package contents. Run `npm run prepare:pack-cache` followed by `npm run test:pack` for a clean tarball installation. The build regenerates packaged roles and copied language references from their canonical sources.

[Apache License 2.0](LICENSE)
