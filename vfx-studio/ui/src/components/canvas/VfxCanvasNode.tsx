import React, { memo } from "react";
import { Position } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import { canOutputWire, canReceiveWire, IN_HANDLE, OUT_HANDLE } from "@ui/utils/canvas-graph.js";
import { resolveNodeTitle } from "@ui/utils/canvas-nodes";
import { VfxNodeThumb } from "@ui/components/canvas/VfxNodeThumb";
import { VfxNodeTitle } from "@ui/components/canvas/VfxNodeTitle";
import { VfxStickyHandle } from "@ui/components/canvas/VfxStickyHandle";
import type { VfxFlowNode } from "@ui/types/canvas";

/**
 * A node on the canvas: a compact preview card with a one-line title floating above it and a single
 * input anchor on the left and output anchor on the right edge.
 * @param props React Flow node props
 * @returns Node card
 */
export const VfxCanvasNode: React.FC<NodeProps<VfxFlowNode>> = ({ data, selected }) => {
  const node = data.node;
  const registry = data.registry;
  const childCount = Array.isArray(node.data?.children) ? node.data.children.length : 0;

  return (
    <div className={`vfx-node ${selected ? "is-selected" : ""} ${node.bypass ? "is-bypassed" : ""}`}>
      <VfxNodeTitle node={node} title={resolveNodeTitle(node, registry)} />
      <div className="vfx-node-card">
        <VfxNodeThumb node={node} thumbFile={data.thumbFile} registry={registry} />
        {node.type === "composite" && childCount > 0 && <span className="vfx-node-badge">{childCount}</span>}
      </div>
      {canReceiveWire(node.type) && <VfxStickyHandle type="target" id={IN_HANDLE} position={Position.Left} />}
      {canOutputWire(node.type) && <VfxStickyHandle type="source" id={OUT_HANDLE} position={Position.Right} />}
    </div>
  );
};

/** Skips re-rendering a node while only its position changes during a drag. */
function areNodePropsEqual(previous: NodeProps<VfxFlowNode>, next: NodeProps<VfxFlowNode>): boolean {
  return previous.id === next.id && previous.data === next.data && previous.selected === next.selected;
}

export default memo(VfxCanvasNode, areNodePropsEqual);
