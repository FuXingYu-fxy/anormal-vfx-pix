import { useCallback, useReducer } from "react";
import { useStudioStore } from "@ui/store/studio-store";
import { captureGraphFragment } from "@ui/utils/canvas-clipboard.js";
import type { GraphFragment } from "@ui/utils/canvas-clipboard.js";
import { NODE_CARD_BODY_HEIGHT, NODE_CARD_WIDTH } from "@ui/utils/canvas-graph.js";
import { unionRects } from "@ui/utils/canvas-geometry.js";
import type { CanvasPoint, CanvasRect } from "@ui/utils/canvas-geometry.js";

interface CanvasClipboard {
  fragment: GraphFragment;
  /** Bounding rectangle of the copied nodes relative to their own positions. */
  span: CanvasRect;
}

/** The copied nodes survive canvas remounts within a session, like a system clipboard. */
let clipboard: CanvasClipboard | null = null;

export interface CanvasClipboardController {
  /** True once something has been copied during this session. */
  hasContent: boolean;
  /** Copies nodes together with the wires between them and returns how many were copied. */
  copy: (ids: string[]) => number;
  /**
   * Pastes the clipboard as one undo step.
   * @param center Canvas position to center the pasted group on; omitted to offset copies from the originals
   * @returns Ids of the created nodes
   */
  paste: (center?: CanvasPoint | null) => string[];
}

/**
 * Copies and pastes groups of canvas nodes as a single undo step each.
 * @returns Clipboard state and actions
 */
export function useCanvasClipboard(): CanvasClipboardController {
  const [, reportChange] = useReducer((version: number) => version + 1, 0);

  const copy = useCallback((ids: string[]) => {
    const state = useStudioStore.getState();
    const tab = state.tabs.find(t => t.path === state.activePath);
    if (!tab) return 0;
    const fragment = captureGraphFragment(tab.file.graph.nodes, tab.file.graph.wires, ids);
    if (!fragment.nodes.length) return 0;
    const span =
      unionRects(fragment.nodes.map(node => ({ x: node.x, y: node.y, width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT }))) ??
      ({ x: 0, y: 0, width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT } as CanvasRect);
    clipboard = { fragment, span };
    reportChange();
    return fragment.nodes.length;
  }, []);

  const paste = useCallback((center?: CanvasPoint | null) => {
    if (!clipboard) return [];
    // The group is positioned by its top-left corner; shift it so the copied area lands centered on `center`.
    const anchor = center ? { x: center.x - clipboard.span.width / 2, y: center.y - clipboard.span.height / 2 } : null;
    return useStudioStore.getState().pasteGraphFragment(clipboard.fragment, { anchor });
  }, []);

  return { hasContent: clipboard !== null, copy, paste };
}
