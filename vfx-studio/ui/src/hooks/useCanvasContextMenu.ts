import { useCallback, useEffect, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useReactFlow } from "@xyflow/react";
import type { FinalConnectionState, XYPosition } from "@xyflow/react";
import { useStudioStore } from "@ui/store/studio-store";
import type { ContextMenuState, VfxFlowNode } from "@ui/types/canvas";

/** Selector of elements that belong to a canvas menu. */
const MENU_SELECTOR = ".vfx-canvas-menu";

/** Selector of elements whose double-click must not open the blank-canvas menu. */
const INTERACTIVE_SELECTOR = ".react-flow__node, .react-flow__edge, .react-flow__panel, .react-flow__minimap, button, input, textarea, select, a, .nodrag";

export interface PaneMenuOptions {
  /** Show only the node creation entries. */
  addOnly?: boolean;
  /** Canvas position where a created node is centered; defaults to the pointer position. */
  flow?: XYPosition;
}

export interface CanvasContextMenuController {
  menu: ContextMenuState | null;
  close: () => void;
  /** Opens the blank-canvas menu at a screen position. */
  openPaneMenu: (clientX: number, clientY: number, options?: PaneMenuOptions) => void;
  onPaneContextMenu: (event: ReactMouseEvent | MouseEvent) => void;
  onPaneDoubleClick: (event: ReactMouseEvent | MouseEvent) => void;
  onSelectionContextMenu: (event: ReactMouseEvent) => void;
  onNodeContextMenu: (event: ReactMouseEvent, node: VfxFlowNode) => void;
  /** Opens the menu that creates a node already wired to the node a drag started from. */
  openWireMenu: (state: FinalConnectionState, clientX: number, clientY: number) => void;
}

/**
 * Positions the canvas context menus: the blank-canvas menu, the node menu and the
 * "create a connected node" menu shown when a wire is dropped on empty canvas.
 * @returns Menu state, the handlers that open it and a close function
 */
export function useCanvasContextMenu(): CanvasContextMenuController {
  const { screenToFlowPosition } = useReactFlow();
  const [menu, setMenu] = useState<ContextMenuState | null>(null);

  const openPaneMenu = useCallback(
    (clientX: number, clientY: number, options: PaneMenuOptions = {}) => {
      const flow = options.flow ?? screenToFlowPosition({ x: clientX, y: clientY });
      setMenu({ kind: "pane", x: clientX, y: clientY, flow, addOnly: Boolean(options.addOnly) });
    },
    [screenToFlowPosition]
  );

  const close = useCallback(() => setMenu(null), []);

  const onPaneContextMenu = useCallback(
    (event: ReactMouseEvent | MouseEvent) => {
      event.preventDefault();
      openPaneMenu(event.clientX, event.clientY);
    },
    [openPaneMenu]
  );

  const onPaneDoubleClick = useCallback(
    (event: ReactMouseEvent | MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.(INTERACTIVE_SELECTOR)) return;
      openPaneMenu(event.clientX, event.clientY, { addOnly: true });
    },
    [openPaneMenu]
  );

  /** 框选区域覆盖节点时，右键操作整个选区。 */
  const onSelectionContextMenu = useCallback((event: ReactMouseEvent): void => {
    event.preventDefault();
    setMenu({ kind: "selection", x: event.clientX, y: event.clientY });
  }, []);

  const onNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: VfxFlowNode) => {
      event.preventDefault();
      const state = useStudioStore.getState();
      // Right-clicking an unselected node retargets the menu to that node alone.
      if (!state.selectedNodeIds.includes(node.id)) state.setSelection([node.id]);
      setMenu({ kind: "node", x: event.clientX, y: event.clientY, nodeId: node.id });
    },
    []
  );

  const openWireMenu = useCallback(
    (state: FinalConnectionState, clientX: number, clientY: number) => {
      const sourceId = state.fromNode?.id;
      if (!sourceId) return;
      setMenu({
        kind: "wire",
        x: clientX,
        y: clientY,
        flow: screenToFlowPosition({ x: clientX, y: clientY }),
        sourceId,
        reversed: state.fromHandle?.type === "target"
      });
    },
    [screenToFlowPosition]
  );

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest?.(MENU_SELECTOR)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [menu, close]);

  return { menu, close, openPaneMenu, onPaneContextMenu, onPaneDoubleClick, onSelectionContextMenu, onNodeContextMenu, openWireMenu };
}
