import React from "react";
import { LayoutGrid, Library, Loader2, Plus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CanvasToolButton } from "@ui/components/canvas/CanvasToolButton";

interface CanvasSideToolsProps {
  libraryOpen: boolean;
  onToggleLibrary: () => void;
  aiOpen: boolean;
  /** True while the AI composer is generating. */
  aiBusy: boolean;
  onToggleAi: () => void;
  /** Receives the bounding box of the add button; the add-node menu opens beside it. */
  onAdd: (button: DOMRect) => void;
  onAutoLayout: () => void;
}

/**
 * Vertical tool rail floating on the left edge of the canvas: add nodes, open the resource dock,
 * open the AI composer and tidy the layout.
 * @param props Tool states and handlers
 * @returns Tool rail
 */
export const CanvasSideTools: React.FC<CanvasSideToolsProps> = ({ libraryOpen, onToggleLibrary, aiOpen, aiBusy, onToggleAi, onAdd, onAutoLayout }) => {
  const { t } = useTranslation();

  return (
    <div className="vfx-side-tools" role="toolbar" aria-label={t("canvas.toolsLabel")} aria-orientation="vertical">
      <CanvasToolButton
        accent
        label={t("canvas.toolAdd")}
        icon={<Plus size={18} strokeWidth={2.2} />}
        onClick={event => onAdd(event.currentTarget.getBoundingClientRect())}
      />
      <CanvasToolButton
        active={libraryOpen}
        label={t("canvas.toolLibrary")}
        icon={<Library size={17} />}
        onClick={onToggleLibrary}
      />
      <CanvasToolButton
        active={aiOpen}
        label={t("canvas.toolAi")}
        icon={aiBusy ? <Loader2 size={17} className="v2-spin" /> : <Sparkles size={17} />}
        onClick={onToggleAi}
      />
      <span className="vfx-side-tools-sep" />
      <CanvasToolButton label={t("canvas.toolAutoLayout")} icon={<LayoutGrid size={17} />} onClick={onAutoLayout} />
    </div>
  );
};
