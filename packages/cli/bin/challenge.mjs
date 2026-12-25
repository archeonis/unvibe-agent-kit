import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

function traceText(trace, pretty) {
  console.log(`  start ${pretty(trace.start)}`);
  for (const { event, to } of trace.edges) {
    if (event.kind === "silent") console.log(`  silent step → ${pretty(to)}`);
    else console.log(`  ${event.kind} ${pretty(event.label)}(${pretty(event.input)}) → ${pretty(event.output)} [${pretty(to)}]`);
  }
}

export async function challenge(values) {
  const kernel = await import("@archeonis/unvibe-kernel");
  const root = resolve(values.root ?? process.cwd());
  const file = path => resolve(root, path);
  const pretty = wire => {
    try { return kernel.describeValue(kernel.decodePoint(wire)); }
    catch { return wire; }
  };
  let report;
  try {
    if (values.replay && (values.save || values.timeout !== undefined)) {
      throw new kernel.ChallengeQueryError("invalid", "--replay cannot be combined with --save or --timeout");
    }
    const timeoutMs = values.timeout === undefined ? undefined : Number(values.timeout);
    if (values.timeout !== undefined && (!/^\d+$/u.test(values.timeout) || !Number.isSafeInteger(timeoutMs))) {
      throw new kernel.ChallengeQueryError("invalid", "--timeout needs a nonnegative integer in milliseconds");
    }
    const query = await kernel.readChallengeQuery(root, values.request);
    report = values.replay
      ? await kernel.replayChallenge(root, query, await kernel.readChallengeWitnesses(file(values.replay)), values.decisions)
      : await kernel.searchChallenge(root, query, { decisionFile: values.decisions, timeoutMs });
    if (report.status === "pair-found" && values.save) {
      const contents = JSON.stringify(report.witnesses, null, 2)+"\n";
      if (Buffer.byteLength(contents) > kernel.challengeWitnessByteLimit) {
        throw new kernel.ChallengeQueryError("invalid", "Witness pair exceeds the replay file size limit");
      }
      await writeFile(file(values.save), contents, { flag:"wx" });
    }
  } catch (error) {
    if (error instanceof kernel.ChallengeQueryError) report = { status:error.code, reason:error.message };
    else if (error instanceof SyntaxError) report = { status:"invalid",reason:"Invalid witness JSON" };
    else report = { status:"execution-fault",reason:error instanceof Error ? error.message : String(error) };
  }
  if (values.json) console.log(JSON.stringify({version:1,...report}));
  else {
    console.log(`Challenge: ${report.status}${report.reason ? ` (${report.reason})` : ""}`);
    if (report.decision) console.log(`Decision ${report.decision.id}: ${report.decision.state}`);
    if (report.status === "pair-found") {
      console.log(`Distinct results: ${report.observations.map(pretty).join("; ")}`);
      for (const [index,trace] of report.witnesses.traces.entries()) {
        console.log(`Trace ${index+1}`);
        traceText(trace,pretty);
      }
    }
    if (report.scope) console.log(`Scope: ${report.scope.maxSteps} edges, ${report.work}/${report.scope.workLimit} work, ${report.scope.environment}`);
  }
  if (!["pair-found","no-pair","rechecked"].includes(report.status)) process.exitCode = 1;
}
