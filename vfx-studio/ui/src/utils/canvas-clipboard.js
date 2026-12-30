/**
 * Copy / paste of a group of graph nodes together with the wires between them.
 * Shared between the React Flow canvas store actions and automated tests. Zero external dependencies.
 */

/** Offset applied to pasted nodes when no drop position is given, so copies never cover their originals. */
export const PASTE_CASCADE_OFFSET = 24;

/**
 * Captures the given nodes and the wires that connect them.
 * @param {Array<{ id: string }>} nodes All graph nodes
 * @param {Array<{ from: string; to: string; port: string }>} wires All graph wires
 * @param {string[]} ids Nodes to capture
 * @returns {{ nodes: object[]; wires: Array<{ from: string; to: string; port: string }> }} Detached fragment
 */
export function captureGraphFragment(nodes, wires, ids) {
  const wanted = new Set(ids || []);
  const selected = (nodes || []).filter(node => wanted.has(node.id));
  const selectedIds = new Set(selected.map(node => node.id));
  const inner = (wires || []).filter(wire => selectedIds.has(wire.from) && selectedIds.has(wire.to));
  return {
    nodes: selected.map(node => structuredClone(node)),
    wires: inner.map(wire => ({ from: wire.from, to: wire.to, port: wire.port }))
  };
}

/**
 * Creates fresh copies of a captured fragment with new node ids.
 * @param {{ nodes?: object[]; wires?: Array<{ from: string; to: string; port: string }> }} fragment Fragment to copy
 * @param {{ makeId: (prefix: string) => string; anchor?: { x: number; y: number } | null }} options
 *   `makeId` mints unique node ids; `anchor` places the top-left of the group at a canvas position
 * @returns {{ nodes: object[]; wires: Array<{ from: string; to: string; port: string }>; idMap: Map<string, string> }}
 *   Copied nodes, rewired internal wires and the original-to-copy id map
 */
export function instantiateGraphFragment(fragment, options) {
  const source = fragment?.nodes || [];
  const makeId = options.makeId;
  if (!source.length) return { nodes: [], wires: [], idMap: new Map() };

  const offsetX = options.anchor ? options.anchor.x - Math.min(...source.map(node => Number(node.x) || 0)) : PASTE_CASCADE_OFFSET;
  const offsetY = options.anchor ? options.anchor.y - Math.min(...source.map(node => Number(node.y) || 0)) : PASTE_CASCADE_OFFSET;
  const idMap = new Map();
  const mintId = node => makeId(String(node?.type || "node").slice(0, 4));

  const nodes = source.map(original => {
    const copy = structuredClone(original);
    copy.id = mintId(copy);
    copy.x = Math.round((Number(copy.x) || 0) + offsetX);
    copy.y = Math.round((Number(copy.y) || 0) + offsetY);
    idMap.set(original.id, copy.id);
    if (Array.isArray(copy.data?.children)) {
      copy.data.children = copy.data.children.map(child => ({ ...structuredClone(child), id: mintId(child) }));
    }
    return copy;
  });

  const wires = (fragment.wires || [])
    .map(wire => ({ from: idMap.get(wire.from), to: idMap.get(wire.to), port: wire.port }))
    .filter(wire => wire.from && wire.to);
  return { nodes, wires, idMap };
}

/**
 * Rewires the wires that fed the original nodes so the copies receive the same inputs.
 * Wires between copied nodes are skipped because they are already part of the fragment.
 * @param {Array<{ from: string; to: string; port: string }>} wires Wires of the graph the copies are pasted into
 * @param {Map<string, string>} idMap Original node id to copy id
 * @returns {Array<{ from: string; to: string; port: string }>} Wires to add for the copies
 */
export function collectInheritedWires(wires, idMap) {
  const copiedIds = new Set(idMap.values());
  const seen = new Set();
  const inherited = [];
  for (const wire of wires || []) {
    const to = idMap.get(wire.to);
    if (!to || idMap.has(wire.from) || copiedIds.has(wire.from)) continue;
    const key = `${to}:${wire.port}:${wire.from}`;
    if (seen.has(key)) continue;
    seen.add(key);
    inherited.push({ from: wire.from, to, port: wire.port });
  }
  return inherited;
}
