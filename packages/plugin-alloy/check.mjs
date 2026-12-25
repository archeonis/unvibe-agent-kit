import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { constructionResult, translateConstruction } from "./construction.mjs";
import { simulationResult, translateSimulation } from "./simulation.mjs";
import { translate, Unsupported } from "./translate.mjs";
import { translateFiniteSets, FiniteExpressionUnsupported } from "./finite-sets.mjs";

const exec = promisify(execFile);
const response = (result) => ({ kind: "model-check", result });
const unavailable = (reason) => response({ status: "inconclusive", reason });
export default {
  engine: { name: "Alloy", version: "unconfigured" },
  run: () => unavailable("Configure the Alloy JAR in the plugin setup module"),
};

export function createPlugin({ jar, sha256, version, java = "java", timeoutMs = 30_000 }) {
  const artifact = jar instanceof URL ? fileURLToPath(jar) : jar;
  if (typeof artifact !== "string" || !isAbsolute(artifact) || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/u.test(sha256) ||
      typeof version !== "string" || !version.trim() || typeof java !== "string" || !java.trim() ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300_000) {
    throw new TypeError("Alloy setup needs an absolute JAR path, SHA-256, version and a valid timeout");
  }
  return {
    engine: { name: "Alloy", version: version + "+sha256." + sha256 },
    async run({ kind, capability, request, host, signal }) {
      if (kind !== "model-check" || capability !== "alloy") throw new TypeError("Expected the Alloy model-check capability");
      if (request.claim.kind !== "simulation" && (request.witness !== undefined || request.replay !== undefined)) {
        return response({status:"unsupported",reason:"Saved witnesses currently apply to Alloy simulation queries"});
      }
      let translated;
      let simulation;
      if (request.claim.kind === "simulation") {
        if (request.scope.kind !== "finite" || request.scope.bounds?.length) {
          return response({status:"unsupported",reason:"Simulation requires a finite carrier"});
        }
        if (request.replay && request.replay.kind !== "relation") {
          return response({status:"invalid",reason:"Expected a simulation relation for replay"});
        }
        const projection = host.readSimulation(request.claim.declaration, request.witness ?? request.replay?.pairs);
        if (projection.status !== "available") return response(projection);
        simulation = projection.value;
      }
      let construction;
      if (request.claim.kind === "constructive" && request.claim.cases) {
        if (request.scope.kind !== "finite" || request.scope.bounds?.length) {
          return response({status:"unsupported",reason:"Construction requires an explicit finite argument carrier"});
        }
        const projection = host.readConstruction(request.claim.declaration,request.claim.cases.values);
        if (projection.status !== "available") return response(projection);
        construction = projection.value;
      }
      try {
        translated = simulation ? {source:translateSimulation(simulation)}
          : construction ? translateConstruction(construction)
            : request.claim.kind === "constructive" ? translateFiniteSets(request,host) : translateClaim(request,host);
      }
      catch (error) {
        if (error instanceof Unsupported || error instanceof FiniteExpressionUnsupported) return response({ status: "unsupported", reason: error.message });
        throw error;
      }
      const root = await mkdtemp(join(tmpdir(), "unvibe-alloy-"));
      try {
        const info = await stat(artifact).catch((error) => {
          if (error.code === "ENOENT") return undefined;
          throw error;
        });
        if (!info?.isFile() || info.size > 128 * 1024 * 1024) return unavailable("The configured Alloy JAR is unavailable or too large");
        const bytes = await readFile(artifact);
        if (createHash("sha256").update(bytes).digest("hex") !== sha256) return unavailable("The Alloy JAR does not match the configured SHA-256");
        await writeFile(join(root, "engine.jar"), bytes);
        await writeFile(join(root, "Query.als"), translated.source);
        await exec(java, ["-Xmx512m", "-jar", "engine.jar", "exec", "-q", "-t", "json", "-o", "result", "Query.als"], {
          cwd: root, timeout: timeoutMs, signal, maxBuffer: 2 * 1024 * 1024,
        });
        const output = join(root, "result");
        const receipt = JSON.parse(await readFile(join(output, "receipt.json"), "utf8"));
        const command = receipt.commands?.Search;
        if (command?.type !== "run" || (command.solution !== undefined && !Array.isArray(command.solution))) {
          throw new TypeError("Alloy produced an unrecognized solver receipt");
        }
        const inhabitation = request.claim.kind === "inhabitation";
        if (simulation || construction) {
          const instances = command.solution?.length
            ? JSON.parse(await readFile(join(output, "Search-solution-0.json"), "utf8")).instances : undefined;
          return response(simulation ? simulationResult(simulation,instances,host) : constructionResult(construction,instances));
        }
        if (!command.solution?.length) {
          if (translated.construction) {
            const coverage = receipt.commands?.Coverage;
            if (coverage?.type !== "run" || coverage.solution !== undefined && !Array.isArray(coverage.solution)) {
              throw new TypeError("Alloy did not report symbolic input feasibility");
            }
            return response(coverage.solution?.length ? {status:"verified",evidence:"Every admitted argument tuple has an admitted result"}
              : {status:"refuted",diagnostic:"empty-input-domain",counterexample:{kind:"absence",evidence:"No admitted argument tuple was found"}});
          }
          const evidence = "Alloy found no instance in the selected finite scope";
          return response(inhabitation ? { status: "refuted", counterexample: { kind: "absence", evidence } }
            : { status: "verified", evidence });
        }
        const solution = JSON.parse(await readFile(join(output, "Search-solution-0.json"), "utf8"));
        const fields = solution.instances?.[0]?.values?.["Witness$0"];
        if (!Array.isArray(solution.instances) || !solution.instances.length) throw new TypeError("Alloy did not supply a solution instance");
        const values = translated.decodeAssignment ? translated.decodeAssignment(fields) : Object.fromEntries(translated.picks.map(({ id, alias }) => {
          const value = fields?.[alias]?.[0]?.[0];
          if (typeof value !== "string" || !/^(0|-?[1-9][0-9]*)$/u.test(value)) throw new TypeError("Alloy solution is missing an integer witness");
          return [id, host.encodeValue(BigInt(value))];
        }));
        const assignment = { kind: "assignment", values };
        return response(inhabitation ? { status: "verified", witness: assignment }
          : { status: "refuted", counterexample: assignment });
      } catch (error) {
        if (signal?.aborted || error.killed || error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
          return unavailable("Alloy exceeded its execution limit or was cancelled");
        }
        if (error.code === "ENOENT" && error.path === java) return unavailable("Java is unavailable");
        return response({ status: "execution-fault", reason: "Alloy check failed: " + String(error.stderr?.trim() || error.message).slice(0, 1200) });
      } finally { await rm(root, { force: true, recursive: true }); }
    },
  };
}

function translateClaim(request,host) {
  try { return translate(request,host); }
  catch (error) {
    if (!(error instanceof Unsupported)) throw error;
    try { return translateFiniteSets(request,host); }
    catch (fallback) {
      if (!(fallback instanceof FiniteExpressionUnsupported)) throw fallback;
      throw new Unsupported(error.message + "; " + fallback.message);
    }
  }
}
