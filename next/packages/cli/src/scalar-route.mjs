import { openLeanScalarWorker } from "@archeonis/unvibe-next-lean";
import { createScalarService } from "../../kernel/dist/scalar-service.mjs";

/** Compose the candidate kernel with its canonical scalar provider. */
export async function createLeanScalarService({toolchainRoot} = {}) {
    const worker = await openLeanScalarWorker(toolchainRoot).catch(() => ({
        identity:undefined,
        evaluate:async () => ({result:{kind:"unknown",diagnostic:"tool-failure"}}),
        close:async () => {},
    }));
    return createScalarService(worker);
}
