const workspaces = (names) => names.flatMap((name) => ["-w", `@archeonis/unvibe-${name}`]);
export const consumerWorkspaces = workspaces(["language", "verification", "agents", "cli", "plugin-api", "sut-api"]);
export const pluginWorkspaces = workspaces(["plugin-typescript", "plugin-pi-judge", "plugin-fast-check", "plugin-alloy", "plugin-tlc"]);
export const consumerTools = ["fast-check@4.11.0", "typescript@5.9.3"];
