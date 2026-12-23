import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { CollectionPoint, decodePoint, encodePoint, listPoint, RecordPoint, recordPoint } from "@archeonis/unvibe-language";
import { assessJudgeResponse, piJudge } from "@archeonis/unvibe-verification/observation-runtime";

const unavailable = (reason) => ({ status: "incomplete", reason });
export default { observe: () => unavailable("Pi requires an explicitly authorized observation setup") };

export function createObservationPlugin(settings) {
  const provider = piJudge(settings);
  return {
    async observe({ root, files, argument }) {
      const input = argument && decodePoint(argument);
      if (!(input instanceof RecordPoint)) return unavailable("Pi observation requires a Judge.Rubric");
      const { claim, criteria } = input.fields;
      if (typeof claim !== "string" || !(criteria instanceof CollectionPoint) || criteria.sort !== "List" || !criteria.items.length ||
          criteria.items.length > 32 || !files.length || files.length > 32) return unavailable("Pi rubric or material exceeds its scope");
      const requirements = criteria.items.map((item) => item instanceof RecordPoint ? item.fields : {});
      if (new Set(requirements.map(({ id }) => id)).size !== requirements.length ||
          requirements.some(({ id, requirement }) => typeof id !== "string" || !id.trim() || id.length > 120 ||
            typeof requirement !== "string" || !requirement.trim() || requirement.length > 3000)) return unavailable("Invalid Pi rubric");
      const materials = [];
      let remaining = 262_144;
      for (const id of files) {
        const path = await realpath(resolve(root, id));
        if (relative(root, path).split(sep).join("/") !== id) return unavailable("Pi material moved outside its selected path");
        const handle = await open(path, "r");
        try {
          const info = await handle.stat();
          if (!info.isFile() || info.size > remaining) return unavailable("Pi material exceeds its byte limit");
          const bytes = Buffer.alloc(info.size + 1);
          const { bytesRead } = await handle.read(bytes);
          if (bytesRead !== info.size) return unavailable("Pi material changed during observation");
          remaining -= bytesRead;
          const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, bytesRead));
          materials.push({ id, text, digest: createHash("sha256").update(text).digest("hex") });
        } finally { await handle.close(); }
      }
      const request = { claim, criteria: requirements.map(({ id, requirement }) => ({ id, requirement })), materials };
      const assessment = assessJudgeResponse(await provider.judge(request), request);
      if (!assessment) return unavailable("Pi reported insufficient evidence");
      const criteriaPoints = assessment.criteria.map(({ references, ...entry }) => recordPoint({
        ...entry, references: listPoint(references.map((reference) => recordPoint(reference))),
      }));
      return { status: "complete", rows: [{ point: encodePoint(recordPoint({
        status: assessment.status, criteria: listPoint(criteriaPoints),
      })) }] };
    },
  };
}
