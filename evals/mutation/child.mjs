import { spawnSync } from "node:child_process";

export function runChild(root,entry,args,budgetMs,input) {
  const started = performance.now();
  const worker = spawnSync(process.execPath,[entry,...args],{
    cwd:root,input,encoding:"utf8",timeout:budgetMs,maxBuffer:2_000_000,
  });
  const elapsedMs = Math.round(performance.now()-started);
  if (worker.error?.code === "ETIMEDOUT") return {state:"unresolved",reason:"timeout",elapsedMs};
  if (worker.error || worker.signal || ![0,1].includes(worker.status)) {
    return {state:"unresolved",reason:"execution-fault",elapsedMs};
  }
  try {
    return {state:"completed",report:JSON.parse(worker.stdout),elapsedMs};
  } catch {
    return {state:"unresolved",reason:"invalid-report",elapsedMs};
  }
}
