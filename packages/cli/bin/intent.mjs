export async function intent({ root, file, json }) {
  const write = process.stdout.write;
  if (json) process.stdout.write = process.stderr.write.bind(process.stderr);
  let report;
  try {
    const { inspectIntentEvidence } = await import("@archeonis/unvibe-kernel");
    report = await inspectIntentEvidence({ projectRoot: root, decisionFile: file });
  } finally {
    if (json) process.stdout.write = write;
  }
  if (json) {
    console.log(JSON.stringify(report));
    return;
  }
  for (const decision of report.decisions) {
    console.log(`${decision.id}: ${decision.state}${decision.retirement ? " (retired)" : ""}`);
    if (decision.semanticReview) {
      const { status, record } = decision.semanticReview;
      console.log(`  semantic review: ${status}${record ? ` (${record.outcome} by ${record.by})` : ""}`);
    }
    for (const { link, status, obligations } of decision.links) {
      console.log(`  ${link.entry} · ${link.declaration.join(".")}: ${status}`);
      for (const { key, kind, assessment, roles, expectedFindings, checks } of obligations) {
        console.log(`    ${key}: ${assessment} (${kind}, ${roles.join(", ")})${expectedFindings ? ` · expected findings ${expectedFindings}` : ""}`);
        for (const check of checks) {
          const result = check.result ? ` · ${check.result.verdict}/${check.result.basis}` : "";
          const planned = check.plannedBasis ? ` · planned ${check.plannedBasis}` : "";
          const scope = check.scope === undefined ? "" : ` · scope ${check.scope}`;
          const sampling = check.sampling ? ` · sampling ${check.sampling.declaration} (${check.sampling.digest})` : "";
          console.log(`      ${check.key}: ${check.freshness}${result}${planned}${scope}${sampling}`);
        }
      }
    }
    for (const candidate of decision.derived ?? []) {
      if (candidate.disposition === "scheduled") continue;
      const slot = candidate.slot === undefined ? "" : `/${candidate.slot}`;
      console.log(`  ${candidate.surface}/${candidate.judgment}${slot}: ${candidate.disposition} · ${candidate.reason}${candidate.waiver ? ` (${candidate.waiver.by})` : ""}`);
    }
    for (const issue of decision.issues) {
      console.log(`  ${issue.code}${issue.link === undefined ? "" : ` (link ${issue.link + 1})`}`);
    }
  }
}
