import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { findNodeOrChild, useStudioStore } from "@ui/store/studio-store";
import { applyFrameRange, dragFrameRange } from "@ui/utils/timeline.js";

/** 时间轴片段的位置及选中操作。 */
type TimelineClipProps = {
  /** 对应节点。 */
  track: { id: string; start: number; end: number; beam: boolean; bypass: boolean; role: string };
  /** 工程总帧数。 */
  total: number;
  /** 选中片段所在轨道。 */
  onSelect: () => void;
  /** 单击时跳转到片段内对应帧。 */
  onSeek: (frame: number) => void;
};

/** 拖动过程中仅更新片段位置，松手时提交一次工程修改。 */
export function TimelineClip({ track, total, onSelect, onSeek }: TimelineClipProps): React.ReactElement {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<{ start: number; end: number } | null>(null);
  const { start, end } = draft ?? track;
  const label = t("timeline.range", { start: start + 1, end: end + 1 });

  /** 根据按下位置移动片段或调整其中一端。 */
  function startDrag(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect();
    const studio = useStudioStore.getState();
    studio.setPlaying(false);
    const mode = (event.target as HTMLElement).dataset.handle as "left" | "right" | undefined;
    const origin = event.clientX;
    const lane = event.currentTarget.parentElement!.getBoundingClientRect();
    const step = lane.width / total;
    let range = { start, end };

    /** 以整帧吸附到刻度。 */
    function move(e: PointerEvent): void {
      range = dragFrameRange(track, mode ?? "move", Math.round((e.clientX - origin) / step), total, track.beam);
      setDraft(range);
    }

    /** 取消拖动时丢弃草稿。 */
    function finish(e: PointerEvent): void {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setDraft(null);
      if (e.type === "pointercancel") return;
      if (range.start === start && range.end === end) {
        if (!mode && Math.abs(e.clientX - origin) < step / 2) onSeek(Math.floor((origin - lane.left) / step));
        return;
      }
      studio.mutateActiveFile(file => {
        const found = findNodeOrChild(file.graph.nodes, track.id);
        if (found) applyFrameRange(found.node, track, range);
      });
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  return (
    <div
      className="v2-tl-clip"
      title={`${label} · ${t("timeline.move")}`}
      style={{ left: `${start / total * 100}%`, width: `${(end - start + 1) / total * 100}%`, opacity: track.bypass ? 0.4 : 1 }}
      onPointerDown={startDrag}
    >
      <span className="mono">{label} {track.role}</span>
      {(["left", "right"] as const).map(side => (
        <span key={side} className={`v2-tl-handle ${side}`} data-handle={side} title={t(`timeline.${side}`)} />
      ))}
    </div>
  );
}
