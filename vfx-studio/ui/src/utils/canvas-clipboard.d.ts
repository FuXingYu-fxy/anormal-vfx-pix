import type { VfxNode, VfxWire } from "@ui/types/studio";

/** A detached group of nodes with the wires connecting them. */
export interface GraphFragment {
  nodes: VfxNode[];
  wires: Pick<VfxWire, "from" | "to" | "port">[];
}

export interface InstantiateOptions {
  /** Mints a unique node id for the given type prefix. */
  makeId: (prefix: string) => string;
  /** Canvas position for the top-left of the group; omitted to offset copies from the originals. */
  anchor?: { x: number; y: number } | null;
}

export interface InstantiatedFragment extends GraphFragment {
  /** Original node id to copy id. */
  idMap: Map<string, string>;
}

export const PASTE_CASCADE_OFFSET: number;

export function captureGraphFragment(nodes: VfxNode[], wires: VfxWire[], ids: string[]): GraphFragment;
export function instantiateGraphFragment(
  fragment: GraphFragment | null | undefined,
  options: InstantiateOptions
): InstantiatedFragment;
export function collectInheritedWires(wires: VfxWire[], idMap: Map<string, string>): GraphFragment["wires"];
