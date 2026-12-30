import React from "react";
import { useViewport } from "@xyflow/react";
import type { AlignmentGuides } from "@ui/utils/canvas-geometry.js";

interface CanvasAlignmentGuidesProps {
  /** Canvas positions of the snapped vertical and horizontal lines, or null while nothing is snapped. */
  guides: AlignmentGuides | null;
}

/**
 * Draws the guide lines a dragged node is snapped to. Guide positions are in canvas units, so the
 * current viewport transform is applied to keep them aligned with the nodes.
 * @param props Alignment guides
 * @returns Full-length guide lines, or null when no guide is active
 */
export const CanvasAlignmentGuides: React.FC<CanvasAlignmentGuidesProps> = ({ guides }) => {
  const viewport = useViewport();
  const x = guides?.vertical === undefined ? undefined : guides.vertical * viewport.zoom + viewport.x;
  const y = guides?.horizontal === undefined ? undefined : guides.horizontal * viewport.zoom + viewport.y;
  if (x === undefined && y === undefined) return null;

  return (
    <svg className="vfx-alignment-guides" aria-hidden="true">
      {x !== undefined && <line className="vfx-alignment-guide" x1={x} x2={x} y1="0" y2="100%" />}
      {y !== undefined && <line className="vfx-alignment-guide" x1="0" x2="100%" y1={y} y2={y} />}
    </svg>
  );
};
