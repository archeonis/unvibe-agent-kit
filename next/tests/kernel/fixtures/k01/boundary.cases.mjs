import assert from "node:assert/strict";

export function checkBoundary(api, frozen) {
    const view = api.freezeLinkedModel(frozen.view);
    assert(Object.isFrozen(view) && Object.isFrozen(view.binders) && Object.isFrozen(view.binders[0]));
    assert.throws(() => { view.binders[0].name = "changed"; }, TypeError);
    assert.equal(view.lexicalReferences.length, 2);
    const ref = view.lexicalReferences[0].target;
    assert.equal(api.resolveSymbol(view, ref).value.id, view.binders[0].id);
    assert.equal(api.resolveSymbol(view, {...ref,snapshot:"different-model"}).code,"stale-snapshot");
    assert.equal(api.resolveSymbol(view, {...ref,symbol:"missing-symbol"}).code,"unknown-symbol");

    const declaration={snapshot:view.model.snapshot,symbol:'["Fixture","Result"]'};
    const request={
        apiVersion:1, model:view.model, route:"evaluation",
        obligation:{id:"fixture-result",family:"SEM-01",origin:declaration,clause:"result",judgment:"point",
            operands:[],assumptions:[],dependencies:[],subgoals:[],scope:{kind:"derived",domain:declaration},
            subject:{kind:"model",snapshot:view.model.snapshot},requiredEvidence:"observations"},
        inputs:[],
    };
    assert.equal(api.validateCheckRequest(request,view).ok,true);
    assert.equal(api.validateCheckRequest({...request,apiVersion:2},view).code,"incompatible-version");
    assert.equal(api.validateCheckRequest({...request,obligation:{...request.obligation,origin:{...declaration,symbol:"missing"}}},view).code,"unknown-symbol");
    assert.equal(api.validateCapability({apiVersion:2}).code,"incompatible-version");
    assert.equal(api.validateCapability({apiVersion:1,kind:"unknown"}).code,"invalid-tag");
    assert.equal(api.validateCandidate({kind:"dictated"},request,view).code,"invalid-tag");
    assert.equal(api.validateCandidate({kind:"proof",evidence:{}},request,view).code,"invalid-payload");

    const point='["unvibe-point-v1",["int","9007199254740993"]]';
    const candidate={kind:"observations",batch:{subject:request.obligation.subject,projection:"result",
        coverage:"complete",values:[{type:declaration,encoding:"unvibe-point-v1",value:point}]}};
    const admitted=api.validateCandidate(candidate,request,view);
    assert.equal(admitted.ok,true);
    assert.equal(admitted.value.batch.values[0].value,point);
    const brokenPoint={...candidate,batch:{...candidate.batch,values:[{...candidate.batch.values[0],value:"not a point"}]}};
    assert.equal(api.validateCandidate(brokenPoint,request,view).code,"invalid-payload");
    assert.equal(api.validateCandidate(candidate,{...request,obligation:{...request.obligation,requiredEvidence:"proof"}},view).code,
        "incompatible-evidence");
    return request;
}
