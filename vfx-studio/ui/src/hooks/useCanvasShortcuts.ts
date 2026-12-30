import { useEffect } from "react";
import type { RefObject } from "react";
import { MC_NODE_TYPES } from "@sdk/core/categories.js";
import i18n from "@ui/i18n";
import { useStudioStore } from "@ui/store/studio-store";

/** Latest pointer position over blank canvas, used to place nodes created from the keyboard. */
export interface CanvasPointer {
  clientX: number;
  clientY: number;
}

export interface CanvasShortcutActions {
  copySelected: () => number;
  /** Pastes with the group centered on the pointer when it is over the canvas. */
  paste: () => string[];
  fitAll: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Opens the add-node menu at the pointer position. */
  openAddMenuAtPointer: () => void;
  toggleHelp: () => void;
}

export interface UseCanvasShortcutsOptions {
  /** Canvas host element; shortcuts apply while the pointer is over it or focus is inside it. */
  hostRef: RefObject<HTMLElement | null>;
  /** Latest pointer position over blank canvas; the Tab key opens the add menu there. */
  panePointerRef: RefObject<CanvasPointer | null>;
  /** Actions the shortcuts trigger. */
  actions: CanvasShortcutActions;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Lists the nodes of the active file that the current workspace mode shows. */
function visibleNodeIds(): string[] {
  const state = useStudioStore.getState();
  const tab = state.tabs.find(t => t.path === state.activePath);
  return (tab?.file.graph.nodes || [])
    .filter(n => state.workspaceMode === "3d" || !MC_NODE_TYPES.has(n.type))
    .map(n => n.id);
}

/**
 * Registers the canvas keyboard shortcuts: copy, paste, duplicate, select all, zoom and the
 * Tab key that opens the add-node menu at the pointer.
 * Shortcuts only fire while the pointer is over the canvas or focus is inside it, and never while typing.
 */
export function useCanvasShortcuts(options: UseCanvasShortcutsOptions): void {
  const { hostRef, panePointerRef, actions } = options;
  const { copySelected, paste, fitAll, zoomIn, zoomOut, openAddMenuAtPointer, toggleHelp } = actions;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useStudioStore.getState();
      const host = hostRef.current;
      const focusInside = Boolean(host?.contains(event.target as Node | null));
      const pointerOver = document.activeElement === document.body && Boolean(host?.matches(":hover"));
      if (event.defaultPrevented || (!focusInside && !pointerOver) || state.activeSection !== "workbench") return;
      if (isEditableTarget(event.target)) return;

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      let handled = true;

      if (mod && key === "c") {
        const count = copySelected();
        if (count) state.showToast(i18n.t("canvas.toastCopied", { count }));
      } else if (mod && key === "v") {
        const pasted = paste();
        if (pasted.length) state.showToast(i18n.t("canvas.toastPasted", { count: pasted.length }));
      } else if (mod && key === "d") {
        for (const id of state.selectedNodeIds) state.duplicateNode(id, { focus: false });
      } else if (mod && key === "a") {
        state.setSelection(visibleNodeIds());
      } else if (mod && (key === "=" || key === "+")) {
        zoomIn();
      } else if (mod && key === "-") {
        zoomOut();
      } else if (mod && key === "0") {
        fitAll();
      } else if (!mod && key === "tab") {
        if (!panePointerRef.current) handled = false;
        else openAddMenuAtPointer();
      } else if (!mod && key === "?") {
        toggleHelp();
      } else if (!mod && key === "escape") {
        if (state.selectedNodeIds.length) state.setSelection([]);
        else handled = false;
      } else {
        handled = false;
      }

      if (handled) event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hostRef, panePointerRef, copySelected, paste, fitAll, zoomIn, zoomOut, openAddMenuAtPointer, toggleHelp]);
}
