import i18n from "@ui/i18n";
import type { VfxNode } from "@ui/types/studio";

/** Color token of each node kind, used for the title dot, minimap entries and wire previews. */
const KIND_TONE: Record<string, string> = {
  palette: "var(--port-palette)",
  element: "var(--port-element)",
  trait: "var(--port-trait)",
  texture: "var(--port-texture)",
  mc_shader: "var(--port-shader)",
  mc_postfx: "var(--port-shader)"
};

/**
 * Resolves the color token that marks a node kind.
 * @param type Node type
 * @returns CSS color expression
 */
export function resolveNodeTone(type: string): string {
  return KIND_TONE[type] ?? "var(--port-part)";
}

/** Color token of each wire port. */
const PORT_TONE: Record<string, string> = {
  palette: "var(--port-palette)",
  element: "var(--port-element)",
  trait: "var(--port-trait)",
  texture: "var(--port-texture)",
  shader: "var(--port-shader)"
};

/**
 * Resolves the color token that marks a wire port.
 * @param port Wire port name
 * @returns CSS color expression
 */
export function resolvePortTone(port: string | undefined): string {
  return (port && PORT_TONE[port]) || "var(--accent-lime)";
}

/**
 * Resolves the asset a graph node refers to.
 * @param node Graph node
 * @param registry Asset registry
 * @returns Asset definition, or null for parametric nodes and missing assets
 */
export function resolveNodeAsset(node: VfxNode, registry: any): any {
  const id = node.data?.assetId ?? node.data?.paletteId ?? node.data?.elementId ?? node.data?.textureId;
  return id ? registry?.get(node.type, id) ?? null : null;
}

/**
 * Resolves the kind label of a graph node, such as "Palette" or "Ribbon".
 * @param node Graph node
 * @returns Translated kind label, falling back to the raw type
 */
export function resolveNodeKind(node: VfxNode): string {
  return i18n.t(`canvas.kind.${node.type}`, { defaultValue: node.type });
}

/**
 * Resolves the title shown above a node: its custom name, else the asset name, else the kind.
 * @param node Graph node
 * @param registry Asset registry
 * @returns Display title
 */
export function resolveNodeTitle(node: VfxNode, registry: any): string {
  if (node.type === "composite" && !node.data?.name) {
    return i18n.t("canvas.compositeFallback");
  }
  return node.data?.name || resolveNodeAsset(node, registry)?.name || resolveNodeKind(node);
}
