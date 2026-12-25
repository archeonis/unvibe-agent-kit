# Mutation calibration

The experiment exercises two specification changes and five implementation
changes on a frozen set of cases. The specification oracles use the retained
permit decision and numeric boundary. The implementation oracles are the
ordinary Unvibe CLI checks for the fixture's unchanged specification.

~~~sh
npm ci
npm run build
node evals/mutation/run.mjs --state /tmp/unvibe-mutation-calibration --stop-after 3
node evals/mutation/run.mjs --state /tmp/unvibe-mutation-calibration
~~~

Pick a new state directory for a new Git revision or changed experiment.
A checkpoint pins the revision, source digest, edit identity, scope, profile,
and seed. Each attempt starts with a separate copy of the clean fixture.
The runner excludes previous verification records. Continuing the same
state directory reads the completed rows and runs the rest. The
**reproduction** entry on each row invokes just that mutant at its recorded
seed and scope. Check out the report's **sourceRevision** and use a fresh
**--state** path to execute it again. Reusing the same path resumes that case
and may return its completed checkpoint.

The two columns compare the same eligible cases. The **before** column is
a paired comparison using point-contract validity for specification changes.
The **after** column compares the independently approved observation or
portable trace. Implementation checks are the same in both columns.
Unresolved and equivalent rows are excluded from both scores. Trials
record the time spent checking the clean baseline, its repeat, the mutant,
its repeat, and any separate replay. The budget is 15 seconds per attempt.
Timing is kept separate from deterministic observations.

A completed PBT or MBT baseline supplies evidence of observed cases and
can leave the proof result open. The report counts a violation only with a
matching baseline and fresh independent repeat or a rechecked sampling path.
For a deterministic PBT domain case the report preserves the named case and
the isolated repeat. MBT retains its externally reproduced seed and path.
A timeout, incomplete campaign, unstable result or missing witness stays
unresolved. Reviewed equivalence applies only to the exact named mutant
and authored carrier. The score divides detected mutants by detected plus
survived mutants.

The survivor changes an input outside the current carrier. Its report
records a concrete follow-up to check whether that input belongs in the
public precondition before broadening the sample. This experiment measures
discrimination in the authored cases.
