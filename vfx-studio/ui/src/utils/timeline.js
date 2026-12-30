import { BEAM_DEFAULTS } from "../../../sdk/core/beam.js";
import { clamp } from "../../../sdk/core/math.js";

/** @typedef {{start: number, end: number}} FrameRange 首尾均包含的工程帧范围。 */

/**
 * 移动时保持长度，裁剪时固定另一端，激光至少保留四帧。
 * @param {FrameRange} range
 * @param {"move"|"left"|"right"} mode
 * @param {number} delta
 * @param {number} total
 * @param {boolean} beam
 * @returns {FrameRange}
 */
export function dragFrameRange({ start, end }, mode, delta, total, beam) {
  const gap = beam ? 3 : 1;
  if (mode === "left") return { start: clamp(start + delta, 0, end - gap), end };
  if (mode === "right") return { start, end: clamp(end + delta, start + gap, total - 1) };
  const shift = clamp(delta, -start, total - 1 - end);
  return { start: start + shift, end: end + shift };
}

/**
 * 将轨道编辑写回节点。激光由三段时长控制，曲线关键帧按片段比例移动。
 * @param {import("../types/studio").VfxNode} node
 * @param {FrameRange} before
 * @param {FrameRange} after
 * @returns {void}
 */
export function applyFrameRange(node, before, after) {
  const data = node.data;
  data.frameStart = after.start;
  const span = after.end - after.start;
  if (node.type === "beam") {
    if (span === before.end - before.start) return;
    const charge = data.chargeFrames ?? BEAM_DEFAULTS.chargeFrames;
    const fade = data.fadeFrames ?? BEAM_DEFAULTS.fadeFrames;
    // 优先伸缩保持段，空间不足时让蓄力和消散按比例分配剩余帧。
    const edges = Math.min(charge + fade, span);
    data.chargeFrames = Math.min(edges - 1, Math.round(edges * charge / (charge + fade)));
    data.fadeFrames = edges - data.chargeFrames;
    data.holdFrames = span + 1 - edges;
    delete data.frameEnd;
    return;
  }
  data.frameEnd = after.end;
  if (node.type === "body" && span !== before.end - before.start) data.fitToWindow = true;

  /** @param {number} frame @returns {number} 相对片段起点重新定位关键帧。 */
  const remap = frame => after.start + Math.round((frame - before.start) * span / (before.end - before.start));
  if (data.peakFrame != null) data.peakFrame = remap(data.peakFrame);
  if (node.type === "custom_shape") {
    for (const curve of data.curves ?? []) {
      curve.frameStart = remap(curve.frameStart ?? 0);
      curve.frameEnd = Math.max(curve.frameStart + 1, remap(curve.frameEnd ?? 12));
      if (curve.peakFrame != null) curve.peakFrame = remap(curve.peakFrame);
    }
  }
}
