import { LAYER_NODE_TYPES } from "@sdk/core/categories.js";
import { compileVfxFile } from "@sdk/core/vfx-file.js";
import type { renderSingleFramePreview } from "@sdk/core/pipeline.js";
import type { VfxNodeData } from "@ui/types/canvas";
import type { LayerBounds } from "@ui/types/studio";

/** 只保留当前形态与上游素材，缩略图、编辑窗和音效共用同一份编译结果。 */
export function compileShape({ node, thumbFile, registry }: VfxNodeData): ReturnType<typeof compileVfxFile> {
  const graph = thumbFile.graph;
  const nodes = graph.nodes.filter(n => n.id === node.id || !LAYER_NODE_TYPES.has(n.type));
  return compileVfxFile({ ...thumbFile, graph: { ...graph, nodes } }, registry);
}

/** 合并前后景，节点库按轮廓裁剪，画布和编辑窗保留舞台坐标。 */
export function drawShapeFrame(
  ctx: CanvasRenderingContext2D,
  frame: ReturnType<typeof renderSingleFramePreview>,
  bounds?: LayerBounds
): void {
  const canvas = ctx.canvas;
  const { width, height, front } = frame;
  const rgba = new Uint8ClampedArray(frame.back);
  for (let i = 0; i < rgba.length; i += 4) {
    if (front[i + 3] > 0) {
      rgba[i] = front[i];
      rgba[i + 1] = front[i + 1];
      rgba[i + 2] = front[i + 2];
      rgba[i + 3] = front[i + 3];
    }
  }
  const w = bounds ? bounds.maxX - bounds.minX + 9 : width;
  const h = bounds ? bounds.maxY - bounds.minY + 9 : height;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.putImageData(new ImageData(rgba, width, height), bounds ? 4 - bounds.minX : 0, bounds ? 4 - bounds.minY : 0);
}
