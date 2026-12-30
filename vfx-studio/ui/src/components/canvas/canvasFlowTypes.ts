import type { EdgeTypes, NodeTypes } from "@xyflow/react";
import VfxCanvasNode from "@ui/components/canvas/VfxCanvasNode";
import { VfxWireEdge } from "@ui/components/canvas/VfxWireEdge";

/** React Flow node and edge renderers; defined once so React Flow can skip re-rendering unchanged types. */
export const nodeTypes: NodeTypes = {
  vfxNode: VfxCanvasNode
};

export const edgeTypes: EdgeTypes = {
  vfxWire: VfxWireEdge
};
