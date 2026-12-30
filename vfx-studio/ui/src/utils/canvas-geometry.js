/**
 * Canvas geometry shared by the React Flow canvas and automated tests:
 * neighbour alignment snapping and viewport fitting. Zero external dependencies.
 */
import { clamp } from "../../../sdk/core/math.js";

/** Maximum distance in canvas units at which a dragged node snaps to a neighbour. */
export const ALIGN_SNAP_THRESHOLD = 6;

/** Zoom range of the node canvas. */
export const CANVAS_MIN_ZOOM = 0.2;
export const CANVAS_MAX_ZOOM = 2.5;

function nearestAnchor(draggedAnchors, referenceAnchors, threshold) {
  let best = null;
  for (const draggedAnchor of draggedAnchors) {
    for (const referenceAnchor of referenceAnchors) {
      const delta = referenceAnchor - draggedAnchor;
      if (Math.abs(delta) > threshold) continue;
      if (!best || Math.abs(delta) < Math.abs(best.delta)) {
        best = { delta, line: referenceAnchor };
      }
    }
  }
  return best;
}

/**
 * Snaps a dragged rectangle to the start, center and end of neighbouring rectangles on each axis.
 * The nearest anchor within the threshold wins independently per axis.
 * @param {{ id?: string; x: number; y: number; width: number; height: number }} dragged Dragged rectangle
 * @param {Array<{ id?: string; x: number; y: number; width: number; height: number }>} references Static neighbours
 * @param {number} threshold Snap distance in canvas units
 * @returns {{ position: { x: number; y: number }; guides: { vertical?: number; horizontal?: number } } | null}
 *   Snapped top-left position with the guide lines to draw, or null when nothing is close enough
 */
export function resolveNodeAlignment(dragged, references, threshold = ALIGN_SNAP_THRESHOLD) {
  const anchorsOf = (start, size) => [start, start + size / 2, start + size];
  let bestX = null;
  let bestY = null;
  for (const reference of references || []) {
    if (reference.id === dragged.id) continue;
    const matchX = nearestAnchor(anchorsOf(dragged.x, dragged.width), anchorsOf(reference.x, reference.width), threshold);
    const matchY = nearestAnchor(anchorsOf(dragged.y, dragged.height), anchorsOf(reference.y, reference.height), threshold);
    if (matchX && (!bestX || Math.abs(matchX.delta) < Math.abs(bestX.delta))) bestX = matchX;
    if (matchY && (!bestY || Math.abs(matchY.delta) < Math.abs(bestY.delta))) bestY = matchY;
  }
  if (!bestX && !bestY) return null;
  return {
    position: {
      x: dragged.x + (bestX ? bestX.delta : 0),
      y: dragged.y + (bestY ? bestY.delta : 0)
    },
    guides: {
      vertical: bestX ? bestX.line : undefined,
      horizontal: bestY ? bestY.line : undefined
    }
  };
}

/**
 * Computes the bounding rectangle of a list of rectangles.
 * @param {Array<{ x: number; y: number; width: number; height: number }>} rects Rectangles to union
 * @returns {{ x: number; y: number; width: number; height: number } | null} Bounding rectangle, or null for an empty list
 */
export function unionRects(rects) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const rect of rects || []) {
    if (!rect) continue;
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

/**
 * Edges of the canvas area that floating panels leave free, in pixels.
 * @typedef {{ left?: number; top?: number; right?: number; bottom?: number }} ViewportInset
 */

/**
 * Computes the center of the canvas area that floating panels leave free.
 * @param {ViewportInset} inset Occupied edges in pixels
 * @param {number} viewWidth Visible width in pixels
 * @param {number} viewHeight Visible height in pixels
 * @returns {{ x: number; y: number }} Center of the free area in pixels
 */
export function insetCenter(inset, viewWidth, viewHeight) {
  const left = inset?.left ?? 0;
  const top = inset?.top ?? 0;
  return {
    x: left + Math.max(1, viewWidth - left - (inset?.right ?? 0)) / 2,
    y: top + Math.max(1, viewHeight - top - (inset?.bottom ?? 0)) / 2
  };
}

/**
 * Centers the viewport on a rectangle while keeping the current zoom.
 * @param {{ x: number; y: number; width: number; height: number }} rect Rectangle to center
 * @param {number} viewWidth Visible width in pixels
 * @param {number} viewHeight Visible height in pixels
 * @param {number} zoom Zoom level to keep
 * @param {ViewportInset} [inset] Occupied edges; the rectangle is centered in the area they leave free
 * @returns {{ x: number; y: number; zoom: number }} Viewport placing the rectangle center in the middle of the free area
 */
export function centerViewportOnRect(rect, viewWidth, viewHeight, zoom, inset) {
  const center = insetCenter(inset, viewWidth, viewHeight);
  return {
    x: center.x - (rect.x + rect.width / 2) * zoom,
    y: center.y - (rect.y + rect.height / 2) * zoom,
    zoom
  };
}

/**
 * Computes the viewport that fits a rectangle inside the visible canvas area.
 * @param {{ x: number; y: number; width: number; height: number }} rect Rectangle to fit
 * @param {number} viewWidth Visible width in pixels
 * @param {number} viewHeight Visible height in pixels
 * @param {{ padding?: number; minZoom?: number; maxZoom?: number; inset?: ViewportInset }} [options]
 *   `padding` is the fraction of each free axis kept clear around the rectangle; `inset` lists the
 *   edges that floating panels occupy so the result never hides nodes behind them
 * @returns {{ x: number; y: number; zoom: number }} Viewport showing the whole rectangle
 */
export function fitViewportToRect(rect, viewWidth, viewHeight, options = {}) {
  const padding = options.padding ?? 0.1;
  const minZoom = options.minZoom ?? CANVAS_MIN_ZOOM;
  const maxZoom = options.maxZoom ?? 1;
  const inset = options.inset ?? {};
  const freeWidth = Math.max(1, viewWidth - (inset.left ?? 0) - (inset.right ?? 0));
  const freeHeight = Math.max(1, viewHeight - (inset.top ?? 0) - (inset.bottom ?? 0));
  const usableWidth = Math.max(1, freeWidth * (1 - padding * 2));
  const usableHeight = Math.max(1, freeHeight * (1 - padding * 2));
  const zoom = clamp(
    Math.min(usableWidth / Math.max(1, rect.width), usableHeight / Math.max(1, rect.height)),
    minZoom,
    maxZoom
  );
  return centerViewportOnRect(rect, viewWidth, viewHeight, zoom, inset);
}

/** Distance between a card edge and the vertical lane an underpassing wire runs along, in canvas units. */
const WIRE_LANE_OFFSET = 14;
/** Radius of the rounded corners of an underpassing wire, in canvas units. */
const WIRE_CORNER_RADIUS = 12;
/** Distance between the horizontal run of an underpassing wire and the lower of its two anchors, in canvas units. */
const WIRE_RUN_DEPTH = 54;

/**
 * Computes the route a wire takes when its target lies to the left of its source.
 * A plain bow would leave the source card on the right and cut straight through it, so the wire
 * instead leaves the anchor, runs down beside the source card, passes under both cards and comes
 * back up beside the target card. With rounded corners, it stays clear of both cards.
 * @param {{ x: number; y: number }} source Output anchor position
 * @param {{ x: number; y: number }} target Input anchor position
 * @returns {{ path: string; labelX: number; labelY: number }} SVG path and the middle of the horizontal run
 */
export function underpassWirePath(source, target) {
  const sourceLaneX = source.x + WIRE_LANE_OFFSET;
  const targetLaneX = target.x - WIRE_LANE_OFFSET;
  const runY = Math.max(source.y, target.y) + WIRE_RUN_DEPTH;
  const radius = Math.max(2, Math.min(WIRE_CORNER_RADIUS, (sourceLaneX - targetLaneX) / 2, WIRE_RUN_DEPTH / 2));
  // A corner starts `radius` before its vertex and ends `radius` after it, turning around the vertex.
  const corner = (vertexX, vertexY, endX, endY) => `Q ${vertexX} ${vertexY} ${endX} ${endY}`;
  return {
    path: [
      `M ${source.x} ${source.y}`,
      `L ${sourceLaneX - radius} ${source.y}`,
      corner(sourceLaneX, source.y, sourceLaneX, source.y + radius),
      `L ${sourceLaneX} ${runY - radius}`,
      corner(sourceLaneX, runY, sourceLaneX - radius, runY),
      `L ${targetLaneX + radius} ${runY}`,
      corner(targetLaneX, runY, targetLaneX, runY - radius),
      `L ${targetLaneX} ${target.y + radius}`,
      corner(targetLaneX, target.y, targetLaneX + radius, target.y),
      `L ${target.x} ${target.y}`
    ].join(" "),
    labelX: (sourceLaneX + targetLaneX) / 2,
    labelY: runY
  };
}

/**
 * 按拖动起点的选框宽高计算缩放。四角默认把位移投影到对角线，
 * 只有边中点拉伸过的形态才允许两个方向独立变化。
 */
export function resizeShape(start, handle, width, height, dx, dy) {
  const x = handle.includes("e") ? dx : handle.includes("w") ? -dx : 0;
  const y = handle.includes("s") ? dy : handle.includes("n") ? -dy : 0;
  const corner = handle.length === 2;
  const { scaleX, scaleY, freeResize } = start;

  if (corner && !freeResize) {
    const delta = (x * width + y * height) / (width * width + height * height);
    const factor = clamp(1 + delta, 0.15 / Math.min(scaleX, scaleY), 4 / Math.max(scaleX, scaleY));
    return { scaleX: Number((scaleX * factor).toFixed(3)), scaleY: Number((scaleY * factor).toFixed(3)) };
  }

  const nextX = x ? Number(clamp(scaleX * (1 + x / width), 0.15, 4).toFixed(3)) : scaleX;
  const nextY = y ? Number(clamp(scaleY * (1 + y / height), 0.15, 4).toFixed(3)) : scaleY;
  const stretched = !corner && (nextX !== scaleX || nextY !== scaleY);
  return { scaleX: nextX, scaleY: nextY, freeResize: nextX !== nextY && (stretched || !!freeResize) };
}

/** 围绕固定的对边或对角缩放，补偿渲染器绕自身轴心缩放产生的位置偏移。 */
export function resizePosition(start, scale, anchor) {
  const angle = start.rotationDeg * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // 在形态的局部坐标中算出固定点的偏移，再转回舞台坐标。
  const dx = anchor.x - start.pivotX - start.x;
  const dy = anchor.y - start.pivotY - start.y;
  const offsetX = (dx * cos + dy * sin) * (1 - scale.scaleX / start.scaleX);
  const offsetY = (dy * cos - dx * sin) * (1 - scale.scaleY / start.scaleY);
  return {
    x: Number((start.x + offsetX * cos - offsetY * sin).toFixed(2)),
    y: Number((start.y + offsetX * sin + offsetY * cos).toFixed(2))
  };
}
