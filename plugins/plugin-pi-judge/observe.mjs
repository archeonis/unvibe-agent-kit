import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { assessJudgeResponse } from "./dist/response.js";
import { piJudge } from "./dist/pi-judge.js";

const unavailable = (reason) => ({ status: "incomplete", reason });
export default { run: () => ({
  kind: "observation", batch: unavailable("Qualitative observation must be explicitly authorized"),
}) };

export function createPlugin(settings) {
  const provider = piJudge(settings);
  async function observe({ root, files, argument, sourceDigests }, host) {
    const { decodeValue, encodeValue, listValue, readList, readRecord, recordValue } = host;
    const input = argument && readRecord(decodeValue(argument));
    if (!input) return unavailable("Qualitative observation requires a Judge.Rubric");
    const { claim, criteria } = input;
    const items = criteria === undefined ? undefined : readList(criteria);
    if (typeof claim !== "string" || !claim.trim() || claim.length > 3000 || !items?.length ||
        items.length > 32 || !files.length || files.length > 32) return unavailable("The rubric or material exceeds the observation scope");
    const requirements = items.map((item) => readRecord(item) ?? {});
    if (new Set(requirements.map(({ id }) => id)).size !== requirements.length ||
        requirements.some(({ id, requirement }) => typeof id !== "string" || !id.trim() || id.length > 120 ||
          typeof requirement !== "string" || !requirement.trim() || requirement.length > 3000)) return unavailable("Invalid assessment rubric");
    const materials = [];
    let remaining = 262_144;
    if (files.some((id) => sourceDigests?.[id]?.startsWith("oversized:"))) return unavailable("The selected material exceeds its byte limit");
    for (const id of files) {
      const path = await realpath(resolve(root, id));
      if (relative(root, path).split(sep).join("/") !== id) return unavailable("The material moved outside its selected path");
      const handle = await open(path, "r");
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.size > remaining) return unavailable("The selected material exceeds its byte limit");
        const bytes = Buffer.alloc(info.size + 1);
        let used = 0;
        while (used < bytes.length) {
          const { bytesRead } = await handle.read(bytes, used, bytes.length - used, used);
          if (!bytesRead) break;
          used += bytesRead;
        }
        const captured = bytes.subarray(0, used);
        const digest = createHash("sha256").update(captured).digest("hex");
        if (used !== info.size || sourceDigests && sourceDigests[id] !== digest) return unavailable("The material changed during observation");
        remaining -= used;
        const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(captured);
        materials.push({ id, text, digest: createHash("sha256").update(text).digest("hex") });
      } finally { await handle.close(); }
    }
    const request = { claim, criteria: requirements.map(({ id, requirement }) => ({ id, requirement })), materials };
    const response = await provider.judge(request);
    let assessment;
    try { assessment = assessJudgeResponse(response, request); }
    catch { return { status: "invalid", reason: "The assessment contains malformed findings or unsupported citations" }; }
    if (!assessment) return unavailable("The assessment provides insufficient evidence");
    const criteriaValues = assessment.map(({ references, ...entry }) => recordValue({
      ...entry, references: listValue(references.map((reference) => recordValue(reference))),
    }));
    return { status: "complete", rows: [{ value: encodeValue(recordValue({
      criteria: listValue(criteriaValues),
    })) }] };
  }
  return {
    async run({ kind, request, host }) {
      if (kind !== "observation") throw new TypeError("Pi Judge plugin requires an observation request");
      return { kind, batch: await observe(request, host) };
    },
  };
}
