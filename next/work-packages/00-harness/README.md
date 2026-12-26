# 00 · Harness and production baseline

[Project context](../../README.md#project-context) · [Target architecture](../../architecture/README.md)

## Why this package exists

The successor needs an oracle that survives replacing the tool under development. The current published Unvibe runs the acceptance harness, and the successor is the implementation being checked. Where both versions could share an error, use independently expected cases for selected judgments and observable behaviors.

## Inputs and ownership

Start with the exact current release, its packages and public entry points, the existing specs and fixtures, and the successor's boundaries. This package owns the reproducible baseline, the first observable plugin/evidence slice and the isolated candidate build path. Current-version CI already isolates successor-only changes. Register candidate checks through the reviewed workflow path. Verify tool and package identities rather than inferring them from working-tree revisions.

## Handoff and completion

Deliver the baseline matrix, an accepted and a defective reference case checked by the pinned harness, and candidate runner discovery that leaves existing publication targets isolated. Kernel implementers consume the first slice without borrowing its oracle from the successor. Surface and quality work reuse the same baseline observations.

## Tasks

- [H01 · Freeze the release baseline](h01.md)
- [H02 · Derive the first conformance harness](h02.md)
- [H03 · Register isolated candidate CI and packaging](h03.md)
