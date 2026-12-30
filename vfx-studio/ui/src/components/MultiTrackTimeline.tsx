import React, { useMemo } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, Film, SkipBack, StepBack, StepForward } from "lucide-react";
import { useTranslation } from "react-i18next";
import { findNodeOrChild, useStudioStore } from "@ui/store/studio-store";
import { BEAM_DEFAULTS, beamTotalFrames } from "@sdk/core/beam.js";
import { PROJECTILE_DEFAULTS } from "@sdk/core/projectile.js";
import { LAYER_NODE_TYPES } from "@sdk/core/categories.js";
import { ProjectPlayButton } from "./ProjectPlayButton";
import { TimelineClip } from "./TimelineClip";
import type { VfxNode } from "@ui/types/studio";

/** 工程图层及复合节点子图层对应的时间轨道。 */
type TrackEntry = {
  beam: boolean;
  id: string;
  parentCompositeId: string | null;
  name: string;
  role: string;
  bypass: boolean;
  solo: boolean;
  start: number;
  end: number;
};

/** 多轨道编排和工程播放控制，内部帧号从零开始，界面统一从一开始。 */
export function MultiTrackTimeline(): React.ReactElement {
  const { t } = useTranslation();
  const timelineOpen = useStudioStore(s => s.timelineOpen);
  const toggleTimeline = useStudioStore(s => s.toggleTimeline);
  const tabs = useStudioStore(s => s.tabs);
  const activePath = useStudioStore(s => s.activePath);
  const registry = useStudioStore(s => s.registry);
  const clipRuntime = useStudioStore(s => s.clipRuntime);
  const currentFrame = useStudioStore(s => s.currentFrame);
  const selectedNodeIds = useStudioStore(s => s.selectedNodeIds);
  const activeCompositeChildId = useStudioStore(s => s.activeCompositeChildId);
  const setSelection = useStudioStore(s => s.setSelection);
  const setActiveCompositeChildId = useStudioStore(s => s.setActiveCompositeChildId);
  const setCurrentFrame = useStudioStore(s => s.setCurrentFrame);
  const mutateActiveFile = useStudioStore(s => s.mutateActiveFile);

  const activeTab = tabs.find(t => t.path === activePath) || null;
  const totalFrames = clipRuntime.render?.frameCount || activeTab?.file.playback?.frames || 20;

  const fps = clipRuntime.render?.fps || activeTab?.file.playback?.fps || 24;
  const head = `${((currentFrame + 0.5) / totalFrames) * 100}%`;

  const tracks = useMemo<TrackEntry[]>(() => {
    if (!activeTab) return [];
    const out: TrackEntry[] = [];

    /** 解析各类节点的默认起止帧，包含被隐藏的图层。 */
    const pushTrack = (n: VfxNode, parentComp: VfxNode | null): void => {
      let start = n.data?.frameStart ?? 0;
      let end = n.data?.frameEnd ?? totalFrames - 1;
      if (n.type === "body" && n.data?.frameEnd === undefined) {
        const def = registry?.get("body", n.data?.assetId || "hit_burst");
        const span = Math.max(8, Math.round(((def?.durationSec || 0.8) * fps) / (n.data?.timeScale ?? 1)));
        end = Math.min(totalFrames - 1, start + span - 1);
      } else if (n.type === "beam") {
        start = n.data.frameStart ?? BEAM_DEFAULTS.frameStart;
        end = start + beamTotalFrames(n.data) - 1;
      } else if (n.type === "projectile") {
        start = n.data.frameStart ?? PROJECTILE_DEFAULTS.frameStart;
        end = n.data.frameEnd ?? PROJECTILE_DEFAULTS.frameEnd;
      } else if (n.type === "ribbon" || n.type === "curve") {
        start = n.data.frameStart ?? 5;
        end = n.data.frameEnd ?? 15;
      }
      const defName = n.data?.assetId ? registry?.get(n.type, n.data.assetId)?.name : null;
      const baseName = n.data?.name || defName || n.type;
      out.push({
        id: n.id,
        beam: n.type === "beam",
        parentCompositeId: parentComp?.id || null,
        name: parentComp ? `${parentComp.data?.name || t("timeline.composite")} / ${baseName}` : baseName,
        role: n.data?.role || "",
        bypass: Boolean(n.bypass || parentComp?.bypass),
        solo: Boolean(n.data?.solo),
        start: Math.max(0, start),
        end: Math.max(start + 1, Math.min(totalFrames - 1, end))
      });
    };

    for (const n of activeTab.file.graph.nodes) {
      if (n.type === "composite" && Array.isArray(n.data?.children)) {
        for (const ch of n.data.children as VfxNode[]) {
          if (LAYER_NODE_TYPES.has(ch.type)) pushTrack(ch, n);
        }
      } else if (LAYER_NODE_TYPES.has(n.type)) {
        pushTrack(n, null);
      }
    }
    return out;
  }, [activeTab, registry, totalFrames, fps, t]);

  /** 复合节点同时定位到子图层。 */
  const selectTrack = (tr: TrackEntry): void => {
    if (tr.parentCompositeId) {
      setSelection([tr.parentCompositeId]);
      setActiveCompositeChildId(tr.id);
    } else {
      setSelection([tr.id]);
    }
  };

  /** 手动定位时暂停播放并展示合成画面。 */
  function seek(frame: number): void {
    const studio = useStudioStore.getState();
    studio.setPlaying(false);
    if (!studio.stagePreviewOpen) studio.toggleStagePreview();
    setCurrentFrame(frame);
  }

  /** 指针在刻度尺和轨道上使用相同的帧坐标。 */
  function seekAt(event: React.PointerEvent<HTMLDivElement>): void {
    const rect = event.currentTarget.getBoundingClientRect();
    seek(Math.floor((event.clientX - rect.left) / rect.width * totalFrames));
  }

  /** 捕获指针后，即使拖出刻度尺也可以继续定位。 */
  function startSeek(event: React.PointerEvent<HTMLDivElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    seekAt(event);
  }

  /** 仅在按住指针时跟随移动。 */
  function dragSeek(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seekAt(event);
  }

  return (
    <section className="v2-timeline">
      <div className="v2-tl-bar">
        <button className="v2-tl-title" onClick={toggleTimeline} aria-expanded={timelineOpen} title={t("timeline.toggleHint")}>
          <Film size={14} />
          {t("timeline.title")}
          <span>{t("timeline.trackCount", { count: tracks.length })}</span>
        </button>
        <div className="v2-tl-transport">
          <button className="v2-btn icon sm" title={t("timeline.first")} onClick={() => seek(0)}><SkipBack size={13} /></button>
          <button className="v2-btn icon sm" title={t("timeline.previous")} onClick={() => seek(currentFrame - 1)}><StepBack size={14} /></button>
          <ProjectPlayButton />
          <button className="v2-btn icon sm" title={t("timeline.next")} onClick={() => seek(currentFrame + 1)}><StepForward size={14} /></button>
          <span className="mono">{t("timeline.frameRange", { current: currentFrame + 1, end: totalFrames, fps })}</span>
        </div>
        <button className="v2-btn icon sm" onClick={toggleTimeline} title={t("timeline.toggleHint")} aria-expanded={timelineOpen}>
          {timelineOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {timelineOpen && (
        <div className="v2-tl-tracks" style={{ "--frames": totalFrames } as React.CSSProperties}>
          <div className="v2-tl-row v2-tl-scale">
            <div className="v2-tl-label">{t("timeline.seek")}</div>
            <div
              className="v2-tl-ruler mono"
              title={t("timeline.seek")}
              onPointerDown={startSeek}
              onPointerMove={dragSeek}
            >
              {Array.from({ length: totalFrames }, (_, i) => (
                <span key={i} className={currentFrame === i ? "current" : ""}>{i + 1}</span>
              ))}
              <div className="v2-playhead" style={{ left: head }} />
            </div>
          </div>
          {tracks.map(tr => {
            const selected = activeCompositeChildId ? activeCompositeChildId === tr.id : selectedNodeIds.includes(tr.id);
            return (
              <div key={tr.id} className={`v2-tl-row ${selected ? "selected" : ""}`}>
                <div className="v2-tl-label" onClick={() => selectTrack(tr)}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11 }} title={tr.name}>
                    {tr.name}
                  </span>
                  <div style={{ display: "flex", gap: 3 }}>
                    <button
                      className={`v2-btn sm ${tr.solo ? "lime" : ""}`}
                      style={{ height: 18, padding: "0 4px", fontSize: 9.5 }}
                      onClick={e => {
                        e.stopPropagation();
                        mutateActiveFile(f => {
                          const found = findNodeOrChild(f.graph.nodes, tr.id);
                          if (found) found.node.data = { ...(found.node.data || {}), solo: !found.node.data?.solo };
                        });
                      }}
                      title={t("timeline.soloHint")}
                    >
                      S
                    </button>
                    <button
                      className="v2-btn icon sm"
                      style={{ width: 18, height: 18 }}
                      onClick={e => {
                        e.stopPropagation();
                        mutateActiveFile(f => {
                          const found = findNodeOrChild(f.graph.nodes, tr.id);
                          if (found) found.node.bypass = !found.node.bypass;
                        });
                      }}
                      title={t("timeline.toggleTrackHint")}
                    >
                      {tr.bypass ? <EyeOff size={10} /> : <Eye size={10} />}
                    </button>
                  </div>
                </div>

                <div
                  className="v2-tl-lane"
                  onPointerDown={event => {
                    selectTrack(tr);
                    startSeek(event);
                  }}
                  onPointerMove={dragSeek}
                >
                  <TimelineClip track={tr} total={totalFrames} onSelect={() => selectTrack(tr)} onSeek={seek} />
                  <div className="v2-playhead" style={{ left: head }} />
                </div>
              </div>
            );
          })}
          {tracks.length === 0 && (
            <div style={{ padding: 14, color: "var(--text-3)", fontSize: 11 }}>
              {t("timeline.empty")}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
