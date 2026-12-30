import { useCallback, useRef, useState } from "react";
import type { DragEvent } from "react";
import { useReactFlow } from "@xyflow/react";
import { useStudioStore } from "@ui/store/studio-store";
import { nodeCardSize } from "@ui/utils/canvas-graph.js";
import type { CanvasPoint } from "@ui/utils/canvas-geometry.js";

/** MIME type used by the node library to offer a node for dropping. */
export const ASSET_MIME = "application/vfx-asset";

interface DroppedAsset {
  kind: string;
  assetId: string | null;
}

export interface CanvasDragDropController {
  /** Screen position of a library item hovering the canvas, or null. */
  dropPoint: CanvasPoint | null;
  onDragEnter: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

function isAssetDrag(dataTransfer: DataTransfer | null): boolean {
  return Boolean(dataTransfer?.types.includes(ASSET_MIME));
}

function readAsset(dataTransfer: DataTransfer | null): DroppedAsset | null {
  if (!isAssetDrag(dataTransfer)) return null;
  try {
    const parsed = JSON.parse(dataTransfer!.getData(ASSET_MIME));
    return typeof parsed?.kind === "string" ? { kind: parsed.kind, assetId: parsed.assetId ?? null } : null;
  } catch {
    return null;
  }
}

/**
 * Creates canvas nodes from library items dragged in from the resource dock.
 * The new node is centered on the drop position.
 * @returns Drop preview position and the drag event handlers for the canvas host
 */
export function useCanvasDragDrop(): CanvasDragDropController {
  const { screenToFlowPosition } = useReactFlow();
  const [dropPoint, setDropPoint] = useState<CanvasPoint | null>(null);
  // Nested elements each fire their own enter/leave pair, so a counter tells when the pointer really left.
  const depthRef = useRef(0);

  const onDragEnter = useCallback((event: DragEvent<HTMLElement>) => {
    if (!isAssetDrag(event.dataTransfer)) return;
    depthRef.current += 1;
  }, []);

  const onDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    if (!isAssetDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDropPoint({ x: event.clientX, y: event.clientY });
  }, []);

  const onDragLeave = useCallback(() => {
    if (depthRef.current === 0) return;
    depthRef.current -= 1;
    if (depthRef.current === 0) setDropPoint(null);
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      const asset = readAsset(event.dataTransfer);
      depthRef.current = 0;
      setDropPoint(null);
      if (!asset) return;
      event.preventDefault();
      const flow = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const { width, height } = nodeCardSize(asset.kind);
      useStudioStore
        .getState()
        .spawnNode(asset.kind, asset.assetId, flow.x - width / 2, flow.y - height / 2);
    },
    [screenToFlowPosition]
  );

  return { dropPoint, onDragEnter, onDragOver, onDragLeave, onDrop };
}
