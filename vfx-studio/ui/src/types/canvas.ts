import type { Edge, Node, XYPosition } from "@xyflow/react";
import type { VfxFile, VfxNode } from "@ui/types/studio";

/** Data carried by every React Flow node: the graph node plus a stable snapshot for thumbnails. */
export interface VfxNodeData extends Record<string, unknown> {
  /** Graph node snapshot; its `x`/`y` are stale on purpose, positions live on the React Flow node. */
  node: VfxNode;
  /** File snapshot used to compile thumbnails. Its identity only changes when graph content changes. */
  thumbFile: VfxFile;
  /** Asset registry used to resolve names, colors and previews. */
  registry: any;
}

/** The single React Flow node type used for every VFX graph node. */
export type VfxFlowNode = Node<VfxNodeData, "vfxNode">;

/** Data carried by every React Flow edge. */
export interface VfxEdgeData extends Record<string, unknown> {
  /** Port the wire feeds on the target node (`palette`, `element`, `trait`, `texture`, `shader`). */
  port: string;
  /** True when either endpoint is hidden (bypassed), which fades the wire. */
  dimmed: boolean;
}

/** The single React Flow edge type used for every wire. */
export type VfxFlowEdge = Edge<VfxEdgeData, "vfxWire">;

/** Position of the handle a new wire is being dragged from, used to highlight valid partners. */
export interface WireAnchor {
  nodeId: string;
  /** True when the drag started on an input anchor, so the partner must feed this node. */
  reversed: boolean;
  /** 当前拖动方向上允许连接的节点。 */
  targetIds: Set<string>;
}

export interface ContextMenuItem {
  key: string;
  /** Already translated label. */
  label: string;
  /** Short muted description shown at the end of the row. */
  hint?: string;
  icon?: React.ReactNode;
  /** Already formatted shortcut hint such as `Ctrl+C`. */
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  /** Renders a divider instead of a clickable row. */
  separator?: boolean;
  onClick?: () => void;
  children?: ContextMenuItem[];
}

export type ContextMenuState =
  | { kind: "selection"; x: number; y: number }
  | { kind: "pane"; x: number; y: number; flow: XYPosition; addOnly: boolean }
  | { kind: "node"; x: number; y: number; nodeId: string }
  | { kind: "wire"; x: number; y: number; flow: XYPosition; sourceId: string; reversed: boolean };
