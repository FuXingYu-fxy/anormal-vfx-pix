import React from "react";
import { Pause, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStudioStore } from "@ui/store/studio-store";
import { unlockAudioContext } from "@ui/utils/audio-player";

/** 工程预览和时间轴共用播放状态及音频解锁操作。 */
export function ProjectPlayButton(): React.ReactElement {
  const { t } = useTranslation();
  const playing = useStudioStore(s => s.playing);
  const setPlaying = useStudioStore(s => s.setPlaying);

  /** 从时间轴开始播放时同时展示合成画面。 */
  function togglePlayback(): void {
    const studio = useStudioStore.getState();
    if (!playing && !studio.stagePreviewOpen) studio.toggleStagePreview();
    unlockAudioContext();
    setPlaying(!playing);
  }

  return (
    <button className={`v2-btn sm ${playing ? "lime" : ""}`} onClick={togglePlayback}>
      {playing ? <Pause size={12} /> : <Play size={12} />}
      <span>{playing ? t("common.pause") : t("common.play")}</span>
    </button>
  );
}
