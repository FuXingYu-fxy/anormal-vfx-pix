import { useState, type ReactElement } from "react";
import { Handle, Position } from "@xyflow/react";

/** 节点左右两侧的连线端点。 */
type VfxStickyHandleProps = {
  /** 输入或输出方向 */
  type: "source" | "target";
  /** 连线端口标识 */
  id: string;
  /** 端点所在侧 */
  position: Position.Left | Position.Right;
};

/** 由 CSS 扩大端点的感应范围，准心固定在节点外侧。 */
export function VfxStickyHandle({ type, id, position }: VfxStickyHandleProps): ReactElement {
  const [showCrosshair, setShowCrosshair] = useState(false);

  // 仅在空手移入时显示准心，拖线松手后需移出再进入才重新显示。
  return (
    <Handle
      type={type}
      id={id}
      position={position}
      className={showCrosshair ? "vfx-handle show-crosshair" : "vfx-handle"}
      onPointerEnter={event => setShowCrosshair(event.buttons === 0)}
      onPointerDown={() => setShowCrosshair(false)}
      onPointerLeave={() => setShowCrosshair(false)}
    />
  );
}
