// Node's reporter receives structured runner events, not test stdout or TAP text.
type ReporterEvent = { type: string; data: {
  file?: string; name?: string; skip?: unknown; todo?: unknown;
  details?: { type?: string; error?: { failureType?: string; cause?: { code?: string } } };
} };

export default async function* report(source: AsyncIterable<ReporterEvent>) {
  for await (const { type, data } of source) {
    if (type === "test:summary" && !data.file) yield JSON.stringify({ type }) + "\n";
    if (type !== "test:pass" && type !== "test:fail") continue;
    const error = data.details?.error;
    yield JSON.stringify({ type, name: data.name, file: data.file, kind: data.details?.type,
      skipped: !!data.skip || !!data.todo, failure: error?.failureType, code: error?.cause?.code }) + "\n";
  }
}
