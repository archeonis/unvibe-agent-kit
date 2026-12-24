import { fork } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, win32 } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SpecificationError, validateProject } from "@archeonis/unvibe-language";
import { z } from "zod";

const entryPath = z.string().refine((path) =>
  path.endsWith(".uv") && !path.includes("\0") && !isAbsolute(path) && !win32.isAbsolute(path) &&
  !/^[a-z][a-z\d+.-]*:/iu.test(path) && !path.split(/[\\/]/u).includes(".."),
"Expected a project-relative .uv path");

function success(data) {
  return { structuredContent: data, content: [{ type: "text", text: JSON.stringify(data) }] };
}

function failure(error) {
  return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }] };
}

function readObligations(root, signal) {
  return new Promise((resolve, reject) => {
    const child = fork(new URL("./mcp-obligations.mjs", import.meta.url), {
      cwd: root, signal, stdio: ["ignore", "pipe", "pipe", "ipc"],
    });
    child.stdout.pipe(process.stderr, { end: false });
    child.stderr.pipe(process.stderr, { end: false });
    child.once("error", reject);
    child.once("exit", (code, signal) => reject(new Error(`Verification listing exited before returning a report (${signal ?? code})`)));
    child.once("message", ({ report, error }) => {
      if (error !== undefined) reject(new Error(error));
      else resolve(report);
    });
  });
}

export async function runMcpServer({ root = process.cwd(), moduleSources, enableObligations }) {
  const projectRoot = await realpath(root);
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const server = new McpServer({ name: "unvibe", version });

  server.registerTool("unvibe_validate", {
    description: "Validate project specifications for syntax, linkage and structural rules.",
    inputSchema: { entries: z.array(entryPath).min(1).optional() },
    annotations: { readOnlyHint: true },
  }, async ({ entries }) => {
    try {
      const graph = await validateProject({ projectRoot, entries, moduleSources });
      return success({ valid: true, entries: graph.entries, diagnostics: [] });
    } catch (error) {
      if (!(error instanceof SpecificationError)) return failure(error);
      return success({ valid: false, diagnostics: [{ message: error.message, span: error.span }] });
    }
  });

  if (enableObligations) {
    server.registerTool("unvibe_obligations_list", {
      description: "List verification obligations and their planned checks without running verifiers.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    }, async (_args, { signal }) => {
      try {
        const { obligations } = await readObligations(projectRoot, signal);
        return success({ obligations: obligations.map(({ id, key, file, kind, claim, subject, checks }) => ({
          id, key, file, kind, claim, ...(subject ? { subject } : {}),
          checks: checks.map(({ key, required, requireBasis, selection }) => ({ key, required, requireBasis, selection })),
        })) });
      } catch (error) { return failure(error); }
    });

    server.registerTool("unvibe_obligations_status", {
      description: "Read saved verification status with the same report as unvibe verify --list --json.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    }, async (_args, { signal }) => {
      try { return success(await readObligations(projectRoot, signal)); }
      catch (error) { return failure(error); }
    });
  }

  process.stdin.once("end", () => { void server.close(); });
  await server.connect(new StdioServerTransport());
}
