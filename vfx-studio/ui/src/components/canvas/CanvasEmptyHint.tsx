import React from "react";
import { MousePointerClick } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * Hint shown in the middle of an empty canvas, explaining how to create the first node.
 * @returns Empty-state hint
 */
export const CanvasEmptyHint: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="vfx-empty-hint">
      <MousePointerClick size={18} />
      <div>
        <b>{t("canvas.emptyTitle")}</b>
        <span>{t("canvas.emptyHint")}</span>
      </div>
    </div>
  );
};
