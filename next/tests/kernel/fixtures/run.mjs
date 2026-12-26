const open = (identity, diagnostic) => ({kind:"Open",value:{identity,diagnostic}});

export async function run(request, route, host, defect) {
    if (route.kind === "Unavailable") {
        const identity = defect === "replace-obligation" ? {...request,obligation:"other-claim"} : request;
        return open(identity,"no-eligible-route");
    }
    if (route.kind === "Untrusted") return open(request,"untrusted-route");

    const candidate = await host.load(route.value);
    if (candidate === null) return open(request,"no-candidate");

    const rechecked = host.recheck(candidate);
    const sameIdentity = ["obligation","model","subject","scope"].every(field=>candidate[field]===request[field]);
    const accepted = defect === "accept-unchecked" || (rechecked && sameIdentity);
    return {kind:accepted?"Accepted":"Rejected",value:request};
}
