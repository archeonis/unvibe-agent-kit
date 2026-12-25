import { pointKey, type Point, type VariantPoint } from "@archeonis/unvibe-language";
import { traceEvent, traceObservation, type Candidate } from "./sampling-coverage.ts";

type Branch = Readonly<{state:Point;events:readonly Point[];polls:number}>;
type Snapshot = Branch & Readonly<{observed:Point}>;

export function traceCoverageCandidates({initial,commands,maximum,budget,snapshots,successors,label}:
  Readonly<{initial:readonly Point[];commands:readonly VariantPoint[];maximum:number;budget:number;
    snapshots:(branch:Branch,spend:()=>boolean)=>Iterable<Snapshot>;
    successors:(states:readonly Point[],command:VariantPoint)=>readonly {next:Point;output:Point}[];
    label:(command:VariantPoint)=>Point}>) {
  const candidates: Candidate<readonly number[]>[] = [];
  const queue: (Snapshot & {word:readonly number[];states:readonly Point[]})[] = [];
  let remaining = budget, limited = false;
  function spend() {
    if (remaining === 0) { limited = true; return false; }
    remaining--;
    return true;
  }
  for (const state of initial) {
    for (const branch of snapshots({state,events:[],polls:0},spend)) queue.push({...branch,word:[],states:[branch.observed]});
  }
  const seen = new Set<string>();
  for (const branch of queue) {
    if (!spend()) break;
    const observation = traceObservation(branch.states,branch.events);
    const key = JSON.stringify([branch.word,pointKey(branch.state),pointKey(observation)]);
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({input:branch.word,observation});
    if (branch.word.length >= maximum) continue;
    for (const [index,command] of commands.entries()) {
      if (!spend()) break;
      for (const {next,output} of successors([branch.state],command)) {
        const events = [...branch.events,traceEvent("command",label(command),command.payload,output)];
        for (const child of snapshots({state:next,events,polls:branch.polls},spend)) {
          queue.push({...child,word:[...branch.word,index],states:[...branch.states,child.observed]});
        }
      }
    }
  }
  return {candidates,limited,searched:budget-remaining};
}

export type CoverageBranch = Branch;
