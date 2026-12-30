import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { renderSingleFramePreview } from "@sdk/core/pipeline.js";
import { TransformGizmo } from "@ui/components/TransformGizmo";
import { useShapeAudio } from "@ui/hooks/useShapeAudio";
import { useStudioStore } from "@ui/store/studio-store";
import type { VfxNodeData } from "@ui/types/canvas";
import type { LayerBounds } from "@ui/types/studio";
import { resolveNodeTitle } from "@ui/utils/canvas-nodes";
import { compileShape, drawShapeFrame } from "@ui/utils/shape-preview";

/** 当前形态的放大编辑窗。 */
type VfxShapeEditorProps = {
  data: VfxNodeData;
  onClose: () => void;
};

/** 独立选帧，变换直接写回当前节点，沿用工程的撤销和保存逻辑。 */
export function VfxShapeEditor({ data, onClose }: VfxShapeEditorProps): ReactElement {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const muted = useStudioStore(s => s.muted);
  const setMuted = useStudioStore(s => s.setMuted);
  const { node, registry } = data;
  const project = useMemo(() => compileShape(data), [data]);
  const { frameCount, fps } = project.clip;
  const [index, setIndex] = useState<number>(() => Math.min(frameCount - 1, node.data?.peakFrame ?? Math.floor(frameCount * 0.45)));
  const [mode, setMode] = useState<"editing" | "playing" | "paused">("editing");
  const playing = mode === "playing";
  const frame = useMemo(() => renderSingleFramePreview(project, registry, index), [project, registry, index]);
  const bounds = (frame.layerBoundsById as Record<string, LayerBounds>)[node.id];
  const title = resolveNodeTitle(node, registry);
  useShapeAudio(data, playing, index);

  /** 暂停后保留干净画面，点击预览区才重新进入编辑。 */
  function togglePlayback(): void {
    setMode(playing ? "paused" : "playing");
  }

  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) drawShapeFrame(ctx, frame);
  }, [frame]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % frameCount), 1000 / fps);
    return () => window.clearInterval(timer);
  }, [playing, frameCount, fps]);

  // 画面、棋盘格和变换框共用同一绘图区，非方形工程等比居中。
  const scale = 320 / Math.max(frame.width, frame.height);
  const w = frame.width * scale;
  const h = frame.height * scale;
  const rect = { x: (320 - w) / 2, y: (320 - h) / 2, w, h };

  return (
    <dialog
      ref={dialog}
      className="v2-modal vfx-shape-editor nodrag nopan nowheel"
      aria-label={title}
      onClose={onClose}
      onClick={event => {
        event.stopPropagation();
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onDoubleClick={event => event.stopPropagation()}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === " ") {
          event.preventDefault();
          togglePlayback();
        }
      }}
    >
      <header className="v2-modal-head">
        <strong>{title}</strong>
        <span>{t("inspector.transformTitle")}</span>
        <button className="v2-btn icon" title={t("common.close")} onClick={() => dialog.current?.close()}><X size={16} /></button>
      </header>
      <div className="v2-stage-box" onClick={() => setMode(playing ? "paused" : "editing")}>
        <canvas
          ref={canvas}
          className="v2-stage-canvas transparent-2d"
          style={{ width: `${w / 320 * 100}%`, height: `${h / 320 * 100}%` }}
        />
        {mode === "editing" && (
          <TransformGizmo
            selectedNodeId={node.id}
            bounds={bounds ?? null}
            vfxRect={rect}
            stagePx={320}
            stageW={frame.width}
            stageH={frame.height}
          />
        )}
      </div>
      <footer className="v2-modal-foot">
        <button className="v2-btn lime" onClick={togglePlayback}>
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {t(playing ? "common.pause" : "common.play")}
        </button>
        <input
          type="range" min={0} max={frameCount - 1} value={index}
          aria-label={t("stage.frameCounter", { current: index + 1, total: frameCount })}
          onChange={event => {
            setMode("paused");
            setIndex(event.target.valueAsNumber);
          }}
        />
        <span className="mono">{t("stage.frameCounter", { current: index + 1, total: frameCount })}</span>
        <button className="v2-btn icon" title={t(muted ? "stage.unmute" : "stage.mute")} onClick={() => setMuted(!muted)}>
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </footer>
    </dialog>
  );
}
