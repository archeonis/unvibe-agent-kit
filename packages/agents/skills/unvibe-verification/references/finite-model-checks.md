# Check finite model evidence

Register TLC in `package.json` with a setup module that pins the JAR digest. Simulation also needs Alloy. See the [package setup](../../../../verification/README.md#external-model-checker-contract).

Start with the [Switch transition model](../../unvibe-specification/references/stdlib-modeling.md#specify-transitions-and-participant-interaction). Save it as `spec/switch.uv`. Add the following declarations inside `Switch`, before its closing `end module`.

```uv
  type Safe(s:Int) = s>=0 and s<=1 end type
  type Written: point Set(Int) = set[0,1] end type
  refinement SafeSwitch
    abstract safety Switch.Model end abstract
    scope "./switch.model.json"
  end refinement
```

Save as `spec/switch.model.json`.

```json
{
  "scope": { "kind": "finite" },
  "invariant": "Switch.Safe",
  "witness": "Switch.Written"
}
```

Run `unvibe verify --obligation Switch.SafeSwitch --json`. The checker checks initial states, the invariant and transition closure against the linked model. Remove the `witness` field to generate an exact reachable-state witness. Change the scope to `{ "kind": "depth", "maxSteps": 1 }` to cover all paths through one transition. Depth zero checks every initial state, and a silent transition consumes one step. The finite scope includes outgoing edges from terminal states.

An exact witness records each state's shortest distance and a parent at the preceding distance. An authored exact witness is a record whose `states` field is a set of records. Each record has `state` and `depth`, and non-root records also name their predecessor with `parent`. For the Switch the exact witness is:

```uv
  type Exact: point product states:Set(product state:Int,depth:Int end product) end product =
    record states:set[record state:0,depth:0 end record,
      record state:1,depth:1,parent:0 end record] end record
  end type
```

Set `witness` to `Switch.Exact` to check this witness in either scope. A plain closed set witness applies in the finite scope.

To replay a reported witness or violation path, save the check's `result.detail.evidence` object as JSON next to the manifest. Set `"replay": "./saved.json"` in the same manifest and remove `witness` if present. Run the same obligation. The checker validates the saved evidence with the same model, invariant and scope. The evidence's numeric node and edge positions refer to the canonical graph under the recorded identity. A violation report also prints the sequence of states. A malformed witness result is invalid. If search reaches `scope.workLimit` before establishing coverage, the result stays open.

For models that use scoped enumeration, add `scope.evaluationCarrier` with `declaration` and `provenance`. Name a parameterless `.uv` set point and state why it supplies the full candidate domain for the selected evaluation. The result is conditional on that declared carrier. The carrier for the bundled handshake contains its wire payload `7`.

For simulation, declare `abstract simulation Module.Mapping end abstract` in the refinement. Use the same `scope` clause with `{ "scope": { "kind": "finite" } }`. The point has the bundled `Behavior.MappedRefinement` type. Name a `witness` declaration of concrete-to-abstract pairs or let Alloy search for an accepted relation. Alloy verifies membership in the gluing relation, weak transition matches, both initial-state obligations, input preservation and termination correspondence. TLC checks the absence of silent divergence. Set `requireProgress` in the manifest to require deadlock freedom as well. This check establishes the existence of an accepted relation under those conditions. Rejection of a supplied relation refutes that proposed witness.

Use `abstract deadlock Switch.Model end abstract` to check reachable nonterminal states for deadlock. Use `abstract leadsTo Switch.Model Switch.Pending Switch.Done end abstract` with a finite scope to check that each pending state is eventually followed by a done state. Set `fairness` to an array of weak or strong actions. Each action names a two-state predicate in the specification.

A missing plugin leaves the obligation open. If a replay file uses the retired evidence format, remove `replay` and rerun the obligation to save new evidence.

The finite model result has the `selected-specification` evidence basis. An implementation's execution evidence comes from its concrete refinement and observation boundary.

For feasibility, use `abstract inhabitation Module.InitialDomain end abstract`
in a finite scope. Alloy supports finite integer domains. For a point
contract, use `abstract constructive Module.Result end abstract` in a finite
scope. Set `argumentCases` in the scope manifest to a declaration of a set
of argument records and explain the selected carrier in `provenance`. Each
record names the contract parameters. The verifier checks for admitted
inputs, a defined result for each one and admission under the declared result
type. Keep the scope explicit when reporting the verdict.
