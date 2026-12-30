import React, { memo } from "react";
import { Position } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import { usePreviewHover } from "@ui/hooks/usePreviewHover";
import { nodeCardSize, canOutputWire, canReceiveWire, IN_HANDLE, OUT_HANDLE } from "@ui/utils/canvas-graph.js";
import { resolveNodeTitle } from "@ui/utils/canvas-nodes";
import { VfxNodeInspector } from "./VfxNodeInspector";
import { VfxNodeThumb } from "@ui/components/canvas/VfxNodeThumb";
import { VfxNodeTitle } from "@ui/components/canvas/VfxNodeTitle";
import { VfxStickyHandle } from "@ui/components/canvas/VfxStickyHandle";
import type { VfxFlowNode } from "@ui/types/canvas";

/** 普通节点与形态节点共用标题、端点和选中样式。 */
type VfxCanvasNodeProps = NodeProps<VfxFlowNode> & {
  preview?: ReturnType<typeof usePreviewHover>;
}

/** 形态节点的播放状态独立于工程时间轴。 */
export function VfxShapeNode(props: NodeProps<VfxFlowNode>): React.ReactElement {
  const preview = usePreviewHover();
  return <VfxCanvasNode {...props} preview={preview} />;
}

/** 渲染画布节点和可连接的端点。 */
export function VfxCanvasNode({ data, selected, preview }: VfxCanvasNodeProps): React.ReactElement {
  const { hovering, ...events } = preview ?? {};
  const node = data.node;
  const registry = data.registry;
  const childCount = Array.isArray(node.data?.children) ? node.data.children.length : 0;

  return (
    <div {...events} style={nodeCardSize(node.type)} className={`vfx-node ${selected ? "is-selected" : ""} ${node.bypass ? "is-bypassed" : ""}`}>
      <VfxNodeTitle node={node} title={resolveNodeTitle(node, registry)} />
      <div className={preview ? "vfx-node-card vfx-shape-card" : "vfx-node-card"}>
        <VfxNodeThumb node={node} playing={!!preview && (selected || hovering)} thumbFile={data.thumbFile} registry={registry} />
        {node.type === "composite" && childCount > 0 && <span className="vfx-node-badge">{childCount}</span>}
      </div>
      {canReceiveWire(node.type) && <VfxStickyHandle type="target" id={IN_HANDLE} position={Position.Left} />}
      {canOutputWire(node.type) && <VfxStickyHandle type="source" id={OUT_HANDLE} position={Position.Right} />}
      {selected && <VfxNodeInspector nodeId={node.id} />}
    </div>
  );
}

/** Skips re-rendering a node while only its position changes during a drag. */
function areNodePropsEqual(previous: NodeProps<VfxFlowNode>, next: NodeProps<VfxFlowNode>): boolean {
  return previous.id === next.id && previous.data === next.data && previous.selected === next.selected;
}

export default memo(VfxCanvasNode, areNodePropsEqual);
