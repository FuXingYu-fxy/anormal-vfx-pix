/**
 * Pure graph semantics shared by the React Flow canvas and automated tests:
 * wire port inference, connection validation and node content signatures.
 * Zero external dependencies.
 */

import { LAYER_NODE_TYPES } from "../../../sdk/core/categories.js";

/** Handle id of the single input anchor on the left edge of a node card. */
export const IN_HANDLE = "in";

/** Handle id of the single output anchor on the right edge of a node card. */
export const OUT_HANDLE = "out";

/** Width of a node card in canvas units. */
export const NODE_CARD_WIDTH = 196;

/** Height of a node card body; the title row floats above it and is not part of the card box. */
export const NODE_CARD_BODY_HEIGHT = 72;

/** 形态节点为动态预览留出空间，其他节点保持紧凑尺寸。 */
export function nodeCardSize(type) {
  return LAYER_NODE_TYPES.has(type)
    ? { width: 296, height: 196 }
    : { width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT };
}

/** Height of the title row floating above a node card. */
export const NODE_TITLE_HEIGHT = 20;

const RIBBON_LIKE = new Set(["ribbon", "curve", "projectile", "beam"]);
const BODY_LIKE = new Set(["body", "custom_shape", "emitter", "composite"]);

/** Node types that expose an output anchor and can feed other nodes. */
const OUTPUT_NODE_TYPES = new Set(["palette", "element", "trait", "texture", "mc_shader"]);

/** Node types that expose an input anchor and accept wires. */
const INPUT_NODE_TYPES = new Set([
  "body",
  "ribbon",
  "curve",
  "custom_shape",
  "projectile",
  "beam",
  "emitter",
  "composite",
  "trait",
  "element"
]);

/** Ports that hold a single source; wiring a new source replaces the previous wire. */
const SINGLE_SLOT_PORTS = new Set(["texture", "palette", "element", "shader"]);

/**
 * Infers the port a node of `fromType` feeds on a node of `toType`.
 * @param {string} fromType Type of the node providing data
 * @param {string} toType Type of the node receiving data
 * @param {"2d" | "3d"} workspaceMode MC shaders only connect in the 3D workspace
 * @returns {string | null} Port name, or null when the types cannot be wired
 */
export function inferAutoWirePort(fromType, toType, workspaceMode = "2d") {
  const ribbonLike = RIBBON_LIKE.has(toType);
  const bodyLike = BODY_LIKE.has(toType);

  if (fromType === "palette") {
    if (ribbonLike || bodyLike || toType === "element") return "palette";
  } else if (fromType === "element") {
    if (ribbonLike || bodyLike || toType === "trait") return "element";
  } else if (fromType === "trait") {
    if (ribbonLike || bodyLike) return "trait";
  } else if (fromType === "texture") {
    if (ribbonLike || toType === "composite") return "texture";
  } else if (fromType === "mc_shader" && workspaceMode === "3d") {
    if (ribbonLike || bodyLike) return "shader";
  }
  return null;
}

/**
 * Checks whether a node type exposes an output anchor.
 * @param {string} type Node type
 * @returns {boolean} True when the node can feed other nodes
 */
export function canOutputWire(type) {
  return OUTPUT_NODE_TYPES.has(type);
}

/**
 * Checks whether a node type exposes an input anchor.
 * @param {string} type Node type
 * @returns {boolean} True when the node accepts wires
 */
export function canReceiveWire(type) {
  return INPUT_NODE_TYPES.has(type);
}

/**
 * Checks whether a node type is a valid partner while a wire is being dragged.
 * @param {string} anchorType Type of the node the wire is dragged from
 * @param {boolean} reversed True when the drag started on an input anchor
 * @param {string} candidateType Type of the node under consideration
 * @param {"2d" | "3d"} workspaceMode Current workspace mode
 * @returns {boolean} True when a wire between the two nodes would be valid
 */
export function isWirePartner(anchorType, reversed, candidateType, workspaceMode = "2d") {
  return reversed
    ? inferAutoWirePort(candidateType, anchorType, workspaceMode) !== null
    : inferAutoWirePort(anchorType, candidateType, workspaceMode) !== null;
}

/**
 * 按拖线方向收集可高亮的节点，排除已连接的同一对节点，保留可替换的输入。
 * @param {import("./canvas-graph").WireGraph} graph 当前画布
 * @param {string} nodeId 起点节点
 * @param {boolean} reversed 是否从输入端反向拖动
 * @param {"2d" | "3d"} workspaceMode 工作区模式
 * @returns {Set<string>} 可连接的节点 ID
 */
export function getWireTargetIds(graph, nodeId, reversed, workspaceMode = "2d") {
  const anchor = graph.nodes.find(node => node.id === nodeId);
  const targets = new Set();
  for (const node of graph.nodes) {
    if (isWirePartner(anchor.type, reversed, node.type, workspaceMode)) targets.add(node.id);
  }
  for (const wire of graph.wires) {
    if (reversed ? wire.to === nodeId : wire.from === nodeId) {
      targets.delete(reversed ? wire.from : wire.to);
    }
  }
  return targets;
}

/**
 * Resolves the data direction of a handle connection regardless of which side the drag started on.
 * @param {{ source: string; sourceHandle?: string | null; target: string; targetHandle?: string | null }} connection
 *   React Flow connection; handle ids are `"out"` for output anchors and `"in"` for input anchors
 * @returns {{ fromId: string; toId: string } | null} Provider and receiver ids, or null for a same-side connection
 */
export function resolveWireEndpoints(connection) {
  const { source, sourceHandle, target, targetHandle } = connection;
  if (sourceHandle === "out" && targetHandle === "in") {
    return { fromId: source, toId: target };
  }
  if (sourceHandle === "in" && targetHandle === "out") {
    return { fromId: target, toId: source };
  }
  return null;
}

/**
 * Validates a wire against the graph and computes what it would change.
 * @param {{ nodes: Array<{ id: string; type: string }>; wires: Array<{ from: string; to: string; port: string }> }} graph
 *   Current graph
 * @param {string} fromId Node providing data
 * @param {string} toId Node receiving data
 * @param {"2d" | "3d"} workspaceMode Current workspace mode
 * @returns {{ from: string; to: string; port: string; replaces: Array<{ from: string; to: string; port: string }> } | null}
 *   Resolved wire and the single-slot wires it replaces, or null when the wire is invalid or a duplicate
 */
export function resolveWire(graph, fromId, toId, workspaceMode = "2d") {
  if (!fromId || !toId || fromId === toId) return null;
  const nodes = graph?.nodes || [];
  const wires = graph?.wires || [];
  const from = nodes.find(n => n.id === fromId);
  const to = nodes.find(n => n.id === toId);
  if (!from || !to || !canOutputWire(from.type) || !canReceiveWire(to.type)) return null;

  const port = inferAutoWirePort(from.type, to.type, workspaceMode);
  if (!port) return null;
  if (wires.some(w => w.from === fromId && w.to === toId && w.port === port)) return null;

  const replaces = SINGLE_SLOT_PORTS.has(port) ? wires.filter(w => w.to === toId && w.port === port) : [];
  return { from: fromId, to: toId, port, replaces };
}

/**
 * Serializes everything about a node except its canvas position.
 * Two equal signatures mean the node renders identically wherever it is placed.
 * @param {{ id?: string; type?: string; bypass?: boolean; data?: any } | null | undefined} node Graph node
 * @returns {string} Content signature
 */
export function nodeContentSignature(node) {
  return JSON.stringify([node?.type, Boolean(node?.bypass), node?.data ?? null]);
}
