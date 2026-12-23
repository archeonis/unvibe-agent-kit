import { execFile } from "node:child_process";
import { realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
type NodeTestOutcome = "passed" | "violation" | "inconclusive";

export type NodeTestBindingOptions = Readonly<{
  id: string;
  file: string;
  /** Exact test names; each must run exactly once. */
  tests?: readonly string[];
  /** Regular expression sources matched against the whole test name, for generated tests; each must match at least one test. */
  patterns?: readonly string[];
  /** Implementation files the tests exercise. Defaults to the relation's subject. */
  subject?: readonly string[];
  inputs?: readonly string[];
  timeoutMs?: number;
}>;

const reporter = fileURLToPath(new URL("./node-test-reporter.js", import.meta.url));
type Event = { type: string; kind?: string; name?: string; file?: string; skipped?: boolean; failure?: string; code?: string };

/** Bind exact, unique Node test names from one project-owned test file. */
export function bindNodeTest({ id, file, tests = [], patterns = [], subject, inputs = [], timeoutMs = 30_000 }: NodeTestBindingOptions) {
  const expected = new Set(tests);
  const generated = [...new Set(patterns)].sort();
  if (expected.size + generated.length === 0 || expected.size !== tests.length || generated.length !== patterns.length ||
      [...tests, ...patterns].some((name) => !name.trim()) || !Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
    throw new TypeError("Provide distinct nonempty test names or patterns and a valid timeout");
  }
  const matchers = generated.map((source) => { try { return new RegExp(`^(?:${source})$`); } catch (cause) { throw new TypeError(`Invalid test name pattern: ${source}`, { cause }); } });
  const selected = (name: string) => expected.has(name) || matchers.some((matcher) => matcher.test(name));
  const pattern = [...[...expected].map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), ...generated].map((source) => `^(?:${source})$`).join("|");
  async function runDetailed({projectRoot}: Readonly<{projectRoot:string}>): Promise<
    {outcome:"passed" | "violation"} | {outcome:"inconclusive" | "execution-fault";reason:string}
  > {
    const incomplete = (reason: string) => ({outcome:"inconclusive" as const,reason});
    const fault = (reason: string) => ({outcome:"execution-fault" as const,reason});
    try {
      const root = await realpath(projectRoot);
      const path = await realpath(resolve(root, file));
      const rel = relative(root, path);
      if (!rel || isAbsolute(rel) || rel === ".." || rel.startsWith(`..${sep}`) || rel.split(sep).join("/") !== file || !(await stat(path)).isFile()) return incomplete("The selected Node test file is unavailable");
      const env = { ...process.env, NODE_OPTIONS: "" };
      // A parent node:test process marks its own worker with a private reporter protocol.
      delete (env as NodeJS.ProcessEnv).NODE_TEST_CONTEXT;
      const result = await new Promise<{ text: string; status: number }>((accept, reject) => {
        execFile(process.execPath, ["--test", "--test-isolation=none", "--test-reporter", reporter, `--test-name-pattern=${pattern}`, "--", path],
          { cwd: root, timeout: timeoutMs, killSignal: "SIGKILL", maxBuffer: 4 * 1024 * 1024, windowsHide: true,
            env }, (error, stdout, stderr) => {
            if (stderr.trim() || (error && (error.code !== 1 || error.killed || error.signal))) reject(error ?? new Error(stderr));
            else accept({ text: stdout, status: error ? 1 : 0 });
          });
      });
      const events: Event[] = result.text.trim().split(/\r?\n/).map((entry) => JSON.parse(entry));
      if (events.at(-1)?.type !== "test:summary" || events.filter(({ type }) => type === "test:summary").length !== 1) return fault("The Node test runner did not produce one terminal report");
      const seen = new Set<string>();
      let failures = 0;
      for (const event of events.slice(0, -1)) {
        if (event.type !== "test:pass" && event.type !== "test:fail") return fault("Unsupported event in the Node test report");
        if (event.kind === "test" && event.name !== undefined && selected(event.name)) {
          if (event.skipped) return incomplete(`Selected Node test is skipped: ${event.name}`);
          if (event.file !== path || seen.has(event.name)) return incomplete(`Selected Node test did not run exactly once: ${event.name}`);
          seen.add(event.name);
          if (event.type === "test:fail") {
            if (event.failure !== "testCodeFailure" || event.code !== "ERR_ASSERTION") return fault(`Selected Node test failed outside an assertion: ${event.name}`);
            failures++;
          }
        } else if (event.type === "test:fail" && event.failure !== "subtestsFailed") return fault("The Node test process reported a failure outside the selected assertions");
      }
      if (![...expected].every((name) => seen.has(name)) || !matchers.every((matcher) => [...seen].some((name) => matcher.test(name)))) {
        return incomplete("At least one selected Node test was missing");
      }
      if (result.status !== (failures ? 1 : 0)) return fault("The Node exit status disagrees with its assertion report");
      return {outcome:failures ? "violation" : "passed"};
    } catch (error) {
      return fault(error instanceof Error ? error.message : "The Node test runner failed");
    }
  }
  return { id, files: [...new Set([file, ...inputs])], ...(subject ? { subject } : {}),
    selection: { method: "node:test", file, tests: [...expected].sort(), patterns: generated, timeoutMs }, runDetailed,
    async run(request: Readonly<{projectRoot:string}>): Promise<NodeTestOutcome> {
      const result = await runDetailed(request);
      return result.outcome === "execution-fault" ? "inconclusive" : result.outcome;
    },
  };
}
