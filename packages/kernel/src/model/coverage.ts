import type { ModelCommand } from "../model.ts";

export type ModelEdge = Readonly<{
  id: string;
  target: number;
  visible?: ModelCommand & { output: ModelCommand["input"] };
  input: boolean;
}>;

type ModelPaths = Readonly<{
  initial: ReadonlySet<number>;
  outgoing: readonly (readonly ModelEdge[])[];
}>;

/** Shortest controllable paths, allowing passive and silent edges at zero command cost. */
export function targetPaths(model: ModelPaths, maxSteps: number) {
  const targets = new Map<string, readonly ModelCommand[] | undefined>();
  const layers: { node: number; path: readonly ModelCommand[] }[][] = [
    [...model.initial].map((node) => ({ node, path: [] })),
  ];
  const visited = new Set<number>();
  // Once a path is longer than maxSteps only reachability matters.
  for (let depth = 0; depth < layers.length; depth++) {
    const layer = layers[depth] ?? [];
    for (const { node, path } of layer) {
      if (visited.has(node)) continue;
      visited.add(node);
      for (const edge of [...model.outgoing[node]].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
        const command = edge.input ? edge.visible : undefined;
        const nextDepth = Math.min(depth + Number(command !== undefined), maxSteps + 1);
        const next = command && nextDepth <= maxSteps ? [...path, { label: command.label, input: command.input }] : path;
        if (command) targets.set(edge.id, nextDepth <= maxSteps ? next : undefined);
        if (!visited.has(edge.target)) {
          (layers[nextDepth] ??= []).push({ node: edge.target, path: next });
        }
      }
    }
  }
  return targets;
}
