import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

function postgresBin() {
  const hasBinaries = (path)=>path && ["initdb","pg_ctl","psql"].every(tool=>existsSync(join(path,tool)));
  if (process.env.UNVIBE_POSTGRES_BIN) {
    if (!hasBinaries(process.env.UNVIBE_POSTGRES_BIN)) throw new Error("UNVIBE_POSTGRES_BIN does not contain initdb, pg_ctl and psql");
    return process.env.UNVIBE_POSTGRES_BIN;
  }
  const system = "/usr/lib/postgresql";
  return existsSync(system) && readdirSync(system).map(version=>join(system,version,"bin")).find(hasBinaries);
}

const model = `import Coverage.*
module Checkout requires Coverage.Trace end requires
  type Command = sum Capture:Unit end sum end type
  type Pending:point Int = 0 end type
  type Paid:point Int = 1 end type
  type Step(s:Int,c:Command):point product next:Int,output:Int end product =
    record next:1,output:1 end record end type
  type Gluing(a:Int,b:Int) = a=b end type
  type Carrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
    record abstractStates:set[0,1],concreteStates:set[0,1,2],commands:set[Variant("Capture",unit)] end record
  end type
  type Traces:point product kind:String,maxSteps:Int,runs:Int end product =
    record kind:"traces",maxSteps:2,runs:2 end record end type
  type Repeat(xs:Set(Coverage.Trace(Quote(Int),Quote(String),Quote(Unit),Quote(Int)))) =
    exists t in xs where cardinality(t.events)=2 end exists end type
  type GeneratedScope:point product carrier:Set(Int),maxSteps:Int,
      traces:Set(product state:Int,setup:product amount:Int end product end product) end product =
    record carrier:set[0,1],maxSteps:2,
      traces:collect set n in set[10,20] yield record state:0,setup:record amount:n end record end record end collect
    end record
  end type
  refinement Generated abstract initial Checkout.Pending step Checkout.Step end abstract
    concrete "../checkout.mjs" gluing Checkout.Gluing carrier Checkout.Carrier scope Checkout.Traces
    sampling Checkout.GeneratedScope coverage Checkout.Repeat
  end refinement
  type Inputs:point Set(Int) = set[0,1] end type
  type Calls:point product kind:String,runs:Int end product = record kind:"inputs",runs:2 end record end type
  type QuotePrice(n:Int):point Int = n+1 end type
  type Consistent = 1=1 end type
  refinement Logic abstract truth Checkout.Consistent end abstract end refinement
  refinement Route abstract initial Checkout.Pending step Checkout.Step end abstract
    concrete "../checkout.mjs" gluing Checkout.Gluing carrier Checkout.Carrier scope Checkout.Traces coverage Checkout.Repeat
  end refinement
  refinement Prefilled abstract initial Checkout.Paid step Checkout.Step end abstract
    concrete "../checkout.mjs" gluing Checkout.Gluing carrier Checkout.Carrier scope Checkout.Traces
  end refinement
  refinement Quote abstract operation Checkout.QuotePrice end abstract
    concrete "../checkout.mjs" carrier Checkout.Inputs scope Checkout.Calls
  end refinement
end module`;

const checkout = `
import {execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {appendFile,readFile} from "node:fs/promises";
import {join} from "node:path";
import {promisify} from "node:util";
import {openSutSession,observeState} from "@archeonis/unvibe-sut-api";
const run = promisify(execFile);
const record = (entry)=>appendFile("events",entry+"\\n");
const mutant = false;
const sql = async (statement) => (await run(process.env.UNVIBE_SUT_PSQL,[
  "-h",process.env.UNVIBE_SUT_SOCKET,"-U","verifier","-d","postgres",
  "-X","-A","-t","-q","-v","ON_ERROR_STOP=1","-c",statement,
])).stdout.trim();
async function capturePayment(config,query) {
  if (config === "stub") return 1n;
  return BigInt(await query("INSERT INTO payments VALUES (1) RETURNING amount"));
}
export default function direct() { throw new Error("Expected an isolated session"); }
direct[openSutSession] = async ({configuration,projectRoot})=>{
  const schema = "checkout_"+randomUUID().replaceAll("-","");
  const query = statement=>sql("SET search_path TO "+schema+"; "+statement);
  const close = async ()=>{
    await sql("DROP SCHEMA "+schema+" CASCADE");
    await record("close:"+configuration);
  };
  await sql("CREATE SCHEMA "+schema);
  try {
    await record("open:"+configuration);
    await query(await readFile(join(projectRoot,"migration.sql"),"utf8"));
    return {
      async reset(initial) {
        const state = initial.kind === "trace" && initial.initialStates[0] === 1n ? 1n : 0n;
        await record("reset:"+configuration+":"+state);
        await query("TRUNCATE orders,payments,setup_data; "+await readFile(join(projectRoot,configuration+".sql"),"utf8"));
        if (initial.setup !== undefined) {
          const amount = initial.setup.amount;
          if (typeof amount !== "bigint") throw new Error("Expected generated startup amount");
          await query("INSERT INTO setup_data VALUES ("+amount+")");
          await record("generated:"+configuration+":"+await query("SELECT amount FROM setup_data"));
        }
        if (state === 1n) await query("UPDATE orders SET status=1");
        if (initial.kind === "operation") return async n=>{
          const price = BigInt(await query("SELECT status FROM orders"))+n+1n;
          await query("UPDATE orders SET status=1");
          return mutant ? price+1n : price;
        };
        return {
          async [observeState]() { return BigInt(await query("SELECT status FROM orders")); },
          async step() {
            const status = await this[observeState]();
            if (status === 1n && !mutant) return status;
            const amount = await capturePayment(configuration,query);
            const next = status+amount;
            await query("UPDATE orders SET status="+next);
            return next;
          }
        };
      },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
};
`;

export async function runSutSessionScenario({root,cli,installedApi=false}) {
  const bin = postgresBin();
  if (!bin) {
    if (process.env.GITHUB_ACTIONS) throw new Error("PostgreSQL binaries are required in integration CI");
    return false;
  }
  const cluster = await mkdtemp(join(tmpdir(),"uvpg-"));
  const data = join(cluster,"data");
  const pg = (file,args)=>execFileSync(join(bin,file),args,{encoding:"utf8",timeout:60_000});
  let initialized = false;
  try {
    pg("initdb",["-D",data,"-U","verifier","-A","trust","--no-locale","--no-instructions"]);
    initialized = true;
    pg("pg_ctl",["-D",data,"-l",join(cluster,"postgres.log"),"-o",`-k ${cluster} -c listen_addresses=''`,"-w","start"]);
    await mkdir(join(root,"spec"),{recursive:true});
    const save = (file,value)=>writeFile(join(root,file),value);
    const migration = "CREATE TABLE orders (status integer); CREATE TABLE payments (amount integer); CREATE TABLE setup_data (amount integer);";
    const baseline = "INSERT INTO orders VALUES (0);";
    await save("migration.sql",migration);
    await save("stub.sql",baseline);
    await save("sql.sql",baseline);
    await save("spec/checkout.uv",model);
    const implementation = installedApi ? checkout : checkout.replace(
      'import {openSutSession,observeState} from "@archeonis/unvibe-sut-api";',
      'const openSutSession = Symbol.for("@archeonis/unvibe-sut-api/v1/open-session"); const observeState = Symbol.for("@archeonis/unvibe-sut-api/v1/observe-state");');
    await save("checkout.mjs",implementation);
    const configuration = (refinement,name)=>({refinement:"Checkout."+refinement,configuration:name,inputs:["migration.sql",name+".sql"]});
    const registrations = [
      configuration("Route","stub"),configuration("Route","sql"),configuration("Prefilled","sql"),configuration("Quote","stub"),
      configuration("Generated","stub"),configuration("Generated","sql"),
    ];
    const register = (sut)=>save("package.json",JSON.stringify({type:"module",unvibe:{sut}}));
    await register(registrations);
    const env = {...process.env,UNVIBE_SUT_PSQL:join(bin,"psql"),UNVIBE_SUT_SOCKET:cluster};
    const ledger = ()=>readFile(join(root,"events"),"utf8");
    function run(...args) {
      const command = spawnSync(process.execPath,[cli,"verify","--json",...args],{cwd:root,env,encoding:"utf8",timeout:60_000});
      assert.ifError(command.error);
      assert.equal(command.signal,null);
      const report = JSON.parse(command.stdout);
      assert.ok(report.obligations,JSON.stringify(report));
      return Object.fromEntries(report.obligations.map(item=>[item.key,item.checks]));
    }
    function each(checks,assertCheck) { assert.ok(checks?.length); checks.forEach(assertCheck); }
    const first = run("--changed");
    for (const key of ["Route@sql","Route@stub","Prefilled@sql","Quote@stub"]) each(first["Checkout."+key],check=>{
      assert.equal(check.execution,"ran");
      assert.equal(check.result.verdict,"inconclusive",JSON.stringify(check));
      assert.equal(check.result.basis,"empirical",JSON.stringify(check));
    });
    let calls = await ledger();
    for (const profile of ["stub","sql"]) {
      assert.ok(calls.includes("generated:"+profile+":10"));
      assert.ok(calls.includes("generated:"+profile+":20"));
      each(first["Checkout.Generated@"+profile],check=>assert.equal(check.result.detail.samplingReplay.version,2));
    }
    assert.match(calls,/reset:sql:1/u);
    assert.match(calls,/reset:stub:0/u);
    assert.equal((calls.match(/^open:/gmu)??[]).length,(calls.match(/^close:/gmu)??[]).length);
    const unchanged = run("--changed");
    for (const checks of Object.values(unchanged)) each(checks,check=>assert.equal(check.execution,"reused"));
    assert.equal(await ledger(),calls);

    await save("stub.sql",baseline+" -- changed stub fixture");
    const stub = run("--changed");
    each(stub["Checkout.Route@stub"],check=>assert.equal(check.execution,"ran"));
    each(stub["Checkout.Route@sql"],check=>assert.equal(check.execution,"reused"));
    each(stub["Checkout.Logic"],check=>assert.equal(check.execution,"reused"));
    assert.doesNotMatch((await ledger()).slice(calls.length),/open:sql/u);
    await save("migration.sql",migration+" -- changed migration");
    const common = run("--changed");
    for (const key of ["Route@sql","Route@stub","Prefilled@sql","Quote@stub"]) {
      each(common["Checkout."+key],check=>assert.equal(check.execution,"ran"));
    }
    each(common["Checkout.Logic"],check=>assert.equal(check.execution,"reused"));
    const coverage = common["Checkout.Route@sql"].find(check=>check.key === "mbt").result.detail.samplingCoverage;
    assert.equal(coverage.status,"satisfied");
    await save("coverage.json",JSON.stringify(coverage.evidence));
    const repeat = async ()=>{
      const args = [cli,"verify","--json","--obligation","Checkout.Route@sql","--coverage-replay","coverage.json"];
      const {stdout} = await exec(process.execPath,args,{cwd:root,env,timeout:60_000}).catch(error=>{
        // An empirical replay still leaves the implementation obligation open.
        assert.equal(error.code,1,error.stderr);
        return error;
      });
      const report = JSON.parse(stdout);
      assert.equal(report.obligations[0].checks[0].result.detail.samplingCoverage.replayed,true);
    };
    const repeats = await Promise.allSettled([repeat(),repeat()]);
    for (const result of repeats) if (result.status === "rejected") throw result.reason;

    await save("sql.sql","INSERT INTO orders VALUES (2);");
    const badInitial = run("--changed","--obligation","Checkout.Route@sql");
    each(badInitial["Checkout.Route@sql"],check=>assert.equal(check.result.verdict,"execution-fault"));
    const retried = run("--changed","--obligation","Checkout.Route@sql");
    each(retried["Checkout.Route@sql"],check=>assert.equal(check.execution,"ran"));
    await save("sql.sql",baseline);
    await save("checkout.mjs",implementation.replace("const mutant = false","const mutant = true"));
    for (const key of ["Route@sql","Quote@stub"]) {
      const broken = run("--obligation","Checkout."+key)["Checkout."+key];
      each(broken,({key:method,result})=>{
        assert.equal(result.verdict,"refuted",JSON.stringify(result));
        assert.equal(result.detail.replayed,true);
        const replay = ["--seed",String(result.detail.seed),...(result.detail.path ? ["--path",result.detail.path] : [])];
        const counterexample = run("--obligation","Checkout."+key,...replay)["Checkout."+key].find(check=>check.key===method);
        assert.equal(counterexample.result.verdict,"refuted");
        assert.deepEqual(counterexample.result.detail.trace ?? counterexample.result.detail.args,
          result.detail.trace ?? result.detail.args);
      });
    }
    await register(registrations.map(item=>item.refinement === "Checkout.Quote" ? {...item,reusable:false} : item));
    for (let attempt=0;attempt<2;attempt++) {
      each(run("--changed","--obligation","Checkout.Quote@stub")["Checkout.Quote@stub"],check=>assert.equal(check.execution,"ran"));
    }
    calls = await ledger();
    assert.equal((calls.match(/^open:/gmu)??[]).length,(calls.match(/^close:/gmu)??[]).length);
    assert.equal(pg("psql",["-h",cluster,"-U","verifier","-d","postgres","-X","-A","-t","-c",
      "SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'checkout_%'"]).trim(),"0");
    return true;
  } finally {
    try {
      if (initialized && existsSync(join(data,"postmaster.pid"))) pg("pg_ctl",["-D",data,"-m","fast","-w","stop"]);
    } finally { await rm(cluster,{recursive:true,force:true}); }
  }
}
