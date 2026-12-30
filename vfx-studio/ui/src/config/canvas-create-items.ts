import { Activity, Aperture, Box, Brush, Layers, Navigation, Orbit, Palette, Sparkles, Spline, Wand2, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import i18n from "@ui/i18n";
import { MC_NODE_TYPES } from "@sdk/core/categories.js";

/** A kind of node that can be created from the canvas menus, with the asset it starts from. */
export interface CanvasCreateItem {
  /** Node kind passed to the store. */
  kind: string;
  /** Asset the new node starts from; `null` for parametric shapes that need none. */
  assetId: string | null;
  /** i18n key of the label shown when the asset has no name of its own. */
  labelKey: string;
  icon: LucideIcon;
}

/** Display text of a create item. */
export interface CanvasCreateItemLabel {
  label: string;
  /** Short muted description; empty when the label already says everything. */
  hint: string;
}

export const CANVAS_CREATE_ITEMS: CanvasCreateItem[] = [
  { kind: "palette", assetId: "azure", labelKey: "canvas.kind.palette", icon: Palette },
  { kind: "element", assetId: "fire", labelKey: "canvas.kind.element", icon: Zap },
  { kind: "texture", assetId: "crescent_blade", labelKey: "canvas.kind.texture", icon: Wand2 },
  { kind: "trait", assetId: "afterimage", labelKey: "canvas.kind.trait", icon: Sparkles },
  { kind: "ribbon", assetId: null, labelKey: "dock.shapeRibbon", icon: Spline },
  { kind: "projectile", assetId: null, labelKey: "dock.shapeProjectile", icon: Navigation },
  { kind: "beam", assetId: null, labelKey: "dock.shapeBeam", icon: Activity },
  { kind: "emitter", assetId: null, labelKey: "dock.shapeEmitter", icon: Orbit },
  { kind: "body", assetId: "hit_burst", labelKey: "canvas.kind.body", icon: Layers },
  { kind: "mc_shader", assetId: "mc_energy_mesh", labelKey: "canvas.kind.mc_shader", icon: Box },
  { kind: "mc_postfx", assetId: "mc_bloom", labelKey: "canvas.kind.mc_postfx", icon: Aperture }
];

/**
 * Lists the nodes that can be created in the given workspace mode.
 * @param customShapes User-drawn shapes offered as custom shape nodes
 * @param workspaceMode Current workspace mode; MC nodes only exist in 3D
 * @returns Built-in create items followed by one item per custom shape
 */
export function listCreateItems(customShapes: any[], workspaceMode: string): CanvasCreateItem[] {
  const builtin = CANVAS_CREATE_ITEMS.filter(item => workspaceMode === "3d" || !MC_NODE_TYPES.has(item.kind));
  const shapes: CanvasCreateItem[] = (customShapes || []).map(shape => ({
    kind: "custom_shape",
    assetId: shape?.id ?? null,
    labelKey: "canvas.kind.custom_shape",
    icon: Brush
  }));
  return [...builtin, ...shapes];
}

/**
 * Resolves the display text of a create item.
 * @param item Create item
 * @param registry Asset registry used to name asset-based items
 * @returns Label and an optional short description
 */
export function describeCreateItem(item: CanvasCreateItem, registry: any): CanvasCreateItemLabel {
  const asset = item.assetId ? registry?.get(item.kind, item.assetId) : null;
  const kindLabel = i18n.t(`canvas.kind.${item.kind}`);
  return asset?.name ? { label: asset.name, hint: kindLabel } : { label: i18n.t(item.labelKey), hint: "" };
}
