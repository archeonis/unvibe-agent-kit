import { openLeanScalarWorker } from "@archeonis/unvibe-next-lean";
import { checkDependentQuote, proveCounterInvariant } from "@archeonis/unvibe-next-lean/early-integration";
import { createScalarService, lowerIntegerDeclaration } from "../../kernel/dist/scalar-service.mjs";

/** Compose the candidate kernel with its canonical scalar provider. */
export async function createLeanScalarService({toolchainRoot} = {}) {
    const worker = await openLeanScalarWorker(toolchainRoot).catch(() => ({
        identity:undefined,
        evaluate:async () => ({result:{kind:"unknown",diagnostic:"tool-failure"}}),
        close:async () => {},
    }));
    return createScalarService(worker);
}

export async function checkLeanCounterInvariant(snapshot,{toolchainRoot,initial,advance,invariant}) {
    const evaluated = await proveCounterInvariant({
        toolchainRoot,
        initial:lowerIntegerDeclaration(snapshot,initial,0),
        advance:lowerIntegerDeclaration(snapshot,advance,1),
        invariant:lowerIntegerDeclaration(snapshot,invariant,1),
    });
    return {...evaluated,model:snapshot.view.model};
}

export async function checkLeanDependentQuote(snapshot,{toolchainRoot,symbol}) {
    const evaluated = await checkDependentQuote({toolchainRoot,snapshot,symbol});
    return {...evaluated,model:snapshot.view.model};
}
