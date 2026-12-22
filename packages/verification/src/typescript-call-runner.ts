import { pathToFileURL } from "node:url";

/**
 * Child process of `callSession`. It reads one JSON request on stdin, imports the tracked module in a fresh module graph, runs the steps in order and
 * writes one JSON line on stdout. The parent bounds it by a deadline and kills its process group, so a hang, an exit or leaked state cannot reach it.
 */
type Argument = { lit: unknown } | { stub: { returns: unknown } | { echo: number } } | { ref: string } | { record: Record<string, Argument> } | { list: Argument[] };
type Step = { call: string | { ref: string; method: string }; args: Argument[]; as?: string };
type Request = { file: string; steps: Step[] };

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const { file, steps } = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Request;
const results = new Map<string, unknown>();
const value = (argument: Argument): unknown => {
  if ("lit" in argument) return argument.lit;
  if ("stub" in argument) { const stub = argument.stub; return "returns" in stub ? () => stub.returns : (...given: unknown[]) => given[stub.echo]; }
  if ("ref" in argument) return results.get(argument.ref);
  if ("record" in argument) return Object.fromEntries(Object.entries(argument.record).map(([key, item]) => [key, value(item)]));
  return argument.list.map(value);
};
const report = (body: object) => process.stdout.write(`${JSON.stringify(body)}\n`, () => process.exit(0));
try {
  const module = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
  let failure: { message: string; actual: string } | undefined, setup: string | undefined, last: unknown;
  try {
    for (const step of steps) {
      const values = step.args.map(value);
      let target: unknown, holder: unknown;
      if (typeof step.call === "string") {
        target = module[step.call];
        if (typeof target !== "function") { setup = `The tracked module does not export a function ${step.call}`; break; }
      } else {
        holder = results.get(step.call.ref);
        target = (holder as Record<string, unknown> | null | undefined)?.[step.call.method];
        if (typeof target !== "function") { setup = `${step.call.ref} has no method ${step.call.method}`; break; }
      }
      const result = await Reflect.apply(target as () => unknown, holder, values);
      last = result;
      if (step.as) results.set(step.as, result);
    }
  } catch (error) {
    let actual = "";
    try { actual = typeof error === "object" && error !== null && "actual" in error ? JSON.stringify((error as { actual: unknown }).actual) ?? "" : ""; } catch { actual = ""; }
    failure = { message: error instanceof Error ? error.message : String(error), actual };
  }
  report(setup !== undefined ? { setup } : failure ? { outcome: "threw", ...failure } : { outcome: "returned", result: (() => { try { return JSON.stringify(last) ?? ""; } catch { return ""; } })() });
} catch (error) {
  report({ setup: `The tracked module cannot be loaded: ${error instanceof Error ? error.message : String(error)}` });
}
