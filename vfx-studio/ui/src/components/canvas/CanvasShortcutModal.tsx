import React, { useEffect } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CANVAS_SHORTCUT_GROUPS, CANVAS_SHORTCUT_KEYS, formatShortcut } from "@ui/config/canvas-shortcuts";
import type { CanvasShortcutEntry, CanvasShortcutGroup } from "@ui/config/canvas-shortcuts";

interface CanvasShortcutModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Lists the shortcuts of one group: the action on the left and its keys or gesture on the right.
 * @param props Group title key and entries
 * @returns Shortcut table
 */
const ShortcutGroup: React.FC<{ group: CanvasShortcutGroup }> = ({ group }) => {
  const { t } = useTranslation();
  return (
    <section className="vfx-shortcut-group">
      <h3 className="vfx-shortcut-title">{t(group.titleKey)}</h3>
      {group.entries.map((entry: CanvasShortcutEntry) => {
        const combos = CANVAS_SHORTCUT_KEYS[entry.id];
        return (
          <div key={entry.id} className="vfx-shortcut-row">
            <span className="vfx-shortcut-label">
              {t(`canvasHelp.${entry.id}`)}
              {entry.hintKey && <small>{t(entry.hintKey)}</small>}
            </span>
            <span className="vfx-shortcut-keys">
              {combos.map((keys, index) => (
                <kbd key={`${entry.id}-${index}`}>{formatShortcut(keys)}</kbd>
              ))}
            </span>
          </div>
        );
      })}
    </section>
  );
};

/**
 * Help dialog listing every canvas shortcut. It closes on Escape or when the backdrop is clicked.
 * @param props Visibility and close handler
 * @returns Modal, or null while closed
 */
export const CanvasShortcutModal: React.FC<CanvasShortcutModalProps> = ({ open, onClose }) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="v2-modal-backdrop" onClick={onClose}>
      <div className="v2-modal vfx-shortcuts-modal" role="dialog" aria-modal="true" aria-label={t("canvasHelp.title")} onClick={event => event.stopPropagation()}>
        <div className="v2-modal-head">
          <span className="vfx-modal-title">{t("canvasHelp.title")}</span>
          <button type="button" className="v2-btn icon sm" onClick={onClose} aria-label={t("common.close")}>
            <X size={13} />
          </button>
        </div>
        <div className="v2-modal-body vfx-shortcuts-body">
          {CANVAS_SHORTCUT_GROUPS.map(group => (
            <ShortcutGroup key={group.titleKey} group={group} />
          ))}
        </div>
      </div>
    </div>
  );
};
