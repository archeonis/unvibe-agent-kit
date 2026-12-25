import { readFile } from "node:fs/promises";
import { parseStrictJson } from "../core/strict-json.ts";

export const obligationSurfacesFile = "obligation-surfaces.json";
export type DeclarationName = readonly [module: string, name: string];

export type DerivationScope = Readonly<{
  population?: DeclarationName;
  evaluationCarrier?: DeclarationName;
  evaluationComplete?: boolean;
  complete: boolean;
  workLimit: number;
  maxSteps?: number;
  environment?: string;
  fairness?: "weak" | "strong" | "none";
  fairnessAction?: DeclarationName;
}>;
type SurfaceIdentity = Readonly<{
  id: string;
  decision: string;
  entry: string;
  declaration: DeclarationName;
  scope: DerivationScope;
}>;
export type Premise = Readonly<{ id: string; declaration: DeclarationName }>;
export type ObligationSurface = SurfaceIdentity & Readonly<
  { kind: "premises"; premises: readonly Premise[] } |
  { kind: "initializer" | "operation" | "preservation" } |
  { kind: "behavior"; target: DeclarationName; trigger?: DeclarationName } |
  { kind: "composition"; assumption: DeclarationName }
>;
export const derivedJudgments = [
  "consistency", "independence", "inhabitation", "non-vacuity", "constructivity",
  "reachability", "liveness", "preservation", "compatibility",
] as const;
export type DerivedJudgment = typeof derivedJudgments[number];
export type ObligationWaiver = Readonly<{
  decision: string;
  surface: string;
  judgment: DerivedJudgment;
  slot?: string;
  by: string;
  reason: string;
}>;
export type ObligationSurfaces = Readonly<{
  version: 1;
  surfaces: readonly ObligationSurface[];
  waivers: readonly ObligationWaiver[];
}>;

function fields(value: unknown, allowed: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) {
    throw new TypeError(`Invalid ${label}`);
  }
  return value as Record<string,unknown>;
}

function name(value: unknown, label: string): string {
  if (typeof value !== "string" || !value || value.trim() !== value || /[\x00-\x1f]/u.test(value)) {
    throw new TypeError(`Expected nonempty ${label}`);
  }
  return value;
}

function declaration(value: unknown, label: string): DeclarationName {
  if (!Array.isArray(value) || value.length !== 2) throw new TypeError(`Expected a qualified declaration for ${label}`);
  return [name(value[0],label),name(value[1],label)];
}

function integer(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError(`Invalid ${label}`);
  }
  return value;
}

function scopeOf(value: unknown): DerivationScope {
  const scope = fields(value, ["population","evaluationCarrier","evaluationComplete","complete","workLimit","maxSteps","environment","fairness","fairnessAction"], "derivation scope");
  if (typeof scope.complete !== "boolean") throw new TypeError("Derivation scope requires explicit completeness");
  const { population,evaluationCarrier,evaluationComplete,maxSteps,environment,fairness,fairnessAction } = scope;
  if (evaluationCarrier === undefined ? evaluationComplete !== undefined : typeof evaluationComplete !== "boolean") {
    throw new TypeError("Evaluator carrier requires its own completeness flag");
  }
  if (fairness !== undefined && fairness !== "none" && fairness !== "weak" && fairness !== "strong") {
    throw new TypeError("Invalid fairness assumption");
  }
  if ((fairness === "weak" || fairness === "strong") !== (fairnessAction !== undefined)) {
    throw new TypeError("Weak or strong fairness requires a named action");
  }
  return { complete:scope.complete,workLimit:integer(scope.workLimit,1,100_000,"derivation work limit"),
    ...(population === undefined ? {} : {population:declaration(population,"population")}),
    ...(evaluationCarrier === undefined ? {} : {evaluationCarrier:declaration(evaluationCarrier,"evaluation carrier"),
      evaluationComplete:evaluationComplete as boolean}),
    ...(maxSteps === undefined ? {} : {maxSteps:integer(maxSteps,0,128,"derivation depth")}),
    ...(environment === undefined ? {} : {environment:name(environment,"environment")}),
    ...(fairness === undefined ? {} : {fairness}),
    ...(fairnessAction === undefined ? {} : {fairnessAction:declaration(fairnessAction,"fairness action")}),
  };
}

function premisesOf(value: unknown): Premise[] {
  if (!Array.isArray(value) || !value.length) throw new TypeError("Premise group is empty");
  const seen = new Set<string>();
  const targets = new Set<string>();
  const premises = value.map(input => {
    const row = fields(input,["id","declaration"],"premise");
    const id = name(row.id,"premise ID");
    if (seen.has(id)) throw new TypeError(`Duplicate premise ID: ${id}`);
    seen.add(id);
    const target = declaration(row.declaration,"premise");
    const key = JSON.stringify(target);
    if (targets.has(key)) throw new TypeError("Duplicate premise declaration");
    targets.add(key);
    return {id,declaration:target};
  });
  return premises.sort((a,b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function surfaceOf(value: unknown): ObligationSurface {
  const keys = ["id","decision","entry","kind","declaration","scope"];
  const surface = fields(value,[...keys,"premises","target","trigger","assumption"],"obligation surface");
  const kind = surface.kind;
  const entry = name(surface.entry,"surface entry");
  if (!entry.endsWith(".uv")) throw new TypeError("Surface entry must name a .uv file");
  const common = { id:name(surface.id,"surface ID"), decision:name(surface.decision,"decision ID"),
    entry,declaration:declaration(surface.declaration,"surface"),scope:scopeOf(surface.scope) };
  if ((kind === "behavior" || kind === "preservation") && common.scope.population) {
    throw new TypeError("Graph obligations take their population from the linked model");
  }
  if (kind !== "behavior" && common.scope.maxSteps !== undefined) {
    throw new TypeError("Only behavior reachability accepts a depth bound");
  }
  if ((kind !== "behavior" || surface.trigger === undefined) &&
      (common.scope.environment !== undefined || common.scope.fairness !== undefined)) {
    throw new TypeError("Environment and fairness describe a behavior with a liveness trigger");
  }
  switch (kind) {
    case "premises":
      fields(value,[...keys,"premises"],"premise surface");
      return {...common,kind,premises:premisesOf(surface.premises)};
    case "behavior":
      fields(value,[...keys,"target","trigger"],"behavior surface");
      return {...common,kind,target:declaration(surface.target,"behavior target"),
        ...(surface.trigger === undefined ? {} : {trigger:declaration(surface.trigger,"liveness trigger")})};
    case "composition":
      fields(value,[...keys,"assumption"],"composition surface");
      return {...common,kind,assumption:declaration(surface.assumption,"component assumption")};
    case "initializer": case "operation": case "preservation":
      fields(value,keys,`${kind} surface`);
      return {...common,kind};
    default: throw new TypeError("Unsupported obligation surface kind");
  }
}

function waiverOf(value: unknown): ObligationWaiver {
  const waiver = fields(value,["decision","surface","judgment","slot","by","reason"],"obligation waiver");
  const judgment = derivedJudgments.find(item => item === waiver.judgment);
  if (!judgment) throw new TypeError("Unknown waived judgment");
  return { decision:name(waiver.decision,"waiver decision"),surface:name(waiver.surface,"waiver surface"),
    judgment,...(waiver.slot === undefined ? {} : {slot:name(waiver.slot,"waiver slot")}),
    by:name(waiver.by,"waiver author"),reason:name(waiver.reason,"waiver reason") };
}

export function parseObligationSurfaces(source: string): ObligationSurfaces {
  if (Buffer.byteLength(source) > 1_000_000) throw new TypeError("Obligation surfaces exceed the byte limit");
  const root = fields(parseStrictJson(source),["version","surfaces","waivers"],"obligation surfaces");
  if (root.version !== 1 || !Array.isArray(root.surfaces) || !Array.isArray(root.waivers)) {
    throw new TypeError("Expected version 1 obligation surfaces and waivers");
  }
  const surfaces = root.surfaces.map(surfaceOf);
  const keys = surfaces.map(({decision,id})=>JSON.stringify([decision,id]));
  if (new Set(keys).size !== keys.length) throw new TypeError("Duplicate decision surface ID");
  const waivers = root.waivers.map(waiverOf);
  const waived = waivers.map(({decision,surface,judgment,slot})=>JSON.stringify([decision,surface,judgment,slot??null]));
  if (new Set(waived).size !== waived.length) throw new TypeError("Duplicate obligation waiver");
  return { version:1,surfaces,waivers };
}

export async function readObligationSurfaces(file: string) {
  const bytes = await readFile(file);
  return { config:parseObligationSurfaces(bytes.toString("utf8")), bytes };
}
