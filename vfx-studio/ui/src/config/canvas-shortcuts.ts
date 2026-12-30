/**
 * Canvas keymap. The help dialog and the context menu shortcut hints are both derived from it.
 * `Mod` stands for Command on macOS and Control on other platforms.
 */
export type CanvasShortcutId =
  | "create"
  | "editShape"
  | "renameNode"
  | "addFromLibrary"
  | "connectNew"
  | "wire"
  | "copy"
  | "paste"
  | "duplicate"
  | "altDuplicate"
  | "delete"
  | "marquee"
  | "addToSelection"
  | "selectAll"
  | "deselect"
  | "pan"
  | "zoom"
  | "zoomIn"
  | "zoomOut"
  | "fit"
  | "undo"
  | "redo"
  | "save"
  | "play"
  | "timeline";

export const CANVAS_SHORTCUT_KEYS: Record<CanvasShortcutId, string[][]> = {
  create: [["Tab"]],
  editShape: [],
  renameNode: [],
  addFromLibrary: [],
  connectNew: [],
  wire: [],
  copy: [["Mod", "C"]],
  paste: [["Mod", "V"]],
  duplicate: [["Mod", "D"]],
  altDuplicate: [["Alt"]],
  delete: [["Del"], ["Backspace"]],
  marquee: [["Shift"]],
  addToSelection: [["Shift"]],
  selectAll: [["Mod", "A"]],
  deselect: [["Esc"]],
  pan: [],
  zoom: [],
  zoomIn: [["Mod", "+"]],
  zoomOut: [["Mod", "-"]],
  fit: [["Mod", "0"], ["F"]],
  undo: [["Mod", "Z"]],
  redo: [["Mod", "Shift", "Z"]],
  save: [["Mod", "S"]],
  play: [["Space"]],
  timeline: [["Ctrl", "~"]]
};

export interface CanvasShortcutEntry {
  id: CanvasShortcutId;
  /** i18n key of the gesture description shown for shortcuts that have no key combination. */
  hintKey?: string;
}

export interface CanvasShortcutGroup {
  /** i18n key of the group title. */
  titleKey: string;
  entries: CanvasShortcutEntry[];
}

export const CANVAS_SHORTCUT_GROUPS: CanvasShortcutGroup[] = [
  {
    titleKey: "canvasHelp.groupCreate",
    entries: [
      { id: "create", hintKey: "canvasHelp.createHint" },
      { id: "addFromLibrary", hintKey: "canvasHelp.addFromLibraryHint" },
      { id: "editShape", hintKey: "canvasHelp.editShapeHint" },
      { id: "renameNode", hintKey: "canvasHelp.renameNodeHint" },
      { id: "connectNew", hintKey: "canvasHelp.connectNewHint" },
      { id: "wire", hintKey: "canvasHelp.wireHint" },
      { id: "copy" },
      { id: "paste" },
      { id: "duplicate" },
      { id: "altDuplicate", hintKey: "canvasHelp.altDuplicateHint" },
      { id: "delete" }
    ]
  },
  {
    titleKey: "canvasHelp.groupSelect",
    entries: [
      { id: "marquee", hintKey: "canvasHelp.marqueeHint" },
      { id: "addToSelection", hintKey: "canvasHelp.addToSelectionHint" },
      { id: "selectAll" },
      { id: "deselect" }
    ]
  },
  {
    titleKey: "canvasHelp.groupView",
    entries: [
      { id: "pan", hintKey: "canvasHelp.panHint" },
      { id: "zoom", hintKey: "canvasHelp.zoomHint" },
      { id: "zoomIn" },
      { id: "zoomOut" },
      { id: "fit" }
    ]
  },
  {
    titleKey: "canvasHelp.groupHistory",
    entries: [{ id: "undo" }, { id: "redo" }, { id: "save" }, { id: "play" }, { id: "timeline" }]
  }
];

const KEY_LABELS: Record<string, string> = {
  Ctrl: "Ctrl",
  Del: "Delete",
  Esc: "Esc",
  Backspace: "⌫"
};

/**
 * Checks whether the current platform uses the Command key for keyboard shortcuts.
 * @returns True on macOS
 */
export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/**
 * Formats a key combination for display.
 * @param keys Key tokens such as `["Mod", "Shift", "Z"]`
 * @returns Display string such as `⌘⇧Z` on macOS or `Ctrl+Shift+Z` elsewhere
 */
export function formatShortcut(keys: string[]): string {
  const mac = isMacPlatform();
  return keys
    .map(key => {
      if (key === "Mod") return mac ? "⌘" : "Ctrl";
      if (key === "Shift") return mac ? "⇧" : "Shift";
      if (key === "Alt") return mac ? "⌥" : "Alt";
      return KEY_LABELS[key] ?? key.toUpperCase();
    })
    .join(mac ? "" : "+");
}
