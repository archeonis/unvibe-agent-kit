import { resolveSymbol, validateCandidate, type CheckRequest, type LinkedModel, type PluginCandidate } from "@archeonis/unvibe-plugin-api";

export function submit(model: LinkedModel, request: CheckRequest): PluginCandidate {
    const reference = model.lexicalReferences[0]?.target;
    if (!reference || !resolveSymbol(model, reference).ok) throw new Error("Missing linked binder");
    // @ts-expect-error The consumer cannot rewrite the linked model.
    const rejectedMutation = () => model.binders.push(model.binders[0]!);
    // @ts-expect-error A checked witness candidate needs evidence.
    const rejectedWitness: PluginCandidate = { kind: "witness" };
    void rejectedMutation;
    void rejectedWitness;
    const candidate: PluginCandidate = {kind:"incomplete", diagnostic:{code:"fixture-open",message:"A check remains open."}};
    if (!validateCandidate(candidate, request, model).ok) throw new Error("Invalid fixture candidate");
    return candidate;
}
