import { CollectionPoint, pointKey, type Point } from "@archeonis/unvibe-language";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";
import { namedPoint } from "./named-point.ts";
import { OracleError, type PointOracle } from "./point-oracle.ts";

export type SamplingDomain = Readonly<{ declaration: string; maxCases?: number }>;
export const defaultMaxCases = 10_000;
const maxDomainCases = 100_000;

export function caseLimit(declaration: string, maxCases = defaultMaxCases): number {
  if (typeof declaration !== "string" || !declaration.trim() || !Number.isSafeInteger(maxCases) || maxCases < 1 || maxCases > maxDomainCases) {
    throw new TypeError(`A case domain needs a declaration name and a positive maxCases of at most ${maxDomainCases}`);
  }
  return maxCases;
}

export function domainPoints(request: VerifierRequest, declaration: string, maxCases: number): readonly Point[] {
  const observation = namedPoint(request, declaration);
  if (!(observation instanceof CollectionPoint) || observation.sort !== "Set") {
    throw new OracleError(`Case domain ${declaration} must evaluate to a set that satisfies its contract`);
  }
  if (!observation.items.length) throw new OracleError(`Case domain ${declaration} is empty`);
  if (observation.items.length > maxCases) {
    throw new OracleError(`Case domain ${declaration} has ${observation.items.length} elements; the limit is ${maxCases}`);
  }
  return observation.items.map((point) => ({ point, key: pointKey(point) }))
    .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0).map(({ point }) => point);
}

export function argumentsFor(item: Point, arity: number): readonly Point[] | undefined {
  if (arity === 1) return [item];
  return item instanceof CollectionPoint && item.sort === "List" && item.items.length === arity ? item.items : undefined;
}

export function prepareDomain(request: VerifierRequest, oracle: PointOracle, domain: SamplingDomain) {
  return domainPoints(request, domain.declaration, caseLimit(domain.declaration, domain.maxCases)).map((item) => {
    const args = argumentsFor(item, oracle.parameters.length);
    if (!args || !oracle.admits(args)) throw new OracleError(`Case domain ${domain.declaration} contains inputs not admitted by ${oracle.name}`);
    return { args, expected: oracle.expected(args) };
  });
}
