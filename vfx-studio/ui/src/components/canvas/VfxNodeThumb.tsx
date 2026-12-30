import React, { useEffect, useRef } from "react";
import { Box, Sparkles, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { renderTexturePreview } from "@sdk/core/preview.js";
import { renderSingleFramePreview } from "@sdk/core/pipeline.js";
import { compileShape, drawShapeFrame } from "@ui/utils/shape-preview";
import { resolveNodeAsset, resolveNodeKind } from "@ui/utils/canvas-nodes";
import type { LayerBounds, VfxFile, VfxNode } from "@ui/types/studio";

interface VfxNodeThumbProps {
  node: VfxNode;
  /** File snapshot the preview is compiled from; its identity is stable while graph content is unchanged. */
  thumbFile: VfxFile;
  registry: any;
  /** 节点库按内容边界放大，画布保留原始位置。 */
  fitContent?: boolean;
  /** 仅画布中的形态节点按需播放。 */
  playing?: boolean;
}

const NEUTRAL_SWATCHES = ["#1a1a1a", "#333333", "#555555", "#777777", "#999999", "#bbbbbb", "#eeeeee"];
const MONO_RGB = [[0, 0, 0], [32, 32, 32], [80, 80, 80], [130, 130, 130], [180, 180, 180], [220, 220, 220], [255, 255, 255]];

/** 绘制笔触、静态峰值帧或独立播放的形态预览。 */
function PixelThumb({ node, thumbFile, registry, fitContent, playing }: VfxNodeThumbProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    try {
      if (node.type === "texture") {
        const asset = resolveNodeAsset(node, registry);
        if (!asset) return;
        canvas.width = 84;
        canvas.height = 42;
        const rgba = renderTexturePreview(asset, 84, 42, registry?.get("palette", "mono")?.rgb ?? MONO_RGB);
        ctx.putImageData(new ImageData(rgba, 84, 42), 0, 0);
        return;
      }
      const compiled = compileShape({ node, thumbFile, registry });
      const peakFrame = node.data?.peakFrame ?? Math.floor(compiled.clip.frameCount * 0.45);
      const { frameCount, fps } = compiled.clip;
      const cache = playing ? new Map() : null;

      /** 合并前后景，动画保留固定舞台坐标，静态素材可按内容裁剪。 */
      const paint = (index: number): void => {
        const frame = renderSingleFramePreview(compiled, registry, index, cache);
        const bounds = fitContent ? (frame.layerBoundsById as Record<string, LayerBounds>)[node.id] : undefined;
        drawShapeFrame(ctx, frame, bounds);
      };

      if (!playing) return paint(peakFrame);
      paint(0);
      let index = 0;
      const timer = window.setInterval(() => {
        index = (index + 1) % frameCount;
        paint(index);
      }, 1000 / fps);
      return () => window.clearInterval(timer);
    } catch (error) {
      console.error("[canvas] node preview failed", node.id, error);
    }
  }, [node, thumbFile, registry, fitContent, playing]);

  return <canvas ref={canvasRef} className="vfx-thumb-pixel" />;
}

/** Shows a palette as a row of color steps. */
const PaletteThumb: React.FC<VfxNodeThumbProps> = ({ node, registry }) => {
  const { t } = useTranslation();
  const asset = resolveNodeAsset(node, registry);
  const colors: string[] = asset?.colors?.length ? asset.colors : asset?.palette?.length ? asset.palette : NEUTRAL_SWATCHES;
  return (
    <div className="vfx-thumb-palette">
      <div className="vfx-thumb-swatches">
        {colors.map((hex, index) => (
          <span key={index} style={{ background: hex }} />
        ))}
      </div>
      <span className="vfx-thumb-caption">{t("thumb.palette7")}</span>
    </div>
  );
};

interface InfoThumbProps {
  tone: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}

/** Two lines of text with a tinted icon, for node kinds that have no image to show. */
const InfoThumb: React.FC<InfoThumbProps> = ({ tone, icon, title, subtitle }) => (
  <div className="vfx-thumb-info">
    <span className="vfx-thumb-info-icon" style={{ color: tone }}>
      {icon}
    </span>
    <span className="vfx-thumb-info-text">
      <b title={title}>{title}</b>
      {subtitle && <small title={subtitle}>{subtitle}</small>}
    </span>
  </div>
);

/**
 * Resolves the body of a node card for its kind.
 * @param props Graph node, thumbnail snapshot and registry
 * @returns Preview matching the node kind
 */
export const VfxNodeThumb: React.FC<VfxNodeThumbProps> = props => {
  const { node, registry } = props;
  const { t } = useTranslation();
  const asset = resolveNodeAsset(node, registry);

  if (node.type === "palette") return <PaletteThumb {...props} />;
  if (node.type === "element") {
    const motion = asset?.motion;
    const motionText = motion
      ? t("thumb.motion", { rise: motion.rise ?? 0, jitter: motion.jitter ?? 0, breakup: motion.breakup ?? 0 })
      : asset?.description || t("thumb.paletteDriven");
    return (
      <InfoThumb
        tone="var(--port-element)"
        icon={<Zap size={16} />}
        title={t("thumb.colorlessParticles")}
        subtitle={`${t("thumb.audioKit")} ${asset?.audioKit || node.data?.assetId || "default"} · ${motionText}`}
      />
    );
  }
  if (node.type === "mc_shader") {
    const meshMode = node.data?.params?.meshMode ?? asset?.params?.meshMode?.value ?? "auto";
    const scaleBlocks = node.data?.params?.scaleBlocks ?? asset?.params?.scaleBlocks?.value ?? 3.2;
    return (
      <InfoThumb
        tone="var(--port-shader)"
        icon={<Box size={16} />}
        title={`${meshMode} · ${scaleBlocks}m`}
        subtitle={asset?.shaderKind || asset?.tag || resolveNodeKind(node)}
      />
    );
  }
  if (node.type === "mc_postfx") {
    return (
      <InfoThumb
        tone="var(--port-shader)"
        icon={<Box size={16} />}
        title={asset?.stage || resolveNodeKind(node)}
        subtitle={asset?.tag}
      />
    );
  }
  if (node.type === "trait") {
    return (
      <InfoThumb
        tone="var(--port-trait)"
        icon={<Sparkles size={16} />}
        title={asset?.stage ? t("thumb.stage", { stage: asset.stage }) : asset?.name || resolveNodeKind(node)}
        subtitle={asset?.description || t("thumb.inspectorHint")}
      />
    );
  }
  return <PixelThumb {...props} />;
};
