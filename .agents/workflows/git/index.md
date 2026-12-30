# Agent OS repository work

Load `get_agent_os_skill` in your runtime. Use `get_task_delegation` or `get_task` to read the work, then use `check_assignment` with your logical session ID and current assignment. Match the repository and exact branch in the prepared checkout. If they differ, report the mismatch in Agent OS before editing or pushing.

Reuse the prepared checkout and native Git proxy. Use `get_git_proxy_access` as directed by the current skill if access needs setup or renewal. Record the exact tested commit and check results with `set_criterion`. Maintainer decisions belong in Agent OS Inbox. Follow task and integration status in Agent OS.

Keep independent assignments in separate checkouts. Preserve preexisting changes and leave runtime-owned checkout cleanup to the owner. For a Git-owned linked checkout, verify the integrated revision and retired task ref before removal. Match the exact registered path, branch and tip, stop other writers, and check for tracked, untracked and ignored changes. Preserve the checkout if any check fails.
