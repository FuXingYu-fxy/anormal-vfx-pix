import { useEffect, useRef, type PointerEvent } from "react";
import { create } from "zustand";

/** 只让停留中的形态发声，移开后恢复选中节点试听。 */
const useHoveredShape = create<string | null>(() => null);

/** 在同一小范围停留 300 毫秒后才播放，允许鼠标轻微抖动。 */
export function usePreviewHover(id: string): {
  hovering: boolean;
  otherHovered: boolean;
  events: {
    onPointerEnter: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
    onPointerLeave: () => void;
  };
} {
  const activeId = useHoveredShape();
  const hovering = activeId === id;
  const pending = useRef<{ timer: number; x: number; y: number } | null>(null);

  /** 移出或节点卸载时取消等待。 */
  function cancel(): void {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  }

  /** 结束本节点试听，不打断已移入的其他节点。 */
  function leave(): void {
    cancel();
    if (useHoveredShape.getState() === id) useHoveredShape.setState(null);
  }

  useEffect(() => leave, [id]);

  /** 移动超过 5 像素时，从新位置开始判断停留意图。 */
  function track({ clientX: x, clientY: y, buttons, pointerType }: PointerEvent): void {
    if (hovering || buttons || pointerType === "touch") return;
    const start = pending.current;
    if (start && Math.hypot(x - start.x, y - start.y) <= 5) return;
    cancel();
    const timer = window.setTimeout(() => {
      pending.current = null;
      useHoveredShape.setState(id);
    }, 300);
    pending.current = { timer, x, y };
  }

  return {
    hovering,
    otherHovered: activeId !== null && !hovering,
    events: { onPointerEnter: track, onPointerMove: track, onPointerLeave: leave }
  };
}
