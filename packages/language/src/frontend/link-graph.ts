import { SpecificationError, type Span } from "../core/model.ts";

export type Edge = Readonly<{ targetId: string; span: Span }>;

// Iterative DFS keeps long chains of declaration or module references off the call stack.
export function rejectCycles(
  graph: ReadonlyMap<string, readonly Edge[]>, label: string, relevant: (id: string) => boolean = () => true,
): void {
  const seen = new Set<string>();
  const finished: string[] = [];
  const incoming = new Map<string, string[]>();
  for (const [source, edges] of graph) {
    for (const { targetId } of edges) {
      const entries = incoming.get(targetId);
      if (entries) entries.push(source);
      else incoming.set(targetId, [source]);
    }
  }
  for (const root of graph.keys()) {
    if (seen.has(root)) continue;
    seen.add(root);
    const stack = [{ id: root, next: 0 }];
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const edge = graph.get(frame.id)?.[frame.next++];
      if (!edge) {
        finished.push(frame.id);
        stack.pop();
      } else if (!seen.has(edge.targetId)) {
        seen.add(edge.targetId);
        stack.push({ id: edge.targetId, next: 0 });
      }
    }
  }
  // The reverse traversal partitions the graph into strongly connected components.
  seen.clear();
  for (const root of finished.reverse()) {
    if (seen.has(root)) continue;
    const component = new Set([root]);
    const stack = [root];
    seen.add(root);
    while (stack.length) {
      for (const id of incoming.get(stack.pop()!) ?? []) {
        if (seen.has(id)) continue;
        component.add(id);
        seen.add(id);
        stack.push(id);
      }
    }
    for (const id of component) {
      if (!relevant(id)) continue;
      const edge = graph.get(id)?.find(({ targetId }) => component.has(targetId));
      if (edge) throw new SpecificationError(`${label} involving ${id}`, edge.span);
    }
  }
}
