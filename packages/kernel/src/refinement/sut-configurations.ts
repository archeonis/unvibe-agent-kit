import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseStrictJson } from "../core/strict-json.ts";
import { bindingData } from "./binding-data.ts";
import { isUnavailablePath } from "./file-availability.ts";
import { environmentSchedule, type EnvironmentSchedule } from "../bindings/environment-tape.ts";

export type SutConfiguration = Readonly<{
  configuration: string;
  inputs: readonly string[];
  reusable: boolean;
  environment?: EnvironmentSchedule;
}>;

export async function readSutConfigurations(root: string) {
  const configurations = new Map<string,SutConfiguration[]>();
  const contents = await readFile(resolve(root,"package.json"),"utf8").catch((error:unknown)=>{
    if (isUnavailablePath(error)) return undefined;
    throw error;
  });
  if (contents === undefined) return configurations;
  const manifest = bindingData(parseStrictJson(contents),"project package");
  if (manifest.unvibe === undefined) return configurations;
  const {sut} = bindingData(manifest.unvibe,"unvibe configuration");
  if (sut === undefined) return configurations;
  if (!Array.isArray(sut)) throw new TypeError("Expected unvibe.sut to contain SUT registrations");
  for (const raw of sut) {
    const {refinement,configuration,inputs = [],reusable = true,environment,...other} = bindingData(raw,"SUT registration");
    if (Object.keys(other).length || typeof refinement !== "string" || !refinement.trim() || refinement.includes("@") ||
        typeof configuration !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/u.test(configuration) ||
        typeof reusable !== "boolean" || !Array.isArray(inputs) || inputs.some(path=>
          typeof path !== "string" || !path.trim() || path !== path.trim() || /[\\:\x00-\x1f]/u.test(path) ||
          path.split("/").some(part=>!part || part === "." || part === "..")) || new Set(inputs).size !== inputs.length) {
      throw new TypeError("Invalid SUT registration");
    }
    const group = configurations.get(refinement) ?? [];
    if (group.some(item=>item.configuration === configuration)) throw new TypeError("Duplicate SUT configuration for "+refinement);
    group.push({configuration,inputs:[...inputs].sort(),reusable,
      ...(environment === undefined ? {} : {environment:environmentSchedule(environment)})});
    configurations.set(refinement,group);
  }
  return configurations;
}
