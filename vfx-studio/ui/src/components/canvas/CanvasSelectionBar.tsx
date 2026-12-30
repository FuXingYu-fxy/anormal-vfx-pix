import React from "react";
import { Combine, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

interface CanvasSelectionBarProps {
  /** Number of selected nodes. */
  count: number;
  /** True when at least two selected nodes can be merged into a composite. */
  canMerge: boolean;
  onMerge: () => void;
  onDelete: () => void;
}

/**
 * Action bar shown at the top of the canvas while several nodes are selected.
 * @param props Selection size, merge availability and handlers
 * @returns Action bar, or null for fewer than two selected nodes
 */
export const CanvasSelectionBar: React.FC<CanvasSelectionBarProps> = ({ count, canMerge, onMerge, onDelete }) => {
  const { t } = useTranslation();
  if (count < 2) return null;

  return (
    <div className="vfx-selection-bar" role="toolbar" aria-label={t("canvas.selectionBarLabel")}>
      <span className="vfx-selection-count">{t("canvas.selectionCount", { count })}</span>
      {canMerge && (
        <button type="button" className="v2-btn sm lime" onClick={onMerge}>
          <Combine size={12} />
          <span>{t("canvas.mergeComposite")}</span>
        </button>
      )}
      <button type="button" className="v2-btn sm danger" onClick={onDelete} title={t("common.delete")}>
        <Trash2 size={12} />
      </button>
    </div>
  );
};
