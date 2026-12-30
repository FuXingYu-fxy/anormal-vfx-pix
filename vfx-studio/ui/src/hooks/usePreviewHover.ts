import { useEffect, useRef, useState, type PointerEvent } from "react";

/** 在同一小范围停留 300 毫秒后才播放，允许鼠标轻微抖动。 */
export function usePreviewHover(): {
  hovering: boolean;
  onPointerEnter: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerLeave: () => void;
} {
  const [hovering, setHovering] = useState(false);
  const pending = useRef<{ timer: number; x: number; y: number } | null>(null);

  /** 移出或节点卸载时取消等待。 */
  function cancel(): void {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  }

  useEffect(() => cancel, []);

  /** 移动超过 5 像素时，从新位置开始判断停留意图。 */
  function track({ clientX: x, clientY: y, buttons, pointerType }: PointerEvent): void {
    if (hovering || buttons || pointerType === "touch") return;
    const start = pending.current;
    if (start && Math.hypot(x - start.x, y - start.y) <= 5) return;
    cancel();
    const timer = window.setTimeout(() => {
      pending.current = null;
      setHovering(true);
    }, 300);
    pending.current = { timer, x, y };
  }

  return {
    hovering,
    onPointerEnter: track,
    onPointerMove: track,
    onPointerLeave(): void {
      cancel();
      setHovering(false);
    }
  };
}
