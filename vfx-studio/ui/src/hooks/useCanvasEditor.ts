import { useCallback, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { useReactFlow } from "@xyflow/react";
import type { Connection, Edge, FinalConnectionState, OnConnectStartParams, XYPosition } from "@xyflow/react";
import { LAYER_NODE_TYPES } from "@sdk/core/categories.js";
import i18n from "@ui/i18n";
import { useStudioStore } from "@ui/store/studio-store";
import type { CanvasCreateItem } from "@ui/config/canvas-create-items";
import { isWirePartner, resolveWire, resolveWireEndpoints } from "@ui/utils/canvas-graph.js";
import { NODE_CARD_BODY_HEIGHT, NODE_CARD_WIDTH } from "@ui/utils/canvas-graph.js";
import { resolveNodeTitle } from "@ui/utils/canvas-nodes";
import { useCanvasClipboard } from "@ui/hooks/useCanvasClipboard";
import type { CanvasClipboardController } from "@ui/hooks/useCanvasClipboard";
import { useCanvasContextMenu } from "@ui/hooks/useCanvasContextMenu";
import type { CanvasContextMenuController } from "@ui/hooks/useCanvasContextMenu";
import { useCanvasDragDrop } from "@ui/hooks/useCanvasDragDrop";
import type { CanvasDragDropController } from "@ui/hooks/useCanvasDragDrop";
import { useCanvasShortcuts } from "@ui/hooks/useCanvasShortcuts";
import type { CanvasPointer } from "@ui/hooks/useCanvasShortcuts";
import { useCanvasViewport } from "@ui/hooks/useCanvasViewport";
import type { CanvasViewportController } from "@ui/hooks/useCanvasViewport";
import { useFlowGraph } from "@ui/hooks/useFlowGraph";
import type { UseFlowGraphResult } from "@ui/hooks/useFlowGraph";
import type { ViewportInset } from "@ui/utils/canvas-geometry.js";
import type { VfxFlowNode, WireAnchor } from "@ui/types/canvas";

/** A wire created together with a new node: it either feeds the node (`fromId`) or is fed by it (`toId`). */
export interface NodeConnection {
  fromId?: string;
  toId?: string;
}

/** Everything the canvas views render or forward to React Flow. */
export interface CanvasEditor {
  /** True while the mini map is shown. */
  miniMapVisible: boolean;
  onToggleMiniMap: () => void;
  /** True while wires are hidden. */
  edgesHidden: boolean;
  onToggleEdges: () => void;
  /** True while dragged nodes snap to their neighbours. */
  snapEnabled: boolean;
  onToggleSnap: () => void;
  /** True while nodes cannot be dragged. */
  locked: boolean;
  onToggleLock: () => void;
  /** True while the shortcut help dialog is shown. */
  helpOpen: boolean;
  onToggleHelp: () => void;
  graph: UseFlowGraphResult;
  viewport: CanvasViewportController;
  clipboard: CanvasClipboardController;
  dragDrop: CanvasDragDropController;
  contextMenu: CanvasContextMenuController;
  /** React Flow callback deciding whether a wire can end on a given anchor. */
  isValidConnection: (connection: Connection | Edge) => boolean;
  /** Stores a finished wire and confirms it with a toast. */
  onConnect: (connection: Connection) => void;
  /** Remembers the anchor a wire is dragged from so valid partners can be highlighted. */
  onConnectStart: (event: unknown, params: OnConnectStartParams) => void;
  /** Clears the wire highlight and offers to create a node when the wire was dropped on empty canvas. */
  onConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => void;
  /** Screen position of the "cannot connect" hint, or null when the pointer is not over an invalid node. */
  denyTip: CanvasPointer | null;
  onNodeMouseMove: (event: React.MouseEvent, node: VfxFlowNode) => void;
  onNodeMouseLeave: () => void;
  onPaneClick: () => void;
  onPaneMouseMove: (event: React.MouseEvent) => void;
  onPaneMouseLeave: () => void;
  selectedCount: number;
  canMergeSelection: boolean;
  /** Creates a node of the given kind centered on a canvas position, optionally wired to a neighbour. */
  createNode: (item: CanvasCreateItem, flow: XYPosition, connection?: NodeConnection) => void;
  /** Opens the add-node menu beside a toolbar button; created nodes land at the center of the visible canvas. */
  openAddMenuAtButton: (button: DOMRect) => void;
}

/** Canvas edges occupied by floating panels, in pixels. Fitting keeps nodes clear of them. */
const SIDE_TOOLS_WIDTH = 84;
const PANEL_MARGIN = 16;
const COMPOSER_HEIGHT = 208;
const MINIMAP_HEIGHT = 72;

function activeGraph(): { nodes: any[]; wires: any[] } | null {
  const state = useStudioStore.getState();
  const tab = state.tabs.find(t => t.path === state.activePath);
  return tab ? tab.file.graph : null;
}

/** A boolean flag with a stable toggle function. */
function useToggle(initial: boolean): [boolean, () => void] {
  const [value, setValue] = useState(initial);
  const toggle = useCallback(() => setValue(current => !current), []);
  return [value, toggle];
}

/**
 * Wires the canvas building blocks together: graph mirroring, viewport, context menus, clipboard,
 * drag and drop, keyboard shortcuts and wire connections. Must be used inside a `ReactFlowProvider`.
 * @param hostRef Canvas host element, used to scope keyboard shortcuts
 * @returns Everything the canvas views render or forward to React Flow
 */
export function useCanvasEditor(hostRef: RefObject<HTMLDivElement | null>): CanvasEditor {
  const { screenToFlowPosition } = useReactFlow();
  const registry = useStudioStore(s => s.registry);
  const composerOpen = useStudioStore(s => s.composerOpen);
  const selectedCount = useStudioStore(s => s.selectedNodeIds.length);
  const canMergeSelection = useStudioStore(s => {
    const tab = s.tabs.find(t => t.path === s.activePath);
    const selected = new Set(s.selectedNodeIds);
    return (tab?.file.graph.nodes || []).filter(n => selected.has(n.id) && LAYER_NODE_TYPES.has(n.type)).length >= 2;
  });

  const [miniMapVisible, toggleMiniMap] = useToggle(true);
  const [edgesHidden, toggleEdges] = useToggle(false);
  const [snapEnabled, toggleSnap] = useToggle(true);
  const [locked, toggleLock] = useToggle(false);
  const [helpOpen, toggleHelp] = useToggle(false);
  const [wireAnchor, setWireAnchor] = useState<WireAnchor | null>(null);
  const [denyTip, setDenyTip] = useState<CanvasPointer | null>(null);
  const panePointerRef = useRef<CanvasPointer | null>(null);

  const inset = useMemo<ViewportInset>(
    () => ({
      left: SIDE_TOOLS_WIDTH,
      top: composerOpen ? COMPOSER_HEIGHT : PANEL_MARGIN,
      right: PANEL_MARGIN,
      bottom: miniMapVisible ? MINIMAP_HEIGHT : PANEL_MARGIN
    }),
    [composerOpen, miniMapVisible]
  );
  const viewport = useCanvasViewport(inset);
  const contextMenu = useCanvasContextMenu();
  const clipboard = useCanvasClipboard();
  const dragDrop = useCanvasDragDrop();
  const graph = useFlowGraph({ snapEnabled, wireAnchor, pulseId: viewport.pulseId });

  const createNode = useCallback((item: CanvasCreateItem, flow: XYPosition, connection?: NodeConnection) => {
    useStudioStore.getState().spawnNode(
      item.kind,
      item.assetId,
      Math.round(flow.x - NODE_CARD_WIDTH / 2),
      Math.round(flow.y - NODE_CARD_BODY_HEIGHT / 2),
      connection ?? null
    );
  }, []);

  const isValidConnection = useCallback((connection: Connection | Edge) => {
    const graphState = activeGraph();
    const endpoints = resolveWireEndpoints(connection as { source: string; sourceHandle?: string | null; target: string; targetHandle?: string | null });
    if (!graphState || !endpoints) return false;
    return resolveWire(graphState, endpoints.fromId, endpoints.toId, useStudioStore.getState().workspaceMode) !== null;
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      const state = useStudioStore.getState();
      const graphState = activeGraph();
      const endpoints = resolveWireEndpoints(connection);
      if (!graphState || !endpoints || !state.connectWire(endpoints.fromId, "auto", endpoints.toId)) return;
      const find = (id: string) => graphState.nodes.find((n: any) => n.id === id);
      const from = find(endpoints.fromId);
      const to = find(endpoints.toId);
      if (from && to) {
        state.showToast(
          i18n.t("canvas.toastConnected", { from: resolveNodeTitle(from, registry), to: resolveNodeTitle(to, registry) })
        );
      }
    },
    [registry]
  );

  const onConnectStart = useCallback((_event: unknown, params: OnConnectStartParams) => {
    setWireAnchor(params.nodeId && params.handleType ? { nodeId: params.nodeId, reversed: params.handleType === "target" } : null);
  }, []);

  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      setWireAnchor(null);
      setDenyTip(null);
      if (state.isValid || !state.fromNode || state.toNode) return;
      const point = "changedTouches" in event ? event.changedTouches[0] : event;
      if (!point) return;
      // Dropping on a node that cannot take the wire is a rejected connection, not a request to create one.
      if (document.elementFromPoint(point.clientX, point.clientY)?.closest(".react-flow__node")) return;
      contextMenu.openWireMenu(state, point.clientX, point.clientY);
    },
    [contextMenu]
  );

  /** Nodes that can be wired to the anchor while a wire is being dragged, or null when no wire is dragged. */
  const wireTargets = useMemo(() => {
    if (!wireAnchor) return null;
    const nodes = activeGraph()?.nodes || [];
    const anchor = nodes.find((n: any) => n.id === wireAnchor.nodeId);
    if (!anchor) return null;
    const mode = useStudioStore.getState().workspaceMode;
    return new Set(nodes.filter((n: any) => isWirePartner(anchor.type, wireAnchor.reversed, n.type, mode)).map((n: any) => n.id));
  }, [wireAnchor]);

  const onNodeMouseMove = useCallback(
    (event: React.MouseEvent, node: VfxFlowNode) => {
      if (!wireTargets || wireTargets.has(node.id) || node.id === wireAnchor?.nodeId) return;
      setDenyTip({ clientX: event.clientX, clientY: event.clientY });
    },
    [wireTargets, wireAnchor]
  );
  const onNodeMouseLeave = useCallback(() => setDenyTip(null), []);

  const onPaneClick = useCallback(() => contextMenu.close(), [contextMenu]);
  const onPaneMouseMove = useCallback((event: React.MouseEvent) => {
    panePointerRef.current = { clientX: event.clientX, clientY: event.clientY };
  }, []);
  const onPaneMouseLeave = useCallback(() => {
    panePointerRef.current = null;
  }, []);

  const openAddMenuAtButton = useCallback(
    (button: DOMRect) => {
      contextMenu.openPaneMenu(button.right + 8, button.top, { addOnly: true, flow: viewport.visibleCenter() });
    },
    [contextMenu, viewport]
  );

  const { fitAll, zoomIn, zoomOut } = viewport;
  const shortcutActions = useMemo(
    () => ({
      copySelected: () => clipboard.copy(useStudioStore.getState().selectedNodeIds),
      paste: () => {
        const pointer = panePointerRef.current;
        return clipboard.paste(pointer ? screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY }) : null);
      },
      fitAll,
      zoomIn,
      zoomOut,
      openAddMenuAtPointer: () => {
        const pointer = panePointerRef.current;
        if (pointer) contextMenu.openPaneMenu(pointer.clientX, pointer.clientY, { addOnly: true });
      },
      toggleHelp
    }),
    [clipboard, contextMenu, fitAll, zoomIn, zoomOut, screenToFlowPosition, toggleHelp]
  );
  useCanvasShortcuts({ hostRef, panePointerRef, actions: shortcutActions });

  return {
    miniMapVisible,
    onToggleMiniMap: toggleMiniMap,
    edgesHidden,
    onToggleEdges: toggleEdges,
    snapEnabled,
    onToggleSnap: toggleSnap,
    locked,
    onToggleLock: toggleLock,
    helpOpen,
    onToggleHelp: toggleHelp,
    graph,
    viewport,
    clipboard,
    dragDrop,
    contextMenu,
    isValidConnection,
    onConnect,
    onConnectStart,
    onConnectEnd,
    denyTip,
    onNodeMouseMove,
    onNodeMouseLeave,
    onPaneClick,
    onPaneMouseMove,
    onPaneMouseLeave,
    selectedCount,
    canMergeSelection,
    createNode,
    openAddMenuAtButton
  };
}
