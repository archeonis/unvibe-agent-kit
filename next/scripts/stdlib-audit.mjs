import { isDeepStrictEqual } from "node:util";

export function inventoryIds(inventory) {
    return Object.entries(inventory).flatMap(([module,entries]) =>
        Object.entries(entries).filter(([,row]) => row.category !== "retired")
            .map(([name]) => JSON.stringify([module,name])));
}

// Normalize only unordered containers and the two accepted string encodings.
// Tuples, list order, variant tags and integer precision remain significant.
function canonical(point) {
    const [tag,data,payload] = point;
    switch (tag) {
        case "string": return typeof data === "string"
            ? [tag,Array.from({length:data.length},(_,i) => data.charCodeAt(i))] : point;
        case "variant": return [tag,data,canonical(payload)];
        case "list": return [tag,data.map(canonical)];
        case "set": return [tag,data.map(item => JSON.stringify(canonical(item))).sort()];
        case "record": return [tag,data.map(([name,item]) => JSON.stringify([name,canonical(item)])).sort()];
        case "map": return [tag,data.map(([key,item]) => JSON.stringify([canonical(key),canonical(item)])).sort()];
        default: return point;
    }
}

function outcome(result) {
    if (result.kind === "point") return {...result,value:canonical(result.value)};
    if (result.kind === "contract" && result.observation) return {...result,observation:canonical(result.observation)};
    return result;
}

// Keep the linked export list independent of the cases. A missing case must
// remain visible even when the remaining judgments all succeed.
export async function auditExports(snapshot,inventory,cases,service) {
    const expected = new Set(inventoryIds(inventory));
    if (!expected.size) throw new Error("Empty stdlib inventory");
    const {specification,view:{model}} = snapshot;
    const modules = new Set(specification.symbols.filter(s =>
        s.kind === "module" && s.span.file.startsWith(".unvibe-stdlib/")).map(s => s.id));
    const exported = new Set();
    const checked = [];
    const failures = [];
    for (const {moduleId,targetId} of specification.exports) {
        if (!modules.has(moduleId)) continue;
        if (exported.has(targetId)) failures.push(`Duplicate export ${targetId}`);
        exported.add(targetId);
        if (!expected.has(targetId)) failures.push(`Unexpected export ${targetId}`);
    }
    for (const id of cases.keys()) {
        if (!exported.has(id)) failures.push(`Unpublished case ${id}`);
    }
    for (const id of expected) {
        if (!exported.has(id)) {
            failures.push(`Missing export ${id}`);
            continue;
        }
        const rows = cases.get(id);
        if (!rows || rows.length < 2 || !rows.some(row =>
            row.query.kind === rows[0].query.kind && !isDeepStrictEqual(row.query,rows[0].query)
            && !isDeepStrictEqual(outcome(row.expected),outcome(rows[0].expected)))) {
            failures.push(`Missing contrasting cases ${id}`);
            continue;
        }
        const symbol = {snapshot:model.snapshot,symbol:id};
        const before = failures.length;
        for (const {query,expected:answer} of rows) {
            const {result,provenance,model:actual} = await service.evaluate(snapshot,{...query,symbol});
            if (actual?.snapshot !== model.snapshot || provenance?.name !== "Lean" || !(provenance.worker >= 1)
                || !(["true","false","point","contract"].includes(result.kind)
                    || (result.kind === "invalid" && result.diagnostic === "invalid-argument"))
                || !isDeepStrictEqual(outcome(result),outcome(answer))) {
                failures.push(`${id} ${query.kind} expected ${JSON.stringify(answer)}, got ${JSON.stringify(result)} (${provenance?.name ?? "no provider"})`);
            }
        }
        if (failures.length === before) checked.push(id);
    }
    return {checked,failures};
}
