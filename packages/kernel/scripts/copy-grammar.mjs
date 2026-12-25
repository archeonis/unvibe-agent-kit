import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

await copyFile(
  fileURLToPath(import.meta.resolve("@archeonis/unvibe-language/Unvibe.g4")),
  new URL("../dist/Unvibe.g4", import.meta.url),
);
