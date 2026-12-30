import { useCallback, useEffect, useRef, useState } from "react";
import { useReactFlow, useStoreApi } from "@xyflow/react";
import { clamp } from "@sdk/core/math.js";
import { MC_NODE_TYPES } from "@sdk/core/categories.js";
import { useStudioStore } from "@ui/store/studio-store";
import { nodeCardSize, NODE_TITLE_HEIGHT } from "@ui/utils/canvas-graph.js";
import {
  CANVAS_MAX_ZOOM,
  CANVAS_MIN_ZOOM,
  centerViewportOnRect,
  fitViewportToRect,
  insetCenter,
  unionRects
} from "@ui/utils/canvas-geometry.js";
import type { CanvasPoint, CanvasRect, CanvasViewport, ViewportInset } from "@ui/utils/canvas-geometry.js";
import type { VfxNode } from "@ui/types/studio";

const FOCUS_DURATION_MS = 260;
const FOCUS_MIN_ZOOM = 0.82;
const FOCUS_MAX_ZOOM = 1.02;
const ZOOM_STEP = 1.25;
/** How long a focused node keeps its pulse highlight. */
const PULSE_MS = 1200;

/**
 * Rectangle a node occupies on the canvas, including the title row floating above its card.
 * @param node Graph node
 * @returns Rectangle in canvas units
 */
export function nodeCanvasRect(node: Pick<VfxNode, "x" | "y" | "type">): CanvasRect {
  const { width, height } = nodeCardSize(node.type);
  return { x: node.x, y: node.y - NODE_TITLE_HEIGHT, width, height: NODE_TITLE_HEIGHT + height };
}

/** Lists the nodes of the active file that the current workspace mode shows. */
function visibleNodes(): VfxNode[] {
  const state = useStudioStore.getState();
  const tab = state.tabs.find(t => t.path === state.activePath);
  return (tab?.file.graph.nodes || []).filter(n => state.workspaceMode === "3d" || !MC_NODE_TYPES.has(n.type));
}

export interface CanvasViewportController {
  /** Fits every visible node of the active file into the area that floating panels leave free. */
  fitAll: () => void;
  /** Fits the selected nodes, or every node when nothing is selected. */
  fitSelection: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomTo: (zoom: number) => void;
  /** Canvas position at the center of the area that floating panels leave free. */
  visibleCenter: () => CanvasPoint;
  /** Node that is pulsing after a focus request, or null. */
  pulseId: string | null;
}

/**
 * Moves the canvas viewport: fitting nodes, zooming and answering focus requests from the rest of
 * the workbench (`vfx-fit-canvas`, `vfx-focus-node` and `vfx-auto-focus` window events).
 * @param inset Canvas edges that floating panels occupy, so fitted nodes never end up behind them
 * @returns Viewport actions and the id of the node that is currently pulsing
 */
export function useCanvasViewport(inset: ViewportInset): CanvasViewportController {
  const { setViewport, getZoom, zoomTo, screenToFlowPosition } = useReactFlow();
  const storeApi = useStoreApi();
  const [pulseId, setPulseId] = useState<string | null>(null);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fitRect = useCallback(
    (rect: CanvasRect | null, maxZoom: number, duration: number) => {
      const { width, height } = storeApi.getState();
      if (!rect || !width || !height) return;
      void setViewport(fitViewportToRect(rect, width, height, { padding: 0.1, maxZoom, inset }), { duration });
    },
    [setViewport, storeApi, inset]
  );

  const fitAll = useCallback(() => {
    fitRect(unionRects(visibleNodes().map(nodeCanvasRect)), 1, FOCUS_DURATION_MS);
  }, [fitRect]);

  const fitSelection = useCallback(() => {
    const selected = new Set(useStudioStore.getState().selectedNodeIds);
    const nodes = visibleNodes();
    const chosen = nodes.filter(n => selected.has(n.id));
    fitRect(unionRects((chosen.length ? chosen : nodes).map(nodeCanvasRect)), 1, FOCUS_DURATION_MS);
  }, [fitRect]);

  const visibleCenter = useCallback((): CanvasPoint => {
    const { width, height, domNode } = storeApi.getState();
    const bounds = domNode?.getBoundingClientRect();
    if (!width || !height || !bounds) return { x: 0, y: 0 };
    const center = insetCenter(inset, width, height);
    return screenToFlowPosition({ x: bounds.left + center.x, y: bounds.top + center.y });
  }, [inset, screenToFlowPosition, storeApi]);

  const pulse = useCallback((id: string) => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    // Clearing first restarts the highlight when the same node is focused twice in a row.
    setPulseId(null);
    pulseTimer.current = setTimeout(() => {
      setPulseId(id);
      pulseTimer.current = setTimeout(() => setPulseId(null), PULSE_MS);
    }, 30);
  }, []);

  useEffect(() => {
    const onFitCanvas = (event: Event) => {
      const bounds = (event as CustomEvent).detail?.bounds;
      const rect = bounds
        ? { x: bounds.minX, y: bounds.minY, width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY }
        : unionRects(visibleNodes().map(nodeCanvasRect));
      fitRect(rect, 1, FOCUS_DURATION_MS);
    };
    const onFocusNode = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (!detail?.id) return;
      const rect = nodeCanvasRect(visibleNodes().find(node => node.id === detail.id) ?? detail);
      if (detail.center === false) {
        fitRect(rect, getZoom(), FOCUS_DURATION_MS);
      } else {
        const { width, height } = storeApi.getState();
        const zoom = clamp(getZoom(), FOCUS_MIN_ZOOM, FOCUS_MAX_ZOOM);
        if (width && height) {
          const viewport: CanvasViewport = centerViewportOnRect(rect, width, height, zoom, inset);
          void setViewport(viewport, { duration: FOCUS_DURATION_MS });
        }
      }
      pulse(detail.id);
    };
    const onAutoFocus = () => fitSelection();

    window.addEventListener("vfx-fit-canvas", onFitCanvas);
    window.addEventListener("vfx-focus-node", onFocusNode);
    window.addEventListener("vfx-auto-focus", onAutoFocus);
    return () => {
      window.removeEventListener("vfx-fit-canvas", onFitCanvas);
      window.removeEventListener("vfx-focus-node", onFocusNode);
      window.removeEventListener("vfx-auto-focus", onAutoFocus);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    };
  }, [fitRect, fitSelection, getZoom, inset, pulse, setViewport, storeApi]);

  const zoomBy = useCallback(
    (factor: number) => {
      void zoomTo(clamp(getZoom() * factor, CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM), { duration: 160 });
    },
    [getZoom, zoomTo]
  );
  const zoomToLevel = useCallback(
    (zoom: number) => {
      void zoomTo(clamp(zoom, CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM), { duration: 160 });
    },
    [zoomTo]
  );

  return {
    fitAll,
    fitSelection,
    zoomIn: useCallback(() => zoomBy(ZOOM_STEP), [zoomBy]),
    zoomOut: useCallback(() => zoomBy(1 / ZOOM_STEP), [zoomBy]),
    zoomTo: zoomToLevel,
    visibleCenter,
    pulseId
  };
}
