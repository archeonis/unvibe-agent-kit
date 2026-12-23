const workspaces = (names) => names.flatMap((name) => ["-w", `@archeonis/unvibe-${name}`]);
export const consumerWorkspaces = workspaces(["language", "verification", "agents", "cli", "plugin-api"]);
export const pluginWorkspaces = workspaces(["plugin-typescript", "plugin-cli", "plugin-node", "plugin-pi-judge"]);
export const consumerTools = ["fast-check@4.11.0", "typescript@5.9.3"];
