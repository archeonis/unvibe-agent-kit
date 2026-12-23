import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { decodePoint, encodePoint, RecordPoint, recordPoint } from "@archeonis/unvibe-language";
import { oxlintObservation } from "@archeonis/unvibe-verification/observation-runtime";

export default {
  async observe({ root, files, argument }) {
    const input = argument && decodePoint(argument);
    if (!(input instanceof RecordPoint) || typeof input.fields.file !== "string") {
      return { status: "incomplete", reason: "Oxlint observation requires a Lint.Configuration" };
    }
    try {
      const require = createRequire(resolve(root, "unvibe.plugins.json"));
      const executable = resolve(dirname(require.resolve("oxlint/package.json")), "../.bin/oxlint");
      // The runner verifies the pinned executable, selected coverage and
      // diagnostic protocol. The .uv predicate owns the assertion.
      const result = await oxlintObservation(executable)({ project: true, config: input.fields.file, files }, { projectRoot: root });
      return { status: "complete", rows: result.diagnostics.map(({ file, rule }) => ({
        point: encodePoint(recordPoint({ file, rule })),
      })) };
    } catch (error) {
      return { status: "incomplete", reason: error instanceof Error ? error.message : String(error) };
    }
  },
};
