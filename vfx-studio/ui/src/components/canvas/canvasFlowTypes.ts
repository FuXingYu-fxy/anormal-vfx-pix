import type { EdgeTypes, NodeTypes } from "@xyflow/react";
import VfxCanvasNode, { VfxShapeNode } from "@ui/components/canvas/VfxCanvasNode";
import { VfxWireEdge } from "@ui/components/canvas/VfxWireEdge";

/** React Flow node and edge renderers; defined once so React Flow can skip re-rendering unchanged types. */
export const nodeTypes: NodeTypes = {
  vfxNode: VfxCanvasNode,
  vfxShape: VfxShapeNode
};

export const edgeTypes: EdgeTypes = {
  vfxWire: VfxWireEdge
};
