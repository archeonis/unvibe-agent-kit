import { listVerification } from "./verify.mjs";

process.once("disconnect", () => process.exit(1));

try {
  const report = await listVerification(process.cwd());
  process.send({ report }, () => process.exit(0));
} catch (error) {
  process.send({ error: error instanceof Error ? error.message : String(error) }, () => process.exit(1));
}
