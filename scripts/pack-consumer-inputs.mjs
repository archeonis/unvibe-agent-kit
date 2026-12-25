const workspaces = (names) => names.flatMap((name) => ["-w", `@archeonis/unvibe-${name}`]);
export const consumerWorkspaces = workspaces(["language", "kernel", "verification", "agents", "cli", "plugin-api", "sut-api"]);
export const pluginWorkspaces = workspaces(["plugin-typescript", "plugin-pi-judge", "plugin-fast-check", "plugin-alloy", "plugin-tlc"]);
export const consumerTypeScriptVersion = "6.0.3";
export const consumerTools = ["fast-check@4.11.0", `typescript@${consumerTypeScriptVersion}`];
