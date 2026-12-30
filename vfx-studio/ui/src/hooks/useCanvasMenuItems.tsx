import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { XYPosition } from "@xyflow/react";
import { Combine, Eye, EyeOff, LayoutGrid, Pencil, Plus, Sparkles, Ungroup } from "lucide-react";
import { LAYER_NODE_TYPES } from "@sdk/core/categories.js";
import i18n from "@ui/i18n";
import { useStudioStore } from "@ui/store/studio-store";
import { describeCreateItem, listCreateItems } from "@ui/config/canvas-create-items";
import type { CanvasCreateItem } from "@ui/config/canvas-create-items";
import { CANVAS_SHORTCUT_KEYS, formatShortcut } from "@ui/config/canvas-shortcuts";
import type { CanvasShortcutId } from "@ui/config/canvas-shortcuts";
import { isWirePartner } from "@ui/utils/canvas-graph.js";
import { resolveNodeTitle } from "@ui/utils/canvas-nodes";
import { requestNodeRename } from "@ui/components/canvas/VfxNodeTitle";
import type { NodeConnection } from "@ui/hooks/useCanvasEditor";
import type { ContextMenuItem, ContextMenuState } from "@ui/types/canvas";

export interface CanvasMenuContent {
  title?: string;
  items: ContextMenuItem[];
}

export interface UseCanvasMenuItemsOptions {
  /** Creates a node of the item's kind, centered on the given canvas position and optionally wired to a neighbour. */
  createNode: (item: CanvasCreateItem, flow: XYPosition, connection?: NodeConnection) => void;
  /** Copies the given nodes with the wires between them; returns how many were copied. */
  copy: (ids: string[]) => number;
  /** Pastes the copied nodes next to their originals; returns the created ids. */
  paste: () => string[];
  /** True when the clipboard holds nodes. */
  hasClipboard: boolean;
}

/** Label of the first key combination of a shortcut, such as `Ctrl+C`. */
function shortcutLabel(id: CanvasShortcutId): string | undefined {
  const keys = CANVAS_SHORTCUT_KEYS[id][0];
  return keys ? formatShortcut(keys) : undefined;
}

/**
 * Turns the open canvas menu into a title and actionable rows.
 * @param menu Open menu, or null
 * @param options Node creation, copy and paste entry points
 * @returns Menu content, or null when no menu is open
 */
export function useCanvasMenuItems(menu: ContextMenuState | null, options: UseCanvasMenuItemsOptions): CanvasMenuContent | null {
  const { t } = useTranslation();
  const { createNode, copy, paste, hasClipboard } = options;
  const workspaceMode = useStudioStore(s => s.workspaceMode);
  const registry = useStudioStore(s => s.registry);
  const customShapes = useStudioStore(s => s.customShapes);
  const selectedNodeIds = useStudioStore(s => s.selectedNodeIds);
  const undoDepth = useStudioStore(s => s.tabs.find(item => item.path === s.activePath)?.undoStack.length ?? 0);
  const redoDepth = useStudioStore(s => s.tabs.find(item => item.path === s.activePath)?.redoStack.length ?? 0);

  return useMemo(() => {
    if (!menu) return null;
    const state = useStudioStore.getState();
    const tab = state.tabs.find(item => item.path === state.activePath);
    const nodes = tab?.file.graph.nodes || [];

    const createRows = (flow: XYPosition, connection?: NodeConnection, accepts?: (item: CanvasCreateItem) => boolean): ContextMenuItem[] =>
      listCreateItems(customShapes, workspaceMode)
        .filter(item => !accepts || accepts(item))
        .map(item => {
          const Icon = item.icon;
          const text = describeCreateItem(item, registry);
          return {
            key: `create:${item.kind}:${item.assetId ?? "default"}`,
            label: text.label,
            hint: text.hint,
            icon: <Icon size={14} />,
            onClick: () => createNode(item, flow, connection)
          };
        });

    if (menu.kind === "pane") {
      if (menu.addOnly) return { title: t("canvas.menuAddTitle"), items: createRows(menu.flow) };
      return {
        items: [
          { key: "add", label: t("canvas.menuAdd"), icon: <Plus size={14} />, children: createRows(menu.flow) },
          {
            key: "ai",
            label: t("canvas.menuAi"),
            icon: <Sparkles size={14} />,
            onClick: () => state.setComposerOpen(true)
          },
          {
            key: "paste",
            label: t("canvas.menuPaste"),
            shortcut: shortcutLabel("paste"),
            disabled: !hasClipboard,
            onClick: paste
          },
          {
            key: "auto-layout",
            label: t("canvas.menuAutoLayout"),
            icon: <LayoutGrid size={14} />,
            disabled: !nodes.length,
            onClick: () => state.autoLayoutNodes()
          },
          { key: "separator-history", label: "", separator: true },
          {
            key: "undo",
            label: t("common.undo"),
            shortcut: shortcutLabel("undo"),
            disabled: !undoDepth,
            onClick: () => state.undo()
          },
          {
            key: "redo",
            label: t("common.redo"),
            shortcut: shortcutLabel("redo"),
            disabled: !redoDepth,
            onClick: () => state.redo()
          }
        ]
      };
    }

    if (menu.kind === "wire") {
      const source = nodes.find(n => n.id === menu.sourceId);
      if (!source) return { items: [] };
      return {
        title: t("canvas.menuWireTitle", { name: resolveNodeTitle(source, registry) }),
        items: createRows(
          menu.flow,
          menu.reversed ? { toId: source.id } : { fromId: source.id },
          item => isWirePartner(source.type, menu.reversed, item.kind, workspaceMode)
        )
      };
    }

    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id));
    const deleteItem: ContextMenuItem = {
      key: "delete",
      label: t("common.delete"),
      hint: selectedNodes.length > 1 ? t("canvas.deleteCount", { count: selectedNodes.length }) : undefined,
      shortcut: shortcutLabel("delete"),
      danger: true,
      onClick: () => state.removeSelectedNodes()
    };
    if (menu.kind === "selection") return { items: [deleteItem] };

    const target = nodes.find(n => n.id === menu.nodeId);
    if (!target) return { items: [] };
    const selectedIds = selectedNodes.map(n => n.id);
    const mergeableCount = selectedNodes.filter(n => LAYER_NODE_TYPES.has(n.type)).length;
    const selectionHint = selectedNodes.length > 1 ? t("canvas.selectionCount", { count: selectedNodes.length }) : undefined;

    const copySelection = () => {
      const count = copy(selectedIds);
      if (count) state.showToast(i18n.t("canvas.toastCopied", { count }));
    };

    return {
      items: [
        {
          key: "copy",
          label: t("canvas.menuCopy"),
          hint: selectionHint,
          shortcut: shortcutLabel("copy"),
          disabled: !selectedIds.length,
          onClick: copySelection
        },
        {
          key: "duplicate",
          label: t("canvas.menuDuplicate"),
          hint: selectionHint,
          shortcut: shortcutLabel("duplicate"),
          onClick: () => selectedIds.forEach(id => state.duplicateNode(id, { focus: false }))
        },
        { key: "separator-edit", label: "", separator: true },
        {
          key: "rename",
          label: t("canvas.menuRename"),
          icon: <Pencil size={13} />,
          onClick: () => requestNodeRename(target.id)
        },
        {
          key: "toggle-bypass",
          label: target.bypass ? t("canvas.showNode") : t("canvas.hideNode"),
          icon: target.bypass ? <Eye size={13} /> : <EyeOff size={13} />,
          onClick: () => state.toggleBypass(target.id)
        },
        ...(mergeableCount >= 2
          ? [
              {
                key: "merge",
                label: t("canvas.mergeCompositeCount", { count: mergeableCount }),
                icon: <Combine size={13} />,
                onClick: () => state.mergeSelectedIntoComposite()
              }
            ]
          : []),
        ...(target.type === "composite"
          ? [
              {
                key: "split",
                label: t("canvas.splitNodes"),
                icon: <Ungroup size={13} />,
                onClick: () => state.splitCompositeNode(target.id)
              }
            ]
          : []),
        ...(LAYER_NODE_TYPES.has(target.type)
          ? [
              {
                key: "save-card",
                label: t("canvas.saveAsCard"),
                onClick: () =>
                  window.dispatchEvent(
                    new CustomEvent("vfx-open-card-modal", {
                      detail: {
                        mode: "save",
                        presetName: target.data?.name || t("canvas.customCardPreset"),
                        targetNode: target,
                        scope: target.type === "body" ? "part" : "composite"
                      }
                    })
                  )
              }
            ]
          : []),
        { key: "separator-delete", label: "", separator: true },
        deleteItem
      ]
    };
  }, [menu, createNode, copy, paste, hasClipboard, customShapes, workspaceMode, registry, selectedNodeIds, undoDepth, redoDepth, t]);
}
