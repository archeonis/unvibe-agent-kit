// An independent ESM instance prevents process-global Fast-check settings and
// hooks installed by a project's own tests from changing verifier runs.
const url = new URL(import.meta.resolve("fast-check"));
url.searchParams.set("unvibe-runner","1");
export const fastCheck: typeof import("fast-check") = await import(url.href);
