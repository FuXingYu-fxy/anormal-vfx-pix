import { useCallback, useMemo, useReducer, useRef, useState } from "react";
import type { Dimensions, NodeChange, NodePositionChange, OnNodeDrag } from "@xyflow/react";
import { MC_NODE_TYPES } from "@sdk/core/categories.js";
import { useStudioStore } from "@ui/store/studio-store";
import {
  IN_HANDLE,
  NODE_CARD_BODY_HEIGHT,
  NODE_CARD_WIDTH,
  OUT_HANDLE,
  canOutputWire,
  canReceiveWire,
  isWirePartner,
  nodeContentSignature
} from "@ui/utils/canvas-graph.js";
import { resolveNodeAlignment } from "@ui/utils/canvas-geometry.js";
import type { AlignmentGuides, CanvasPoint } from "@ui/utils/canvas-geometry.js";
import type { VfxFlowEdge, VfxFlowNode, VfxNodeData, WireAnchor } from "@ui/types/canvas";
import type { VfxFile, VfxNode, WorkspaceMode } from "@ui/types/studio";

interface NodeCacheEntry {
  /** Everything that must stay equal for the cached React Flow node to be reused. */
  key: string;
  /** Content signature of the graph node and the shared snapshot it was built against. */
  dataKey: string;
  data: VfxNodeData;
  node: VfxFlowNode;
}

interface EdgeCacheEntry {
  key: string;
  edge: VfxFlowEdge;
}

/** Reuses React Flow objects across store updates so untouched nodes keep their identity. */
interface GraphCache {
  content: { signature: string; version: number; thumbFile: VfxFile | null };
  registry: { value: any; version: number };
  nodes: Map<string, NodeCacheEntry>;
  edges: Map<string, EdgeCacheEntry>;
}

interface DerivedGraph {
  nodes: VfxFlowNode[];
  edges: VfxFlowEdge[];
}

/** Positions mirrored locally while a drag is in progress; committed to the store once on drop. */
interface DragOverlay {
  positions: Map<string, CanvasPoint>;
  guides: AlignmentGuides | null;
}

export interface UseFlowGraphOptions {
  /** Snap a dragged node to the edges and centers of its neighbours. */
  snapEnabled: boolean;
  /** Node a wire is being dragged from, or null; used to highlight valid partners. */
  wireAnchor: WireAnchor | null;
  /** Node that should briefly pulse to mark where a focus request landed. */
  pulseId: string | null;
}

export interface UseFlowGraphResult {
  nodes: VfxFlowNode[];
  edges: VfxFlowEdge[];
  /** React Flow node changes: selection and measurements are stored, drag positions are mirrored. */
  onNodesChange: (changes: NodeChange<VfxFlowNode>[]) => void;
  onNodeDragStart: OnNodeDrag;
  onNodeDragStop: OnNodeDrag;
  /** Alignment guide lines shown while a dragged node is snapped, or null. */
  guides: AlignmentGuides | null;
}

const KEY_SEPARATOR = "\u0001";
const DEFAULT_NODE_SIZE = { width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT };

function createGraphCache(): GraphCache {
  return {
    content: { signature: "", version: 0, thumbFile: null },
    registry: { value: undefined, version: 0 },
    nodes: new Map(),
    edges: new Map()
  };
}

/** Reads the node positions currently stored in the active file. */
function readBasePositions(): Map<string, CanvasPoint> {
  const state = useStudioStore.getState();
  const tab = state.tabs.find(t => t.path === state.activePath);
  const positions = new Map<string, CanvasPoint>();
  for (const node of tab?.file.graph.nodes || []) {
    if (state.workspaceMode === "2d" && MC_NODE_TYPES.has(node.type)) continue;
    positions.set(node.id, { x: node.x, y: node.y });
  }
  return positions;
}

/**
 * Builds React Flow nodes and edges for the active file, reusing cached objects whose inputs did not change.
 * React Flow resets a node's measured size and handle bounds whenever it receives a new node object, so
 * keeping identities stable avoids flickering wires and needless re-rendering of thumbnails.
 */
function deriveGraph(
  file: VfxFile | null,
  workspaceMode: WorkspaceMode,
  selected: Set<string>,
  registry: any,
  cache: GraphCache,
  measured: Map<string, Dimensions>,
  wireAnchor: WireAnchor | null,
  pulseId: string | null
): DerivedGraph {
  const allNodes = file?.graph.nodes || [];
  const visible = workspaceMode === "2d" ? allNodes.filter(n => !MC_NODE_TYPES.has(n.type)) : allNodes;

  // Thumbnails compile the whole graph, so they only need to refresh when non-position content changes.
  const signatures = new Map<string, string>();
  let contentSignature = JSON.stringify([file?.stage, file?.playback, file?.pipeline, file?.graph.wires]);
  for (const node of visible) {
    const signature = nodeContentSignature(node);
    signatures.set(node.id, signature);
    contentSignature += KEY_SEPARATOR + signature;
  }
  if (cache.content.signature !== contentSignature) {
    cache.content = { signature: contentSignature, version: cache.content.version + 1, thumbFile: file };
  }
  if (cache.registry.value !== registry) {
    cache.registry = { value: registry, version: cache.registry.version + 1 };
  }
  const thumbFile = cache.content.thumbFile as VfxFile;
  const sharedKey = `${cache.content.version}:${cache.registry.version}`;

  const anchorNode = wireAnchor ? allNodes.find(n => n.id === wireAnchor.nodeId) : undefined;
  const visibleById = new Map(visible.map(n => [n.id, n]));
  // Anchors that already carry a wire are drawn filled, which shows at a glance how a node is hooked up.
  const fedNodes = new Set<string>();
  const feedingNodes = new Set<string>();
  for (const wire of file?.graph.wires || []) {
    if (!visibleById.has(wire.from) || !visibleById.has(wire.to)) continue;
    feedingNodes.add(wire.from);
    fedNodes.add(wire.to);
  }

  const liveNodeIds = new Set<string>();
  const nodes = visible.map((graphNode: VfxNode) => {
    liveNodeIds.add(graphNode.id);
    const isSelected = selected.has(graphNode.id);
    const classes = ["vfx-flow-node"];
    if (fedNodes.has(graphNode.id)) classes.push("has-input");
    if (feedingNodes.has(graphNode.id)) classes.push("has-output");
    if (anchorNode) {
      if (graphNode.id === anchorNode.id) {
        classes.push("is-wire-source");
      } else if (isWirePartner(anchorNode.type, wireAnchor?.reversed ?? false, graphNode.type, workspaceMode)) {
        classes.push("is-wire-target");
      } else {
        classes.push("is-wire-blocked");
      }
    }
    if (graphNode.id === pulseId) classes.push("is-pulsed");

    const signature = signatures.get(graphNode.id);
    const size = measured.get(graphNode.id);
    const key = [
      signature,
      graphNode.x,
      graphNode.y,
      isSelected ? 1 : 0,
      classes.join(" "),
      sharedKey,
      size ? `${size.width}x${size.height}` : ""
    ].join(KEY_SEPARATOR);

    const cached = cache.nodes.get(graphNode.id);
    if (cached && cached.key === key) return cached.node;

    const dataKey = `${signature}${KEY_SEPARATOR}${sharedKey}`;
    const data = cached && cached.dataKey === dataKey ? cached.data : { node: graphNode, thumbFile, registry };
    const node: VfxFlowNode = {
      id: graphNode.id,
      type: "vfxNode",
      position: { x: graphNode.x, y: graphNode.y },
      data,
      selected: isSelected,
      className: classes.join(" "),
      ...(size ? { measured: size } : {})
    };
    cache.nodes.set(graphNode.id, { key, dataKey, data, node });
    return node;
  });
  for (const id of cache.nodes.keys()) {
    if (!liveNodeIds.has(id)) cache.nodes.delete(id);
  }

  const liveWireIds = new Set<string>();
  const edges = (file?.graph.wires || []).flatMap(wire => {
    const from = visibleById.get(wire.from);
    const to = visibleById.get(wire.to);
    if (!from || !to || !canOutputWire(from.type) || !canReceiveWire(to.type)) return [];
    liveWireIds.add(wire.id);
    const dimmed = Boolean(from.bypass || to.bypass);
    const key = `${wire.id}|${wire.from}|${wire.to}|${wire.port}|${dimmed ? 1 : 0}`;
    const cached = cache.edges.get(wire.id);
    if (cached && cached.key === key) return [cached.edge];
    const edge: VfxFlowEdge = {
      id: wire.id,
      type: "vfxWire",
      source: wire.from,
      target: wire.to,
      sourceHandle: OUT_HANDLE,
      targetHandle: IN_HANDLE,
      selectable: false,
      focusable: false,
      data: { port: wire.port, dimmed }
    };
    cache.edges.set(wire.id, { key, edge });
    return [edge];
  });
  for (const id of cache.edges.keys()) {
    if (!liveWireIds.has(id)) cache.edges.delete(id);
  }
  return { nodes, edges };
}

/**
 * Mirrors the active VFX graph onto React Flow and writes user edits back to the store.
 * Selection is stored immediately. Drag positions live in a local overlay while the pointer is down and
 * are committed once on drop, so dragging never re-compiles the rest of the workbench.
 * @param options Snap switch, wire drag anchor and focus pulse target
 * @returns React Flow nodes, edges and the handlers that keep them in sync with the store
 */
export function useFlowGraph(options: UseFlowGraphOptions): UseFlowGraphResult {
  const { snapEnabled, wireAnchor, pulseId } = options;
  const file = useStudioStore(s => s.tabs.find(t => t.path === s.activePath)?.file ?? null);
  const registry = useStudioStore(s => s.registry);
  const workspaceMode = useStudioStore(s => s.workspaceMode);
  const selectionKey = useStudioStore(s => s.selectedNodeIds.join(KEY_SEPARATOR));
  const [measuredVersion, noteMeasured] = useReducer((version: number) => version + 1, 0);

  const cacheRef = useRef<GraphCache | null>(null);
  const cache = cacheRef.current ?? createGraphCache();
  cacheRef.current = cache;
  const measuredRef = useRef(new Map<string, Dimensions>());

  const selected = useMemo(() => new Set(selectionKey ? selectionKey.split(KEY_SEPARATOR) : []), [selectionKey]);
  const derived = useMemo(
    () => deriveGraph(file, workspaceMode, selected, registry, cache, measuredRef.current, wireAnchor, pulseId),
    // `measuredVersion` is not read inside the derivation; it re-runs it after React Flow reports a new node size.
    [file, workspaceMode, selected, registry, cache, wireAnchor, pulseId, measuredVersion]
  );

  const [overlay, setOverlayState] = useState<DragOverlay | null>(null);
  const overlayRef = useRef<DragOverlay | null>(null);
  const setOverlay = useCallback((next: DragOverlay | null) => {
    overlayRef.current = next;
    setOverlayState(next);
  }, []);
  /** While an Alt-drag duplicates a node, maps the grabbed node id to the copy that follows the pointer. */
  const aliasRef = useRef<Map<string, string> | null>(null);

  const nodes = useMemo(() => {
    if (!overlay) return derived.nodes;
    return derived.nodes.map(node => {
      const position = overlay.positions.get(node.id);
      return position ? { ...node, position } : node;
    });
  }, [derived, overlay]);

  /** Writes the mirrored positions of a finished drag to the store as a single undo step. */
  const finishDrag = useCallback(() => {
    aliasRef.current = null;
    const current = overlayRef.current;
    if (!current) return;
    setOverlay(null);
    const base = readBasePositions();
    const moves: Array<{ id: string; x: number; y: number }> = [];
    for (const [id, position] of current.positions) {
      const origin = base.get(id);
      if (origin && (Math.round(position.x) !== origin.x || Math.round(position.y) !== origin.y)) {
        moves.push({ id, x: position.x, y: position.y });
      }
    }
    if (moves.length) useStudioStore.getState().moveNodesBatch(moves, true);
  }, [setOverlay]);

  const updateDrag = useCallback(
    (changes: NodePositionChange[]) => {
      const alias = aliasRef.current;
      const base = readBasePositions();
      const sizeOf = (id: string) => measuredRef.current.get(id) ?? DEFAULT_NODE_SIZE;
      const positions = new Map(overlayRef.current?.positions);
      const moving: string[] = [];
      for (const change of changes) {
        if (!change.position) continue;
        const id = alias?.get(change.id) ?? change.id;
        if (!base.has(id)) continue;
        positions.set(id, change.position);
        moving.push(id);
      }

      let guides: AlignmentGuides | null = null;
      if (snapEnabled && moving.length === 1) {
        const dragged = { id: moving[0], ...positions.get(moving[0])!, ...sizeOf(moving[0]) };
        const references = [...base]
          .filter(([id]) => !positions.has(id))
          .map(([id, position]) => ({ id, ...position, ...sizeOf(id) }));
        const aligned = resolveNodeAlignment(dragged, references);
        if (aligned) {
          positions.set(moving[0], aligned.position);
          guides = aligned.guides;
        }
      }
      setOverlay({ positions, guides });
    },
    [setOverlay, snapEnabled]
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<VfxFlowNode>[]) => {
      const state = useStudioStore.getState();
      const selection = new Set(state.selectedNodeIds);
      const positions: NodePositionChange[] = [];
      let selectionChanged = false;
      let sizeChanged = false;
      for (const change of changes) {
        if (change.type === "select") {
          selectionChanged = selectionChanged || selection.has(change.id) !== change.selected;
          if (change.selected) selection.add(change.id);
          else selection.delete(change.id);
        } else if (change.type === "position") {
          if (change.position) positions.push(change);
        } else if (change.type === "dimensions" && change.dimensions) {
          const previous = measuredRef.current.get(change.id);
          if (!previous || previous.width !== change.dimensions.width || previous.height !== change.dimensions.height) {
            measuredRef.current.set(change.id, change.dimensions);
            sizeChanged = true;
          }
        }
      }
      if (sizeChanged) noteMeasured();
      if (selectionChanged) state.setSelection([...selection]);

      if (!positions.length) return;
      if (positions.some(change => change.dragging)) {
        updateDrag(positions);
      } else if (overlayRef.current) {
        finishDrag();
      } else {
        // Positions that arrive without a drag come from keyboard nudging and are stored right away.
        const moves = positions.map(change => ({ id: change.id, x: change.position!.x, y: change.position!.y }));
        state.moveNodesBatch(moves, true);
      }
    },
    [finishDrag, updateDrag]
  );

  const onNodeDragStart: OnNodeDrag = useCallback((event, node, draggedNodes) => {
    aliasRef.current = null;
    if (!event.altKey || draggedNodes.length > 1) return;
    // Alt-drag leaves the original in place and lets a fresh copy follow the pointer instead.
    const copyId = useStudioStore.getState().duplicateNode(node.id, { focus: false });
    if (copyId) aliasRef.current = new Map([[node.id, copyId]]);
  }, []);

  const onNodeDragStop = useCallback(() => finishDrag(), [finishDrag]);

  return { nodes, edges: derived.edges, onNodesChange, onNodeDragStart, onNodeDragStop, guides: overlay?.guides ?? null };
}
