# 08 · DES and final cutover

[Project context](../../README.md#project-context) · [Prerequisite parity gate](../07-quality/q03.md) · [Target architecture](../../architecture/README.md)

## Why this package exists

After the existing scope is fully covered, use discrete-event simulation to evaluate environment interactions before implementing the modeled system. Sessions couple the environment machines and subject. The closing task decides whether the complete successor satisfies the replacement gate.

## Inputs and ownership

Start only with the Q03 parity baseline and the existing canonical timed and protocol semantics. Own discrete environment modeling, admitted event scheduling, time and resource assumptions, replay, alternative comparison and calibration against the SUT. Reuse an existing engine or components when they meet the contract. Treat specialized timed or probabilistic analysis as an evaluated need within the package, with evidence kept distinct from simulation.

## Handoff and completion

Show a reproducible scenario with tied events, failure or recovery, and a calibrated SUT comparison. Recheck the full catalog, the real .uv bindings and every installed surface on the final candidate. Exercise rollback before replacement. Activation and publication follow their own authorization.

## Tasks

- [D01 · Model environment machines and sessions](d01.md)
- [D02 · Compose and check the DES scheduler](d02.md)
- [D03 · Compare alternatives and calibrate](d03.md)
- [D04 · Evaluate specialized formal analysis](d04.md)
- [D05 · Recheck the complete candidate and cutover](d05.md)
