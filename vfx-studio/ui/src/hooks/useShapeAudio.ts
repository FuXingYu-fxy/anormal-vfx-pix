import { useEffect, useEffectEvent } from "react";
import { bakeClipAudio } from "@sdk/audio/clip-audio.js";
import { LAYER_NODE_TYPES } from "@sdk/core/categories.js";
import { useStudioStore } from "@ui/store/studio-store";
import type { VfxNodeData } from "@ui/types/canvas";
import { playStereoBuffer } from "@ui/utils/audio-player";
import { compileShape } from "@ui/utils/shape-preview";

/** 节点试听跟随画面循环，工程播放和静音时让出音源。 */
export function useShapeAudio(data: VfxNodeData, enabled: boolean, frame = 0): void {
  const audible = useStudioStore(s => enabled && !s.muted && !s.playing);
  const render = useStudioStore(s => audible ? s.clipRuntime.render : null);
  const currentFrame = useEffectEvent((): number => frame);

  useEffect(() => {
    if (!render) return;
    const { node, registry, thumbFile } = data;
    const single = !thumbFile.graph.nodes.some(n => n.id !== node.id && LAYER_NODE_TYPES.has(n.type));
    // 单形态直接复用工程烘焙结果，多形态按图层 ID 隔离音效。
    const project = single ? null : compileShape(data);
    const audio = project ? bakeClipAudio(render, project, registry) : useStudioStore.getState().clipRuntime.baked;
    if (!audio) return;
    const { fps, frameCount } = project?.clip ?? render;
    return playStereoBuffer(audio.wetL, audio.wetR, false, {
      duration: frameCount / fps,
      offset: currentFrame() / fps
    });
  }, [data, render]);
}
