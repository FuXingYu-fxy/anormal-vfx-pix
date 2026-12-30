import React, { useCallback } from "react";
import { BaseEdge, getBezierPath } from "@xyflow/react";
import type { EdgeProps } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { resolvePortTone } from "@ui/utils/canvas-nodes";
import { underpassWirePath } from "@ui/utils/canvas-geometry.js";
import { disconnectWire } from "@ui/components/canvas/wireActions";
import type { VfxFlowEdge } from "@ui/types/canvas";

/** Shape of a wire as an SVG path plus the point where its disconnect control sits. */
interface WireRoute {
  path: string;
  labelX: number;
  labelY: number;
}

/** Adapts React Flow's bezier path tuple to the wire route shape. */
function toRoute(bezier: [path: string, labelX: number, labelY: number, ...rest: number[]]): WireRoute {
  return { path: bezier[0], labelX: bezier[1], labelY: bezier[2] };
}

/**
 * A wire between two nodes, tinted by the port it feeds. Clicking the wire or the cross at its
 * midpoint disconnects it; the cross only appears while the wire is hovered.
 * @param props React Flow edge props
 * @returns Wire path with its disconnect control
 */
export const VfxWireEdge: React.FC<EdgeProps<VfxFlowEdge>> = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }) => {
  const { t } = useTranslation();
  // A wire whose target sits left of its source would cut through the source card with a plain bow.
  const route =
    targetX < sourceX - 1
      ? underpassWirePath({ x: sourceX, y: sourceY }, { x: targetX, y: targetY })
      : toRoute(getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, curvature: 0.4 }));
  const { path, labelX, labelY } = route;

  const onRemoveClick = useCallback(
    (event: React.MouseEvent) => {
      // The edge wrapper deletes the wire on click as well; keep it from handling this click twice.
      event.stopPropagation();
      disconnectWire(id);
    },
    [id]
  );

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={16}
        className={`vfx-wire ${data?.dimmed ? "is-dimmed" : ""}`}
        style={{ stroke: resolvePortTone(data?.port) }}
      />
      <g className="vfx-wire-remove" transform={`translate(${labelX}, ${labelY})`} role="button" aria-label={t("canvas.disconnect")} onClick={onRemoveClick}>
        <title>{t("canvas.wireRemoveHint")}</title>
        <circle className="vfx-wire-remove-bg" r={9} />
        <path className="vfx-wire-remove-x" d="M-3.2 -3.2 L3.2 3.2 M3.2 -3.2 L-3.2 3.2" />
      </g>
    </>
  );
};
