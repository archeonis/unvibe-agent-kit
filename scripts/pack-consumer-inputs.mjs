const workspaces = (names) => names.flatMap((name) => ["-w", `@archeonis/unvibe-${name}`]);
export const consumerWorkspaces = workspaces(["language", "verification", "agents", "cli", "plugin-api"]);
export const pluginWorkspaces = workspaces(["plugin-typescript", "plugin-cli", "plugin-node", "plugin-oxlint", "plugin-pi-judge"]);
export const consumerTools = ["oxlint@1.98.0", "fast-check@4.11.0", "archunit@2.5.5", "typescript@5.9.3"];
