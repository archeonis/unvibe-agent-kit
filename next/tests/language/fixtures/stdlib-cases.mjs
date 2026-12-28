// Independent known answers, never derived from the declarations under test.
export const cases = new Map();
const record = fields => ["record",Object.entries(fields)];
const list = (...items) => ["list",items];
const set = (...items) => ["set",items];
const variant = (tag,value=["unit"]) => ["variant",tag,value];
const str = value => ["string",value];
const int = value => ["int",String(value)];
const text = str("x");
const flag = ["bool",false];
const integer = ["code",["primitive","int"]];

function register(name,rows) {
    const id = JSON.stringify(name.split("."));
    if (cases.has(id)) throw new Error("Duplicate cases for " + name);
    cases.set(id,rows);
}
function member(name,yes,no,args=[]) {
    register(name,[yes,no].map((point,i) => ({query:{kind:"member",args,point},expected:{kind:i ? "false":"true"}})));
}
function truth(name,yes,no) {
    register(name,[yes,no].map((args,i) => ({query:{kind:"truth",args},expected:{kind:i ? "false":"true"}})));
}
function point(name,...samples) {
    register(name,samples.flatMap(([args,value]) => [
        {query:{kind:"point",args},expected:{kind:"point",value}},
        {query:{kind:"contract",args},expected:{kind:"contract",satisfied:true,observation:value}},
    ]));
}
function product(name,fields) {
    const [, ...rest] = Object.entries(fields);
    member(name,record(fields),["record",rest]);
}

const node = {kind:text,ancestorsInFunction:set(str("Block"))};
product("Ast.Node",node);
product("Ast.ControlBody",{kind:text,branch:text,statementCount:int(1)});
product("Ast.Keyword",{text});
product("Ast.Identifier",{name:text});
truth("Ast.isKind",[record(node),"x"],[record(node),"y"]);
truth("Ast.hasAncestorInFunction",[record(node),"Block"],[record(node),"x"]);
product("Call.Direct",{name:text});
product("Call.Member",{name:text,receiverIsArray:flag});
const edge = {source:text,target:text,specifier:text,external:flag,typeOnly:flag};
product("Dependency.Edge",edge);
product("Dependency.ScopedEdge",{...edge,targetMatches:flag});
product("Dependency.Scope",{fromPattern:text,targetPattern:text});
product("Dependency.Specifier",{specifier:text,typeOnly:flag});
product("Metrics.Function",{parameterCount:int(1),statementReads:list(set(text)),sharedPairs:int(0),totalPairs:int(0)});
product("StaticRules.ExpectedFinding",{file:text,line:int(1),column:int(1),message:text});
product("Judge.Rubric",{claim:text,criteria:list()});
const assessment = verdict => record({criteria:list(record({id:text,reason:text,verdict:str(verdict),references:list()}))});
member("Judge.Assessment",assessment("met"),assessment("pending"));

const path = list();
const control = {nodes:set(path),entry:path,halt:path,edges:set(),branches:set()};
product("Session.Message",{sender:text,receiver:text,operation:text});
member("Session.Protocol",variant("Done"),variant("Unknown"));
member("Session.Segment",variant("Index",int(0)),variant("Index",text));
member("Session.Path",path,list(text));
member("Session.Choice",variant("Exit"),variant("Unknown"));
product("Session.Decision",{owner:text,site:path,choice:variant("Exit")});
member("Session.Event",variant("Plain"),variant("Exit"));
product("Session.Edge",{source:path,target:path,event:variant("Plain")});
product("Session.BranchSite",{site:path,decider:text,cases:["map",[]]});
product("Session.ControlGraph",control);
member("Role.Label",variant("Send",record({peer:text,operation:text})),variant("Send"));
member("Role.Local",variant("Done"),variant("Unknown"));
member("Role.Belief",set(path),set(text));
member("Role.ViewEvent",variant("Hidden"),variant("Unknown"));
product("Role.ViewEdge",{source:path,target:path,event:variant("Hidden")});
const view = {control:record(control),self:text,edges:set()};
product("Role.View",view);
member("Role.ValidView",record(view),record({...view,control:record({...control,nodes:set()})}));
member("Role.RoleId",variant("Explicit",text),variant("Explicit"));

member("Strings.CodeUnit",65535n,65536n);
member("Strings.NonEmpty","x","");
truth("Strings.Prefix",["a","ab"],["b","ab"]);
point("Strings.Units",[["A"],list(int(65))],[[""],list()]);
point("Strings.FromUnits",[[list(int(65))],str([65])],[[list()],str([])]);
for (const name of ["Collection.FieldSet","Refinement.FieldSet"]) {
    member(name,record({x:text}),record({}),[set(text)]);
}
const xs = list(int(1),int(1));
point("Collection.ToSet",[[integer,xs],set(int(1))],[[integer,list()],set()]);
point("Collection.Indices",[[integer,xs],set(int(0),int(1))],[[integer,list()],set()]);
point("Collection.Count",[[integer,xs,1n],int(2)],[[integer,xs,2n],int(0)]);
member("Collection.NonEmptyList",xs,list(),[integer]);
member("Collection.NonEmptySet",set(int(1)),set(),[integer]);
member("Collection.UniqueList",list(int(1)),xs,[integer]);
truth("Collection.ContainsAll",[integer,xs,set(int(1))],[integer,xs,set(int(2))]);
truth("Collection.Disjoint",[integer,set(int(1)),set(int(2))],[integer,set(int(1)),set(int(1))]);
truth("Collection.Subset",[integer,set(),set(int(1))],[integer,set(int(1)),set()]);

const two = [integer,integer];
const three = [...two,integer];
const four = [...three,integer];
const one = int(1);
const other = int(2);
const pair = (first,second) => record({first,second});
const forward = pair(one,other);
const reverse = pair(other,one);
const relation = set(forward);
const ambiguous = set(forward,pair(one,one));
const nodes = set(one,other);
member("Coverage.Call",record({arguments:one,result:other}),record({arguments:one}),two);
const event = record({kind:text,label:one,input:one,output:other});
member("Coverage.Event",event,record({kind:text}),three);
member("Coverage.Trace",record({states:list(one),events:list(event)}),record({states:list(one),events:list(one)}),four);
member("Relation.Pair",forward,pair(one,text),two);
member("Relation.Value",relation,set(one),two);
point("Relation.MakePair",[[...two,1n,2n],forward],[[...two,2n,1n],reverse]);
point("Relation.Domain",[[...two,relation],set(one)],[[...two,set()],set()]);
point("Relation.Range",[[...two,relation],set(other)],[[...two,set()],set()]);
point("Relation.Converse",[[...two,relation],set(reverse)],[[...two,set()],set()]);
point("Relation.Compose",[[...three,relation,set(reverse)],set(pair(one,one))],[[...three,relation,relation],set()]);
point("Relation.Image",[[...two,relation,set(one)],set(other)],[[...two,relation,set(other)],set()]);
truth("Relation.Functional",[...two,relation],[...two,ambiguous]);
truth("Relation.Total",[...two,set(one),relation],[...two,nodes,relation]);
member("Relation.FunctionOn",relation,ambiguous,[...two,set(one)]);
member("Refinement.Pair",record({concrete:one,abstract:other}),forward,two);
for (const name of ["Witnesses","CoversActual"]) {
    truth("Refinement." + name,[...two,set(other),set(one),relation],[...two,set(other),set(one),set()]);
}

const graph = record({nodes,edges:relation});
const singleton = record({nodes:set(one),edges:set()});
const offGraph = record({nodes:set(one),edges:relation});
member("Graph.Value",graph,record({nodes,edges:set(one)}),[integer]);
member("Graph.Valid",graph,offGraph,[integer]);
truth("Graph.Integrity",[integer,graph],[integer,offGraph]);
point("Graph.PositiveClosure",[[integer,graph],relation],[[integer,singleton],set()]);
point("Graph.Closure",[[integer,singleton],set(pair(one,one))],[[integer,record({nodes:set(),edges:set()})],set()]);
point("Graph.Reach",[[integer,graph,set(other)],set(other)],[[integer,graph,set()],set()]);
truth("Graph.PositiveReachable",[integer,graph,1n,2n],[integer,graph,1n,1n]);
truth("Graph.Reachable",[integer,graph,1n,1n],[integer,graph,2n,1n]);
truth("Graph.Acyclic",[integer,graph],[integer,record({nodes,edges:set(forward,reverse)})]);
point("Graph.Induced",[[integer,graph,nodes],graph],[[integer,graph,set(one)],singleton]);

const argument = record({context:one,input:one});
const result = record({next:other,output:other});
const step = record({context:one,input:one,next:other,output:other});
member("Operation.Arguments",argument,result,two);
member("Operation.Results",result,argument,two);
member("Operation.Step",step,argument,four);
const contract = (domain,outcomes) => record({domain,outcomes});
const total = contract(set(one),relation);
const empty = contract(set(),set());
const partial = contract(nodes,relation);
member("Operation.Contract",total,contract(set(one),set(one)),two);
member("Operation.Admissible",total,partial,two);
truth("Operation.Integrity",[...two,total],[...two,contract(set(),relation)]);
truth("Operation.Total",[...two,total],[...two,partial]);
truth("Operation.NonVacuous",[...two,total],[...two,empty]);
truth("Operation.Deterministic",[...two,total],[...two,contract(set(one),ambiguous)]);
truth("Operation.Applies",[...two,total,1n],[...two,total,2n]);
point("Operation.Outcomes",[[...two,total,1n],set(other)],[[...two,total,2n],set()]);
const steps = contract(set(argument),set(pair(argument,result)));
point("Operation.FromSteps",[[...four,set(argument),set(step)],steps],[[...four,set(),set()],empty]);
point("Operation.ToSteps",[[...four,steps],set(step)],[[...four,empty],set()]);
const refinement = (H,G) => record({abstract:total,concrete:total,H,G});
const matching = refinement(set(pair(one,one)),set(pair(forward,forward)));
const unmatched = refinement(set(),set());
member("Operation.RefinementRecord",matching,record({}),four);
truth("Operation.Refines",[...four,matching],[...four,unmatched]);
member("Operation.ValidRefinement",matching,unmatched,four);

const five = [...four,integer];
const eight = [...four,...four];
const map = (...entries) => ["map",entries];
const visible = record({label:one,input:one,output:other});
const offer = record({label:one,input:one});
const tau = variant("Tau");
const transition = (observation,target) => record({source:one,observation,target});
const loop = transition(tau,one);
const send = transition(variant("Visible",visible),other);
const lts = (changes={}) => record({nodes:set(one),initial:set(one),terminal:set(one),
    labels:set(),inputLabels:set(),edges:set(),...changes});
const done = lts();
const stuck = lts({terminal:set()});
const cycle = lts({edges:set(loop),terminal:set()});
const absent = lts({initial:set()});
const active = lts({nodes,terminal:set(other),labels:set(one),inputLabels:set(one),edges:set(send)});
member("Behavior.Visible",visible,offer,three);
member("Behavior.Observation",tau,variant("Visible"),three);
member("Behavior.Edge",send,forward,four);
member("Behavior.LTS",done,singleton,four);
member("Behavior.ValidLTS",done,absent,four);
truth("Behavior.Integrity",[...four,done],[...four,absent]);
for (const name of ["Underlying","PreterminalGraph"]) {
    point("Behavior."+name,[[...four,active],graph],[[...four,done],singleton]);
}
const identity = set(pair(one,one));
point("Behavior.SilentGraph",[[...four,cycle],record({nodes:set(one),edges:identity})],[[...four,done],singleton]);
for (const name of ["ReachableStates","PreterminalReachable"]) {
    point("Behavior."+name,[[...four,active],nodes],[[...four,done],set(one)]);
}
truth("Behavior.DeadlockFree",[...four,done],[...four,stuck]);
for (const name of ["NoSilentDivergence","NoPreterminalCycles","Progress","Terminates"]) {
    truth("Behavior."+name,[...four,active],[...four,cycle]);
}
member("Behavior.Context",record({state:one,environment:one}),argument,two);
member("Behavior.Next",variant("Keep"),variant("Replace"),[integer]);
member("Behavior.Action",record({silent:flag,contract:empty}),record({silent:flag,contract:partial}),four);
const machine = (initial,terminal) => record({states:set(one),initial,terminal,inputLabels:set(),actions:map()});
const halted = machine(set(one),set(one));
const badMachine = machine(set(),set());
member("Behavior.Machine",halted,done,five);
member("Behavior.ValidMachine",halted,badMachine,five);
truth("Behavior.MachineIntegrity",[...five,halted],[...five,badMachine]);
point("Behavior.EffectiveNext",[[integer,1n,variant("Keep")],one],[[integer,1n,variant("Replace",other)],other]);
point("Behavior.Project",[[...five,halted],done],[[...five,machine(set(one),set())],stuck]);
member("Behavior.ActionTarget",variant("Silent"),variant("Label"),[integer]);
member("Behavior.Offer",offer,visible,two);
const mapping = (changes={}) => record({concrete:done,abstract:done,gluing:identity,actions:map(),
    observations:set(),inputs:set(),translations:set(),requiredInitial:set(one),...changes});
const mapped = mapping();
const incomplete = mapping({gluing:set()});
const badMap = mapping({gluing:relation});
member("Behavior.RefinementRecord",mapped,matching,eight);
member("Behavior.MappedRefinement",mapped,badMap,eight);
truth("Behavior.ValidMaps",[...eight,mapped],[...eight,badMap]);
point("Behavior.WeakVisible",[[...four,active],set(send)],[[...four,cycle],set()]);
truth("Behavior.Match",[...eight,mapped,loop,1n,1n],[...eight,mapped,loop,1n,2n]);
point("Behavior.GreatestSimulation",[[...eight,mapped],identity],[[...eight,incomplete],set()]);
point("Behavior.OfferedInputs",[[...four,active,1n],set(offer)],[[...four,active,2n],set()]);
truth("Behavior.InputsPreserved",[...eight,mapped,identity],[...eight,mapping({abstract:active}),identity]);
for (const name of ["InitialCorrespondence","ExternalInitialPreserved"]) {
    truth("Behavior."+name,[...eight,mapped,identity],[...eight,mapped,set()]);
}
truth("Behavior.TerminalCorrespondence",[...eight,mapped,identity],[...eight,mapping({abstract:stuck}),identity]);
truth("Behavior.Refines",[...eight,mapped,true],[...eight,incomplete,true]);
member("Behavior.ValidRefinement",mapped,incomplete,[...eight,true]);

const zeroType = ["code",["empty"]];
const onlyOne = ["code",["int-interval","1","1"]];
truth("Refinement.Included",[integer,onlyOne],[zeroType,onlyOne]);
truth("Refinement.Covers",[onlyOne,zeroType,zeroType],[onlyOne,onlyOne,zeroType]);
truth("Refinement.ActualIncluded",[integer,onlyOne,set(one)],[zeroType,onlyOne,set(one)]);

const y = str("y");
const message = record({sender:text,receiver:y,operation:text});
const protocol = variant("Send",message);
const skip = variant("Seq",list());
const wire = record({inputType:onlyOne,values:set(one)});
const wires = map([text,wire]);
const participants = set(text,y);
const session = (changes={}) => record({id:text,participants,wires:map(),protocol:skip,...changes});
const quiet = session();
const talk = session({wires,protocol});
const missingWire = session({protocol});
const halt = list(variant("Slot",str("halt")));
const paths = set(path,halt);
const arc = event => record({source:path,event,target:halt});
const graphOf = event => record({nodes:paths,entry:path,halt,edges:set(arc(event)),branches:set()});
const plain = graphOf(variant("Plain"));
const sending = graphOf(protocol);
const transmit = variant("Visible",record({label:message,input:one,output:["unit"]}));
const sessionLts = (labels,observation) => lts({nodes:paths,initial:set(path),terminal:set(halt),labels,
    edges:set(record({source:path,target:halt,observation}))});
member("Session.Wire",wire,record({inputType:onlyOne,values:set(text)}),[integer]);
member("Session.WireTable",wires,map([text,one]),[integer]);
member("Session.Spec",quiet,record({}),[integer]);
member("Session.ValidSpec",talk,missingWire,[integer]);
truth("Session.WellFormed",[integer,talk],[integer,missingWire]);
point("Session.InputWire",[[integer,onlyOne,set(one)],wire],
    [[integer,zeroType,set()],record({inputType:zeroType,values:set()})]);
point("Session.Control",[[integer,quiet],plain],[[integer,talk],sending]);
point("Session.Underlying",[[plain],record({nodes:paths,edges:set(pair(path,halt))})],
    [[record(control)],record({nodes:set(path),edges:set()})]);
point("Session.Payloads",[[integer,talk,message],set(one)],[[integer,quiet,message],set()]);
point("Session.ToLTS",[[integer,quiet],sessionLts(set(),tau)],[[integer,talk],sessionLts(set(message),transmit)]);

const peer = record({peer:y,operation:text});
const sendingLabel = variant("Send",peer);
const receivingLabel = variant("Receive",peer);
const action = variant("Action",sendingLabel);
const hidden = variant("Hidden");
const makeView = (self,control,event) => record({control,self,edges:set(arc(event))});
const quietView = makeView(text,plain,hidden);
const senderView = makeView(text,sending,action);
const belief = set(path);
const end = set(halt);
const projected = self => record({id:variant("Projected",record({session:text,participant:self})),
    view:makeView(self,plain,hidden),wires:map(),shape:skip});
const explicit = record({id:variant("Explicit",text),view:quietView,wires:map(),shape:skip});
const sender = record({id:variant("Explicit",text),view:senderView,wires,shape:sendingLabel});
member("Role.Model",explicit,record({}),[integer]);
member("Role.Projected",projected(text),explicit,[integer]);
member("Role.ProjectionResult",variant("Ok",projected(text)),variant("Invalid"),[integer]);
member("Role.ExplicitResult",variant("Invalid"),variant("Unknown"),[integer]);
point("Role.Erase",[[protocol,"x"],sendingLabel],[[protocol,"z"],skip]);
point("Role.Conjugate",[[sendingLabel],receivingLabel],[[receivingLabel],sendingLabel]);
point("Role.Classify",[[protocol,"x"],action],[[protocol,"z"],hidden]);
point("Role.BuildView",[[plain,"x"],quietView],[[sending,"x"],senderView]);
point("Role.Close",[[quietView,belief],paths],[[senderView,belief],belief]);
point("Role.Advance",[[senderView,belief,action],end],[[senderView,end,action],set()]);
point("Role.Initial",[[quietView],paths],[[senderView],belief]);
point("Role.States",[[quietView],set(paths)],[[senderView],set(belief,end)]);
point("Role.Events",[[senderView,belief],set(action)],[[quietView,paths],set()]);
truth("Role.CanHalt",[quietView,paths],[senderView,belief]);
point("Role.WireValues",[[integer,sender,sendingLabel],set(one)],[[integer,explicit,sendingLabel],set()]);
point("Role.Project",[[integer,quiet,"x"],variant("Ok",projected(text))],[[integer,quiet,"y"],variant("Ok",projected(y))]);
point("Role.Explicit",[[integer,"x","x",skip,map()],variant("Ok",explicit)],
    [[integer,"x","x",sendingLabel,map()],variant("Invalid")]);

// A nondecider cannot distinguish an empty branch from a branch that
// requires sending immediately, before it observes any incoming message.
const branches = map([text,skip],[y,protocol]);
const branch = variant("Branch",record({decider:y,cases:branches}));
const ambiguousSession = session({protocol:branch,wires});
truth("Role.SessionProjectable",[integer,quiet],[integer,ambiguousSession]);
const choicePaths = [text,y].map(key => list(variant("Case",key)));
const choices = [text,y].map((key,i) => record({source:path,target:choicePaths[i],
    event:variant("Choose",record({owner:y,site:path,choice:variant("Case",key)}))}));
const branching = record({nodes:set(path,...choicePaths),entry:path,halt:choicePaths[0],edges:set(...choices),
    branches:set(record({site:path,decider:y,cases:branches}))});
const ambiguousView = record({self:text,control:branching,
    edges:set(...choicePaths.map(target => record({source:path,event:hidden,target})))});
truth("Role.Projectable",[quietView],[ambiguousView]);

const quietLts = lts({nodes:set(paths),initial:set(paths),terminal:set(paths)});
const senderLts = lts({nodes:set(belief,end),initial:set(belief),terminal:set(end),labels:set(sendingLabel),
    edges:set(record({source:belief,target:end,observation:variant("Visible",
        record({label:sendingLabel,input:one,output:["unit"]}))}))});
point("Role.ToLTS",[[integer,explicit],quietLts],[[integer,sender],senderLts]);

// Each participant of the empty sequence knows both control locations.
// A one-state terminal machine simulates this role without taking any step.
const simulation = state => set(pair(state,paths));
const terminalMachine = state => lts({nodes:set(state),initial:set(state),terminal:set(state)});
const roleProof = (self,state) => record({role:projected(self),machine:terminalMachine(state),
    refinement:mapping({concrete:terminalMachine(state),abstract:quietLts,gluing:simulation(state),
        requiredInitial:set(paths)})});
const proof = roleProof(text,one);
member("Role.RefinementRecord",proof,mapped,four);
member("Role.ValidRefinement",proof,record({}),four);
point("Role.Simulation",[[...four,proof],simulation(one)],[[...four,roleProof(text,other)],simulation(other)]);

const assignment = (self,state) => record({machineId:self,refinementId:self,roleRefinement:roleProof(self,state),
    machine:record({states:set(state),initial:set(state),terminal:set(state),inputLabels:set(),actions:map()})});
const plan = state => record({session:quiet,assignments:map([text,assignment(text,state)],[y,assignment(y,state)])});
const unassigned = record({session:quiet,assignments:map()});
const assigned = plan(one);
const alternate = plan(other);
const endpoint = state => record({machine:state,knowledge:paths});
const stateAt = (control,state) => record({control,endpoints:map([text,endpoint(state)],[y,endpoint(state)])});
const start = state => stateAt(path,state);
const finish = state => stateAt(halt,state);
const move = state => record({source:start(state),observation:tau,target:finish(state)});
const reachable = state => set(start(state),finish(state));
const composed = state => lts({nodes:reachable(state),initial:set(start(state)),terminal:set(finish(state)),edges:set(move(state))});
member("Composition.ParticipantAssignment",assignment(text,one),proof,five);
member("Composition.Plan",unassigned,quiet,five);
truth("Composition.AssignmentsOK",[...five,assigned],[...five,unassigned]);
member("Composition.AssignedPlan",assigned,unassigned,five);
member("Composition.Endpoint",endpoint(one),one,[integer]);
member("Composition.State",start(one),endpoint(one),[integer]);
member("Composition.AdmittedState",start(one),start(other),[...five,assigned]);
point("Composition.Initial",[[...five,assigned],set(start(one))],[[...five,alternate],set(start(other))]);
point("Composition.Outgoing",[[...five,assigned,start(one)],set(move(one))],[[...five,assigned,finish(one)],set()]);
point("Composition.Reachable",[[...five,assigned],reachable(one)],[[...five,alternate],reachable(other)]);
point("Composition.ToLTS",[[...five,assigned],composed(one)],[[...five,alternate],composed(other)]);
member("Composition.ValidComposition",assigned,unassigned,five);
// Admission failures are distinct from a refuted predicate on an assigned plan.
for (const name of ["WireSafe","Receptive","Aligned","Compatible"]) {
    register("Composition."+name,[
        {query:{kind:"truth",args:[...five,assigned]},expected:{kind:"true"}},
        {query:{kind:"truth",args:[...five,unassigned]},expected:{kind:"invalid",diagnostic:"invalid-argument"}},
    ]);
}
