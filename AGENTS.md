# Repository instructions

- Unvibe is the only supported language. Do not add older parsers, compatibility modes, or reinterpret evidence from earlier language versions.
- Use Agent OS for task assignment, branch provisioning, acceptance, approval and integration into `main`. Use Conventional Commits, for example `fix(verification): handle empty input`. Verify each logically cohesive increment before committing. Do not mix unrelated refactors, language changes, and generated artifacts except where the artifacts belong to the same change. You may push each verified commit. Publishing requires explicit authorization.
- Keep syntax, linking, semantic formation, evaluation and verification evidence distinct. Report unsupported or incomplete judgments explicitly; never treat them as false, passed, or proved.

## Agent OS

- Load the current skill with `get_agent_os_skill`. Read the delegation or task with `get_task_delegation` or `get_task`. Use `check_assignment` with the logical session UUID and current assignment ID. Verify the repository, checkout path, and exact assigned branch before editing or pushing. Report mismatches in Agent OS.
- Use the prepared checkout and native Git proxy. Follow the skill for setup or renewal with `get_git_proxy_access`. Record the exact tested commit and check results with `set_criterion`. Maintainer decisions belong in Agent OS Inbox. Follow integration status in Agent OS.
- Isolate independent assignments and preserve existing changes. Leave runtime-owned checkout cleanup to its owner. Before removing a Git-owned linked checkout, verify integration, task ref retirement, and the exact registered path, branch, and tip. Stop other writers and preserve the checkout if it is locked, contains local changes or ignored files, or fails verification.
