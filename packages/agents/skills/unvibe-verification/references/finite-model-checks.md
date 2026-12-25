# Check finite model evidence

A model refinement can link its scope and evaluation carrier directly. Declare the scope as a parameterless record point with `kind: "finite"` or `kind: "depth"`. Include `maxSteps` for a depth scope. A carrier, when needed, is a parameterless set point. A safety claim links its invariant as a predicate.

```uv
  type SafetyScope:point product kind:String,maxSteps:Int end product =
    record kind:"depth",maxSteps:3 end record
  end type
  refinement SafeWithinThree
    abstract safety Protocol.Model end abstract
    scope Protocol.SafetyScope
    carrier Protocol.WireValues
    invariant Protocol.Safe
  end refinement
```

Omit the carrier clause when the model does not need an explicit evaluation carrier. Link an authored proof witness with `witness Module.Witness`, or recheck saved evidence from the project root using `unvibe verify --obligation Module.Refinement --model-replay path/to/evidence.json`. The latter reads evidence for the selected obligation and keeps the model and its scope intact.


Register TLC in `package.json` with a setup module that pins the JAR digest. Simulation also needs Alloy. See the [package setup](../../../../verification/README.md#external-model-checker-contract).

Start with the [Switch transition model](../../unvibe-specification/references/stdlib-modeling.md#specify-transitions-and-participant-interaction). Save it as `spec/switch.uv`. Add the following declarations inside `Switch`, before its closing `end module`.

```uv
  type Safe(s:Int) = s>=0 and s<=1 end type
  type Written: point Set(Int) = set[0,1] end type
  type Scope: point product kind:String end product = record kind:"finite" end record end type
  refinement SafeSwitch
    abstract safety Switch.Model end abstract
    scope Switch.Scope
    invariant Switch.Safe
    witness Switch.Written
  end refinement
```

Run `unvibe verify --obligation Switch.SafeSwitch --json`. The checker checks initial states, the invariant and transition closure against the linked model. Remove the `witness` clause to generate an exact reachable-state witness. Change the scope point to `record kind:"depth",maxSteps:1 end record` with a matching point type to cover all paths through one transition. Depth zero checks every initial state, and a silent transition consumes one step. The finite scope includes outgoing edges from terminal states.

An exact witness records each state's shortest distance and a parent at the preceding distance. An authored exact witness is a record whose `states` field is a set of records. Each record has `state` and `depth`, and non-root records also name their predecessor with `parent`. For the Switch the exact witness is:

```uv
  type Exact: point product states:Set(product state:Int,depth:Int end product) end product =
    record states:set[record state:0,depth:0 end record,
      record state:1,depth:1,parent:0 end record] end record
  end type
```

Set `witness` to `Switch.Exact` to check this witness in either scope. A plain closed set witness applies in the finite scope.

To replay a reported witness or path, save the check's `result.detail.evidence` object as JSON and pass its project-relative path with `--model-replay`. Select the exact obligation with `--obligation`. The checker validates the evidence against the same model, claim and scope. New path evidence identifies each step by its source, target and event. Identical parallel edges retain the numeric evidence form, which is pinned to the original checker. Reports also include the sequence of states. A malformed witness result is invalid. If search reaches the scope's `workLimit` before establishing coverage, the result stays open.

For models that use scoped enumeration, link a parameterless `.uv` set point with the `carrier` clause. The result is conditional on that declared carrier. The carrier for the bundled handshake contains its wire payload `7`.

For simulation, declare `abstract simulation Module.Mapping end abstract` in the refinement and link a finite scope. The mapping point has the bundled `Behavior.MappedRefinement` type. Name a `witness` declaration of concrete-to-abstract pairs or let Alloy find an accepted relation. Alloy verifies gluing membership, weak transition matches, both initial-state obligations, input preservation and termination correspondence. TLC checks the absence of silent divergence. Set `requireProgress:true` in the scope point to require deadlock freedom as well. Rejection of a supplied relation refutes that proposed witness.

Use `abstract deadlock Switch.Model end abstract` to check reachable nonterminal states for deadlock. Use `abstract leadsTo Switch.Model Switch.Pending Switch.Done end abstract` with a finite scope to check that each pending state is eventually followed by a done state. Set `fairness` in the scope point to a list of records with `kind` and `action`. Each weak or strong action names a two-state predicate in the specification.

Use `abstract reachability Switch.Model Switch.Done end abstract` to find a path to a state satisfying `Switch.Done`. The initial state can itself be the target. An exhaustive finite search can establish that no target is reachable. A depth-limited search that ends without a target leaves the obligation open.

A state relation can generate transitions from a finite state carrier. Name the state domain after `safety`, `reachability`, `deadlock` or `leadsTo`. Link `initial` and `next` predicates plus an optional `terminal` predicate. Each parameter uses the named state domain. The checker generates successors during search. The symbolic path identifies transitions by the pair of states. For a recovery claim, make faults and recovery explicit in `next`. Use fairness only when the protocol assumes progress from the named actions.

```uv
  refinement ReachDone
    abstract reachability Protocol.State Protocol.Done end abstract
    scope Protocol.Scope
    carrier Protocol.States
    initial Protocol.Initial
    next Protocol.Next
    terminal Protocol.Terminal
  end refinement
```

For visible events, declare predicates over the event record with `direction`, `label`, `input` and `output` fields. `direction` is a string with value `input` or `output`. Link a one-event point function with `key` to correlate events by an integer, string or boolean point.

```uv
  refinement ReplyOrder
    abstract precedence Protocol.Model Protocol.Request Protocol.Reply end abstract
    scope Protocol.Scope
    key Protocol.RequestId
  end refinement
```

`precedence` requires a matching first event at an earlier step for every matching second event with the same key. `neverAfter` forbids the second event after the first for that key. `atMostOnce` takes the model and one event predicate and forbids a second match for a key along the same execution. Silent steps leave the recorded event history intact.

A missing plugin leaves the obligation open. To replace evidence in a retired format, rerun the obligation without replay and save the new evidence. Version 3 assignments replay against the original `.uv` declaration and selected scope.

Run a validated finite input path against a concrete behavior by selecting the
concrete obligation and naming the source model obligation. Save the source
check's evidence object first.

```bash
unvibe verify --obligation Protocol.Implementation \
  --model-case-from Protocol.ReachDone --model-replay evidence.json
```

The verifier rechecks the saved path before importing the SUT. It then checks
the selected command sequence, outputs and states. A symbolic step needs one
matching transition in the concrete behavior. A different admissible route
leaves this example open. The result covers the selected example and supplies
empirical evidence for that execution.

Select a concrete operation with `--obligation` and use the same command with
an `inhabitation` obligation as the source to run a deterministic property
case. The verified witness must belong to the operation carrier and the
operation contract must admit it. The expected result comes from the operation
contract. The report identifies the case and repeats any observed mismatch.

The finite model result has the `selected-specification` evidence basis. An implementation's execution evidence comes from its concrete refinement and observation boundary.

For feasibility, use `abstract inhabitation Module.InitialDomain end abstract`
in a finite scope. The model checker supports finite integer and set domains.
For relations, quantify over sets of record points with a finite element domain,
for example `Set(Union(record first:0,second:1 end record,record first:1,second:0 end record))`.
Link a carrier of whole relation values when restricting the check to a supplied set of relations.
For `Relation.Value` and `Graph` laws, parameterize the stdlib with `Quote` of
a finite domain. The checker follows the linked definitions, including set
comprehensions and bounded `repeat`. A product with unrestricted extra fields
does not supply a finite inferred domain. Use `Collection.FieldSet` to close it.
For a point contract, use `abstract constructive Module.Result end abstract`
in a finite scope. Omit `cases` to search directly over a supported finite
signature. For explicit tuples, link a set of argument records with `cases`.
Each record names the contract parameters. The verifier checks for admitted
inputs, a defined result for each one and admission under the declared result
type. Replay a reported failure to check its assignment against the original
point contract. Keep the scope explicit when reporting the verdict.

For inclusion between two finite contract domains, declare a truth claim over
`Refinement.Included(Quote(Allowed),Quote(Provided))`. Link the finite carrier
whose points the two domains can observe. Include a separate inhabitation
claim when the provided domain must admit at least one value.
