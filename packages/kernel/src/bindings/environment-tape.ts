import { createHash } from "node:crypto";
import type { SutEnvironment } from "@archeonis/unvibe-sut-api";
import { bindingData } from "../refinement/binding-data.ts";
import { parseStrictJson } from "../core/strict-json.ts";

type Clock = Readonly<{kind:"clock";label:string;atMs:number}>;
type Decision = Readonly<{kind:"fault"|"schedule";label:string;outcome:string}>;
export type EnvironmentStep = Clock | Decision;
export type EnvironmentSchedule = Readonly<{version:1;startMs:number;steps:readonly EnvironmentStep[]}>;
export type EnvironmentTranscript = Readonly<{version:1;schedule:string;startMs:number;consumed:readonly EnvironmentStep[]}>;
const named = (value:unknown):value is string => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/u.test(value);
const timestamp = (value:unknown):value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function entries(value:unknown,startMs:number):readonly EnvironmentStep[] {
  if (!Array.isArray(value) || value.length > 512) throw new TypeError("Invalid SUT environment entries");
  let time = startMs;
  return Object.freeze(value.map(input=>{
    const {kind,label,...fields} = bindingData(input,"environment entry");
    if (!named(label) || Object.keys(fields).length !== 1) throw new TypeError("Invalid SUT environment entry");
    if (kind === "clock" && timestamp(fields.atMs) && fields.atMs >= time) {
      time = fields.atMs;
      return Object.freeze({kind,label,atMs:time});
    }
    if ((kind === "fault" || kind === "schedule") && named(fields.outcome)) {
      return Object.freeze({kind,label,outcome:fields.outcome});
    }
    throw new TypeError("Invalid or decreasing SUT environment entry");
  }));
}

export function environmentSchedule(value:unknown):EnvironmentSchedule {
  const {version,startMs,steps,...extra} = bindingData(value,"SUT environment");
  if (version !== 1 || !timestamp(startMs) || Object.keys(extra).length) throw new TypeError("Invalid SUT environment schedule");
  return Object.freeze({version,startMs,steps:entries(steps,startMs)});
}

export function environmentTranscript(value:string):EnvironmentTranscript {
  if (typeof value !== "string" || Buffer.byteLength(value) > 160_000) throw new TypeError("Invalid SUT environment transcript");
  const {version,schedule,startMs,consumed,...extra} = bindingData(parseStrictJson(value),"environment transcript");
  if (version !== 1 || typeof schedule !== "string" || !/^[0-9a-f]{64}$/u.test(schedule) || !timestamp(startMs) ||
      Object.keys(extra).length) throw new TypeError("Invalid SUT environment transcript");
  return {version,schedule,startMs,consumed:entries(consumed,startMs)};
}

export const scheduleDigest = (schedule:EnvironmentSchedule) =>
  createHash("sha256").update(JSON.stringify(schedule)).digest("hex");

export class EnvironmentTapeError extends Error {}

export function environmentTape(schedule:EnvironmentSchedule) {
  let active = false;
  let consumed = 0;
  let time = schedule.startMs;
  let failed = false;
  const digest = scheduleDigest(schedule);
  function assertActive() {
    if (!active) throw new EnvironmentTapeError("The SUT environment is outside an active trial");
  }
  function take<K extends EnvironmentStep["kind"]>(kind:K,label:string): K extends "clock" ? Clock : Decision {
    assertActive();
    const expected = schedule.steps[consumed];
    if (expected?.kind !== kind || expected.label !== label) {
      failed = true;
      throw new EnvironmentTapeError("The SUT requested a different environment decision than the selected schedule");
    }
    consumed++;
    return expected as K extends "clock" ? Clock : Decision;
  }
  const host = Object.freeze<SutEnvironment>({
    now() { assertActive(); return time; },
    advance(label) { time = take("clock",label).atMs; return time; },
    fault(label) { return take("fault",label).outcome; },
    schedule(label) { return take("schedule",label).outcome; },
  });
  return {
    host,
    begin() { active = true; failed = false; consumed = 0; time = schedule.startMs; },
    end() { active = false; },
    seal() {
      assertActive();
      active = false;
      if (failed) throw new EnvironmentTapeError("The SUT did not follow its selected environment schedule");
      return JSON.stringify({version:1,schedule:digest,startMs:schedule.startMs,
        consumed:schedule.steps.slice(0,consumed)} satisfies EnvironmentTranscript);
    },
  };
}
