import { validateCandidate, validateCheckRequest } from "@archeonis/unvibe-plugin-api";
import type { ContractResult, LinkedModel, PluginCandidate } from "@archeonis/unvibe-plugin-api";

export function checkKernelBoundary(view: LinkedModel, request: unknown, candidate: unknown): ContractResult<PluginCandidate> {
    const checked = validateCheckRequest(request,view);
    if (!checked.ok) return checked;
    return validateCandidate(candidate,checked.value,view);
}
