import type { ReactElement } from "react";
import { NodeToolbar, Position, useInternalNode, useStore, useViewport } from "@xyflow/react";
import { InspectorPanel } from "@ui/components/InspectorPanel";
import { NODE_TITLE_HEIGHT } from "@ui/utils/canvas-graph.js";

/** 单选节点的浮动配置栏。 */
type VfxNodeInspectorProps = {
  /** 当前节点标识 */
  nodeId: string;
};

/** 默认跟随节点下沿，底部空间不足时移到上方，控件保持屏幕尺寸。 */
export function VfxNodeInspector({ nodeId }: VfxNodeInspectorProps): ReactElement | null {
  const node = useInternalNode(nodeId);
  const { x, y, zoom } = useViewport();
  const width = useStore(state => state.width);
  const height = useStore(state => state.height);
  if (!node?.measured.width || !node.measured.height) return null;

  const pos = node.internals.positionAbsolute;
  const center = x + (pos.x + node.measured.width / 2) * zoom;
  const panelWidth = Math.min(372, width - 24);
  const margin = panelWidth / 2 + 12;
  const shift = Math.max(margin, Math.min(width - margin, center)) - center;
  const above = y + (pos.y - NODE_TITLE_HEIGHT) * zoom - 24;
  const below = height - y - (pos.y + node.measured.height) * zoom - 24;
  const flip = below < 230 && above > below;

  return (
    <NodeToolbar
      position={flip ? Position.Top : Position.Bottom}
      offset={12 + (flip ? NODE_TITLE_HEIGHT * zoom : 0)}
      className="vfx-node-inspector nodrag nopan nowheel"
      style={{ width: panelWidth, maxHeight: Math.min(420, flip ? above : below), left: shift }}
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => event.stopPropagation()}
    >
      <InspectorPanel />
    </NodeToolbar>
  );
}
