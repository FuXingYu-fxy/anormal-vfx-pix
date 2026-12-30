import React, { useEffect, useRef, useState } from "react";
import { useReactFlow, useStore } from "@xyflow/react";
import { CircleHelp, Eye, EyeOff, Lock, LockOpen, Map, Maximize, Magnet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM } from "@ui/utils/canvas-geometry.js";
import { CanvasToolButton } from "@ui/components/canvas/CanvasToolButton";

/** How long the confirmation of a toggle stays visible above the controls. */
const STATUS_MS = 1600;

interface CanvasControlsProps {
  miniMapVisible: boolean;
  onToggleMiniMap: () => void;
  edgesHidden: boolean;
  onToggleEdges: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  locked: boolean;
  onToggleLock: () => void;
  onFit: () => void;
  onHelp: () => void;
}

/**
 * Pill-shaped controls floating at the bottom-left of the canvas: minimap, wires and snapping
 * toggles, fit-to-view, a zoom slider and a canvas lock.
 * @param props View toggles and handlers
 * @returns Controls bar and its transient status message
 */
export const CanvasControls: React.FC<CanvasControlsProps> = props => {
  const { miniMapVisible, onToggleMiniMap, edgesHidden, onToggleEdges, snapEnabled, onToggleSnap, locked, onToggleLock, onFit, onHelp } = props;
  const { t } = useTranslation();
  const zoom = useStore(state => state.transform[2]);
  const { zoomTo } = useReactFlow();
  const [status, setStatus] = useState<string | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    },
    []
  );

  /** Confirms a toggle with a short message above the controls. */
  const announce = (message: string) => {
    setStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(null), STATUS_MS);
  };

  return (
    <div className="vfx-canvas-controls-wrap">
      {status && (
        <div className="vfx-canvas-status" role="status">
          {status}
        </div>
      )}
      <div className="vfx-canvas-controls" role="toolbar" aria-label={t("canvas.controlsLabel")}>
        <CanvasToolButton
          active={miniMapVisible}
          label={t("canvas.toolMinimap")}
          icon={<Map size={17} />}
          onClick={onToggleMiniMap}
        />
        <CanvasToolButton
          active={edgesHidden}
          label={t("canvas.toolEdges")}
          icon={edgesHidden ? <EyeOff size={17} /> : <Eye size={17} />}
          onClick={() => {
            onToggleEdges();
            announce(edgesHidden ? t("canvas.toastEdgesShown") : t("canvas.toastEdgesHidden"));
          }}
        />
        <CanvasToolButton
          active={snapEnabled}
          label={t("canvas.toolSnap")}
          icon={<Magnet size={17} />}
          onClick={() => {
            onToggleSnap();
            announce(snapEnabled ? t("canvas.toastSnapOff") : t("canvas.toastSnapOn"));
          }}
        />
        <span className="vfx-canvas-controls-sep" />
        <CanvasToolButton label={t("canvas.toolFit")} icon={<Maximize size={17} />} onClick={onFit} />
        <input
          type="range"
          className="vfx-zoom-slider"
          aria-label={t("canvas.zoomSliderLabel")}
          min={Math.round(CANVAS_MIN_ZOOM * 100)}
          max={Math.round(CANVAS_MAX_ZOOM * 100)}
          value={Math.round(zoom * 100)}
          onChange={event => void zoomTo(Number(event.target.value) / 100)}
        />
        <span className="vfx-zoom-value mono">{Math.round(zoom * 100)}%</span>
        <CanvasToolButton
          active={locked}
          label={locked ? t("canvas.toolUnlock") : t("canvas.toolLock")}
          icon={locked ? <Lock size={17} /> : <LockOpen size={17} />}
          onClick={() => {
            onToggleLock();
            announce(locked ? t("canvas.toastUnlocked") : t("canvas.toastLocked"));
          }}
        />
        <CanvasToolButton label={t("canvasHelp.title")} icon={<CircleHelp size={17} />} onClick={onHelp} />
      </div>
    </div>
  );
};
