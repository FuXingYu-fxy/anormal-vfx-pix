import type { VfxNode, VfxWire, WorkspaceMode } from "@ui/types/studio";

export type WirePort = "palette" | "element" | "trait" | "texture" | "shader";

export const IN_HANDLE: "in";
export const OUT_HANDLE: "out";
export const NODE_CARD_WIDTH: number;
export const NODE_CARD_BODY_HEIGHT: number;
/** 获取画布卡片尺寸，不含标题。 */
export function nodeCardSize(type: string): { width: number; height: number };
export const NODE_TITLE_HEIGHT: number;

export interface WireConnection {
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
}

export interface WireGraph {
  nodes: Array<Pick<VfxNode, "id" | "type">>;
  wires: Pick<VfxWire, "from" | "to" | "port">[];
}

export interface ResolvedWire {
  from: string;
  to: string;
  port: WirePort;
  replaces: Pick<VfxWire, "from" | "to" | "port">[];
}

export function inferAutoWirePort(fromType: string, toType: string, workspaceMode?: WorkspaceMode): WirePort | null;
export function canOutputWire(type: string): boolean;
export function canReceiveWire(type: string): boolean;
export function isWirePartner(anchorType: string, reversed: boolean, candidateType: string, workspaceMode?: WorkspaceMode): boolean;
/** 当前拖线方向上可高亮的节点。 */
export function getWireTargetIds(graph: WireGraph, nodeId: string, reversed: boolean, workspaceMode?: WorkspaceMode): Set<string>;
export function resolveWireEndpoints(connection: WireConnection): { fromId: string; toId: string } | null;
export function resolveWire(graph: WireGraph, fromId: string, toId: string, workspaceMode?: WorkspaceMode): ResolvedWire | null;
export function nodeContentSignature(node: Partial<VfxNode> | null | undefined): string;
