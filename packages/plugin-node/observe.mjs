import { CollectionPoint, decodePoint, encodePoint, RecordPoint, recordPoint } from "@archeonis/unvibe-language";
import { bindNodeTest } from "@archeonis/unvibe-verification/observation-runtime";

export default {
  async observe({ root, files, argument }) {
    const input = argument && decodePoint(argument);
    if (!(input instanceof RecordPoint)) return { status: "incomplete", reason: "Node observation requires a NodeTest.Selection" };
    const { file, names } = input.fields;
    if (!files.includes(file) || !(names instanceof CollectionPoint) || names.sort !== "List" || names.items.some((name) => typeof name !== "string")) {
      return { status: "incomplete", reason: "Node observation needs a selected test file and exact test names" };
    }
    const binding = bindNodeTest({ id: "node.tests", file, tests: names.items });
    const outcome = await binding.run({ projectRoot: root });
    return outcome === "inconclusive" ? { status: "incomplete", reason: "The selected tests did not produce complete assertion evidence" }
      : { status: "complete", rows: [{ point: encodePoint(recordPoint({ outcome })) }] };
  },
};
