import React, { useCallback, useRef } from "react";
import { Handle, Position } from "@xyflow/react";

/** Side length of the zone around a handle that reacts to the pointer. */
const ZONE_SIZE = 40;

/** Diameter of the ring that follows the pointer inside the zone. */
const MAGNET_SIZE = 18;

interface VfxStickyHandleProps {
  /** `"target"` for the input anchor on the left edge, `"source"` for the output anchor on the right edge. */
  type: "source" | "target";
  id: string;
  position: Position.Left | Position.Right;
}

/**
 * Connection anchor with a generous hit zone. A ring shaped like a plus sign appears when the pointer
 * approaches and follows it inside the zone, so starting a wire does not require pinpoint accuracy.
 * @param props Handle type, id and edge
 * @returns React Flow handle with the enlarged hit zone
 */
export const VfxStickyHandle: React.FC<VfxStickyHandleProps> = ({ type, id, position }) => {
  const magnetRef = useRef<HTMLSpanElement | null>(null);

  const followPointer = useCallback((event: React.PointerEvent<HTMLSpanElement>) => {
    const magnet = magnetRef.current;
    if (!magnet) return;
    // The ring ignores pointer events, so offsets are always relative to the zone.
    const offsetX = event.nativeEvent.offsetX - ZONE_SIZE / 2;
    const offsetY = event.nativeEvent.offsetY - ZONE_SIZE / 2;
    const distance = Math.hypot(offsetX, offsetY);
    const limit = (ZONE_SIZE - MAGNET_SIZE) / 2;
    const scale = distance > limit ? limit / distance : 1;
    magnet.style.transform = `translate(${offsetX * scale}px, ${offsetY * scale}px)`;
  }, []);

  const resetMagnet = useCallback(() => {
    if (magnetRef.current) magnetRef.current.style.transform = "translate(0px, 0px)";
  }, []);

  return (
    <Handle type={type} id={id} position={position} className="vfx-handle">
      <span className="vfx-handle-zone" onPointerEnter={followPointer} onPointerMove={followPointer} onPointerLeave={resetMagnet}>
        <span ref={magnetRef} className="vfx-handle-magnet" />
      </span>
    </Handle>
  );
};
