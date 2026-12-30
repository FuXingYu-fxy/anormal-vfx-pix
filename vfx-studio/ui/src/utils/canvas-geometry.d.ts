export interface CanvasRect {
  id?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasViewport extends CanvasPoint {
  zoom: number;
}

export interface AlignmentGuides {
  vertical?: number;
  horizontal?: number;
}

/** Edges of the canvas area that floating panels leave free, in pixels. */
export interface ViewportInset {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

export interface FitViewportOptions {
  /** Fraction of each free axis kept clear around the rectangle. */
  padding?: number;
  minZoom?: number;
  maxZoom?: number;
  /** Edges occupied by floating panels; the rectangle is fitted into the area they leave free. */
  inset?: ViewportInset;
}

export const ALIGN_SNAP_THRESHOLD: number;
export const CANVAS_MIN_ZOOM: number;
export const CANVAS_MAX_ZOOM: number;

export function resolveNodeAlignment(
  dragged: CanvasRect,
  references: CanvasRect[],
  threshold?: number
): { position: CanvasPoint; guides: AlignmentGuides } | null;
export function unionRects(rects: CanvasRect[]): CanvasRect | null;
export function insetCenter(inset: ViewportInset | undefined, viewWidth: number, viewHeight: number): CanvasPoint;
export function centerViewportOnRect(
  rect: CanvasRect,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  inset?: ViewportInset
): CanvasViewport;
export function fitViewportToRect(
  rect: CanvasRect,
  viewWidth: number,
  viewHeight: number,
  options?: FitViewportOptions
): CanvasViewport;

export function underpassWirePath(
  source: CanvasPoint,
  target: CanvasPoint
): { path: string; labelX: number; labelY: number };
