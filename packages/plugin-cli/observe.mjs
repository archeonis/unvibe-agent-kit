import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { CollectionPoint, decodePoint, encodePoint, RecordPoint, recordPoint } from "@archeonis/unvibe-language";
import { invoke } from "@archeonis/unvibe-verification/observation-runtime";

export default {
  async open() {
    const workspace = await mkdtemp(join(tmpdir(), "unvibe-cli-plugin-"));
    return {
      async observe({ root, files, argument }) {
        const input = argument && decodePoint(argument);
        if (!(input instanceof RecordPoint)) return { status: "incomplete", reason: "CLI observation requires a Cli.Invocation" };
        const { file, commands } = input.fields;
        if (!files.includes(file) || !(commands instanceof CollectionPoint) || commands.sort !== "List" || !commands.items.length ||
            commands.items.length > 100 || commands.items.some((command) => !(command instanceof CollectionPoint) ||
              command.sort !== "List" || command.items.some((arg) => typeof arg !== "string"))) {
          return { status: "incomplete", reason: "CLI observation needs a selected executable and a bounded command sequence" };
        }
        try {
          const rows = [];
          for (const [index, command] of commands.items.entries()) {
            const result = await invoke(process.execPath, [resolve(root, file), ...command.items], workspace, 15_000, 1024 * 1024);
            rows.push({ point: encodePoint(recordPoint({ ...result, status: BigInt(result.status), index: BigInt(index) })) });
          }
          return { status: "complete", rows };
        } catch (error) {
          return { status: "incomplete", reason: error instanceof Error ? error.message : String(error) };
        }
      },
      close: () => rm(workspace, { recursive: true, force: true }),
    };
  },
};
