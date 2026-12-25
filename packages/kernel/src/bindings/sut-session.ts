import type { Point } from "@archeonis/unvibe-language";
import type { ObservationValue } from "@archeonis/unvibe-plugin-api";
import { observationContext } from "../refinement/observation-host.ts";
import { decode } from "./host-points.ts";
import { openSutSession, type SessionCapable, type SutInitial } from "@archeonis/unvibe-sut-api";
import type { SutConfiguration } from "../refinement/sut-configurations.ts";
import type { VerifierRequest } from "../refinement/verifier-kernel.ts";
import { withSelectedExecutable, type Executable } from "./selected-executable.ts";

type Initialization = SutInitial<unknown>;
type ReadObservation = (value:unknown,numbers?:boolean) => Point;
type Reset = (initial:Initialization) => Promise<unknown>;

export class SutSessionError extends Error {}

async function withSutSession<T>(request:VerifierRequest, executable:Executable, configuration:SutConfiguration|undefined,
    use:(reset:Reset|undefined,read?:ReadObservation)=>Promise<T>):Promise<T> {
  if (!configuration) return use(undefined);
  const target = executable as unknown as Partial<SessionCapable<Initialization,unknown>>;
  const context = observationContext(request.claim.model);
  let session;
  try {
    request.signal?.throwIfAborted();
    if (typeof target[openSutSession] !== "function") throw new TypeError("The configured artifact requires a SUT session opener");
    session = await target[openSutSession]({configuration:configuration.configuration,projectRoot:request.projectRoot,signal:request.signal,host:context.host});
  } catch (error) {
    throw new SutSessionError("Could not open SUT session",{cause:error});
  }
  try {
    if (typeof session?.reset !== "function" || typeof session.close !== "function") throw new SutSessionError("Invalid SUT session");
    request.signal?.throwIfAborted();
    if (session.observations !== undefined && session.observations !== "host") throw new SutSessionError("Invalid SUT observation mode");
    const read: ReadObservation = session.observations === "host"
      ? value => context.unwrap(value as ObservationValue)
      : (value,numbers = false) => context.unwrap(context.wrap(decode(value,numbers)));
    return await use(async initial=>{
      try {
        request.signal?.throwIfAborted();
        const instance = await session.reset(initial);
        request.signal?.throwIfAborted();
        return instance;
      } catch (error) {
        throw new SutSessionError("Could not reset SUT session",{cause:error});
      }
    },read);
  } finally {
    try {
      if (typeof session?.close === "function") await session.close();
    } catch (error) {
      throw new SutSessionError("Could not close SUT session",{cause:error});
    }
  }
}

export function withExecutableSession<T>(request:VerifierRequest, configuration:SutConfiguration|undefined,
    use:(executable:Executable|undefined,reset?:Reset,read?:ReadObservation)=>Promise<T>, inputs:readonly string[]) {
  return withSelectedExecutable(request,executable=>executable
    ? withSutSession(request,executable,configuration,(reset,read)=>use(executable,reset,read))
    : use(undefined),inputs);
}

export function sessionFault(error:SutSessionError) {
  return {verdict:"execution-fault",basis:"none",reason:error.message} as const;
}
