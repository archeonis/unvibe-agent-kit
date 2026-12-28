import assert from "node:assert/strict";
import { pointEncoding } from "@archeonis/unvibe-plugin-api";

/**
 * @param {import("@archeonis/unvibe-plugin-api").SymbolRef} type
 * @param {string | undefined} verdict
 * @returns {import("@archeonis/unvibe-plugin-api").ObservationBatch}
 */
function observeAssessment(type,verdict) {
    /** @type {import("@archeonis/unvibe-plugin-api").SubjectRef} */
    const subject = {kind:"sut",profile:"assessment-fixture",setupVersion:"1",observationVersion:"1"};
    const projection = "assessment";
    if (verdict === undefined) return {subject,projection,coverage:"partial",values:[]};
    const finding = ["record",[
        ["id",["string","criterion"]],
        ["verdict",["string",verdict]],
        ["reason",["string","Observed criterion"]],
        ["references",["list",[]]],
    ]];
    const point = [pointEncoding,["record",[["criteria",["list",[finding]]]]]];
    return {
        subject,projection,coverage:"complete",
        values:[{type,encoding:pointEncoding,value:JSON.stringify(point)}],
    };
}

export async function checkAssessments(snapshot,service) {
    for (const [module,name] of [["Judge","Assessment"],["StdlibFixture","UserAssessment"]]) {
        const symbol = {snapshot:snapshot.view.model.snapshot,symbol:JSON.stringify([module,name])};
        let membershipRequests = 0;
        const check = async verdict => {
            const batch = observeAssessment(symbol,verdict);
            assert.equal(batch.subject.kind,"sut");
            const [observation] = batch.values;
            if (!observation) return {kind:"unknown",diagnostic:"missing-observation"};
            assert.equal(batch.projection,"assessment");
            assert.equal(batch.coverage,"complete");
            assert.deepEqual(observation.type,symbol);
            assert.equal(observation.encoding,"unvibe-point-v1");
            membershipRequests++;
            const result = await service.evaluate(snapshot,{
                kind:"member",symbol:observation.type,point:JSON.parse(observation.value),
            });
            assert.equal(result.provenance.name,"Lean");
            assert.ok(result.provenance.worker >= 1);
            return result.result;
        };
        assert.deepEqual(await check("met"),{kind:"true"});
        assert.deepEqual(await check("unmet"),{kind:"true"});
        assert.deepEqual(await check("pending"),{kind:"false"});
        assert.deepEqual(await check(undefined),{kind:"unknown",diagnostic:"missing-observation"});
        assert.equal(membershipRequests,3);
    }
}
