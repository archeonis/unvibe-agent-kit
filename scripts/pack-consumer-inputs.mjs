export const consumerWorkspaces = ["language", "verification", "agents", "cli"]
  .flatMap((name) => ["-w", `@archeonis/unvibe-${name}`]);
export const consumerTools = ["oxlint@1.98.0", "fast-check@4.11.0", "archunit@2.5.5"];
