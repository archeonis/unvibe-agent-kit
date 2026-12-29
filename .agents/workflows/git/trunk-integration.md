---
type: Policy
description: Defines local task isolation and Agent OS delivery.
tags: [git, agents, integration]
---
# Trunk integration policy

Use one dedicated checkout per independently integrable assignment. Continue implementation, tests, documentation and review fixes in that checkout. Read-only inspection and status checks can use the current checkout. Keep unrelated work and preexisting changes separate.

Verify each cohesive increment and use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), for example `fix(verification): handle empty input`. Keep tests and generated artifacts with the changes they verify or represent.

Follow the [delivery playbook](request-integration.md) for the exact tested revision. Use Agent OS Inbox for required maintainer review, including changes to the integration workflow or its trusted test gate. Respect draft and local-only scope. GitHub Packages releases require separate explicit authorization.

The merge workflow chooses checks from the exact merge diff. Allowlisted prose uses the documentation gate. Recognized code and test areas run their affected suites, and shared or unrecognized changes use the full gate. Each route uses the same tested commit and atomic ref checks. See the [CI test inventory](../../../.github/ci-test-inventory.md).
