import test from "node:test";
import assert from "node:assert/strict";
import { applyFrameRange, dragFrameRange } from "../vfx-studio/ui/src/utils/timeline.js";
import { beamTotalFrames, renderBeamFrame } from "../vfx-studio/sdk/core/beam.js";
import { IndexSurface } from "../vfx-studio/sdk/core/index-surface.js";

test("片段平移保留时长，左右裁剪固定另一端", () => {
  const range = { start: 3, end: 12 };
  assert.deepEqual(dragFrameRange(range, "move", -6, 24, false), { start: 0, end: 9 });
  assert.deepEqual(dragFrameRange(range, "move", 20, 24, false), { start: 14, end: 23 });
  assert.deepEqual(dragFrameRange(range, "left", 2, 24, false), { start: 5, end: 12 });
  assert.deepEqual(dragFrameRange(range, "right", -20, 24, false), { start: 3, end: 4 });
});

test("激光右端裁剪改变实际渲染时长，左端收缩至少保留四帧", () => {
  const node = { type: "beam", data: { frameStart: 0, frameEnd: 16 } };
  const range = { start: 0, end: 16 };
  const shorter = dragFrameRange(range, "right", -4, 24, true);
  applyFrameRange(node, range, shorter);
  assert.deepEqual(node.data, { frameStart: 0, chargeFrames: 4, holdFrames: 4, fadeFrames: 5 });
  const surface = new IndexSurface(128, 128);
  assert.ok(renderBeamFrame(surface, node.data, null, 12));
  assert.equal(renderBeamFrame(surface, node.data, null, 13), null);
  const minimum = dragFrameRange(shorter, "left", 15, 24, true);
  applyFrameRange(node, shorter, minimum);
  assert.equal(node.data.frameStart, 9);
  assert.equal(beamTotalFrames(node.data), 4);
  assert.equal(node.data.holdFrames, 1);
});

test("移动片段同步移动峰值和手绘曲线", () => {
  const node = { type: "custom_shape", data: { curves: [{ frameStart: 2, peakFrame: 4, frameEnd: 6 }] } };
  applyFrameRange(node, { start: 0, end: 12 }, { start: 5, end: 17 });
  assert.deepEqual(node.data.curves[0], { frameStart: 7, peakFrame: 9, frameEnd: 11 });
});
