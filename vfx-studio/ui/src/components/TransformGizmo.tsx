import React, { useCallback, useRef, useState } from "react";
import { resizePosition, resizeShape, type CanvasRect, type ResizeHandle } from "@ui/utils/canvas-geometry.js";
import { useTranslation } from "react-i18next";
import { clamp } from "@sdk/core/math.js";
import { normalizeTransform } from "@sdk/core/transform.js";
import { findNodeOrChild, useStudioStore } from "@ui/store/studio-store";
import type { LayerBounds } from "@ui/types/studio";

interface TransformGizmoProps {
  selectedNodeId: string | null;
  bounds: LayerBounds | null;
  vfxRect: { x: number; y: number; w: number; h: number };
  stagePx: number;
  stageW?: number;
  stageH?: number;
}

export const TransformGizmo: React.FC<TransformGizmoProps> = ({
  selectedNodeId,
  bounds,
  vfxRect,
  stagePx,
  stageW = 128,
  stageH = 128
}) => {
  const { t } = useTranslation();
  const registry = useStudioStore(s => s.registry);
  const [dragRect, setDragRect] = useState<CanvasRect | null>(null);
  const tabs = useStudioStore(s => s.tabs);
  const activePath = useStudioStore(s => s.activePath);
  const updateNodeTransform = useStudioStore(s => s.updateNodeTransform);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const activeTab = tabs.find(t => t.path === activePath);
  const targetId = selectedNodeId;
  const found = targetId && activeTab ? findNodeOrChild(activeTab.file.graph.nodes, targetId) : null;
  const node = found?.node || null;

  const isLayer = Boolean(
    node && ["body", "ribbon", "curve", "custom_shape", "projectile", "beam", "emitter", "composite"].includes(node.type)
  );

  // 主体素材在源画布上变换后居中，轴心需要换算到当前舞台。
  const body = node?.type === "body" ? registry.get("body", node.data.assetId) : null;
  const sourceW = node?.type === "body" ? body?.stageWidth || 128 : stageW;
  const sourceH = node?.type === "body" ? body?.stageHeight || 128 : stageH;
  const tf = node ? normalizeTransform(node.data?.transform, node.data, sourceW, sourceH) : null;

  // Map dynamic stageW x stageH VFX coordinate -> Gizmo SVG 320x320 coordinate
  const toStage = useCallback(
    (vx: number, vy: number) => ({
      x: vfxRect.x + (vx / Math.max(1, stageW)) * vfxRect.w,
      y: vfxRect.y + (vy / Math.max(1, stageH)) * vfxRect.h
    }),
    [vfxRect, stageW, stageH]
  );

  if (!isLayer || !node || !tf) return null;

  const b = bounds || {
    minX: clamp(stageW * 0.5 + tf.x - 24 * Math.abs(tf.scaleX), 4, stageW - 4),
    maxX: clamp(stageW * 0.5 + tf.x + 24 * Math.abs(tf.scaleX), 4, stageW - 4),
    minY: clamp(stageH * 0.5 + tf.y - 24 * Math.abs(tf.scaleY), 4, stageH - 4),
    maxY: clamp(stageH * 0.5 + tf.y + 24 * Math.abs(tf.scaleY), 4, stageH - 4)
  };

  const tl = dragRect ?? toStage(b.minX, b.minY);
  const br = toStage(b.maxX + 1, b.maxY + 1);
  const bw = dragRect?.width ?? Math.max(14, br.x - tl.x);
  const bh = dragRect?.height ?? Math.max(14, br.y - tl.y);
  const cx = tl.x + bw * 0.5;
  const cy = tl.y + bh * 0.5;
  // 贴近舞台上沿时将旋转手柄翻到框内，避免被裁掉。
  const rotationY = tl.y + (tl.y < 24 ? 18 : -18);
  const piv = bounds ? { x: cx, y: cy } : toStage(tf.pivotX + tf.x, tf.pivotY + tf.y);

  const startDrag = (kind: "move" | ResizeHandle | "rotate") =>
    (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const startTf = {
        ...tf,
        pivotX: tf.pivotX + (stageW - sourceW) / 2,
        pivotY: tf.pivotY + (stageH - sourceH) / 2,
        freeResize: node.data.transform?.freeResize
      };
      const pxPerVfxX = vfxRect.w / Math.max(1, stageW);
      const pxPerVfxY = vfxRect.h / Math.max(1, stageH);

      // 以按下时的选框为准，避免每帧重算像素边界引起累计漂移。
      const width = bw / pxPerVfxX;
      const height = bh / pxPerVfxY;
      const anchor = {
        x: b.minX + (kind.includes("w") ? width : kind.includes("e") ? 0 : width / 2),
        y: b.minY + (kind.includes("n") ? height : kind.includes("s") ? 0 : height / 2)
      };

      const fixed = toStage(anchor.x, anchor.y);
      const pivScreenX = rect.left + (piv.x / stagePx) * rect.width;
      const pivScreenY = rect.top + (piv.y / stagePx) * rect.height;
      const startAng = (Math.atan2(startY - pivScreenY, startX - pivScreenX) * 180) / Math.PI;

      /** 每帧只处理最后一次指针位置。 */
      const applyDrag = (ev: PointerEvent): void => {
        const dxScreen = ev.clientX - startX;
        const dyScreen = ev.clientY - startY;
        const dvx = (dxScreen / rect.width) * stagePx / Math.max(0.1, pxPerVfxX);
        const dvy = (dyScreen / rect.height) * stagePx / Math.max(0.1, pxPerVfxY);

        if (kind === "move") {
          updateNodeTransform(node.id, { x: Math.round(startTf.x + dvx), y: Math.round(startTf.y + dvy) }, false);
        } else if (kind === "rotate") {
          const curAng = (Math.atan2(ev.clientY - pivScreenY, ev.clientX - pivScreenX) * 180) / Math.PI;
          let nextRot = startTf.rotationDeg + (curAng - startAng);
          if (ev.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
          updateNodeTransform(node.id, { rotationDeg: Number(nextRot.toFixed(1)) }, false);
        } else {
          const scale = resizeShape(startTf, kind, width, height, dvx, dvy);
          // 拖动中按连续几何值显示手柄，松手后再对齐实际像素轮廓。
          const ratioX = scale.scaleX / startTf.scaleX;
          const ratioY = scale.scaleY / startTf.scaleY;
          setDragRect({
            x: fixed.x + (tl.x - fixed.x) * ratioX,
            y: fixed.y + (tl.y - fixed.y) * ratioY,
            width: bw * ratioX,
            height: bh * ratioY
          });
          updateNodeTransform(node.id, { ...scale, ...resizePosition(startTf, scale, anchor) }, false);
        }
      };

      let frameId = 0;
      let latest: PointerEvent | undefined;

      /** 合并高频移动，减少整份工程克隆和预览重绘。 */
      const onMove = (ev: PointerEvent): void => {
        latest = ev;
        if (frameId) return;
        frameId = requestAnimationFrame(() => {
          frameId = 0;
          applyDrag(latest!);
        });
      };

      /** 松手前补齐最后一次移动，单击手柄不写入工程。 */
      const onUp = (): void => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!latest) return;
        if (frameId) {
          cancelAnimationFrame(frameId);
          applyDrag(latest);
        }
        setDragRect(null);
        updateNodeTransform(node.id, {}, true);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };

  return (
    <svg ref={svgRef} className="v2-gizmo-svg" viewBox={`0 0 ${stagePx} ${stagePx}`}>
      {/* Move hit target inside selection box */}
      <rect
        x={tl.x}
        y={tl.y}
        width={bw}
        height={bh}
        fill="rgba(158, 255, 0, 0.03)"
        stroke="#9EFF00"
        strokeWidth={1.2}
        strokeDasharray="4 2.5"
        style={{ cursor: "move" }}
        onPointerDown={startDrag("move")}
      />

      {/* Rotation stem + knob */}
      <line x1={cx} y1={tl.y} x2={cx} y2={rotationY} stroke="#9EFF00" strokeWidth={1.2} />
      <circle
        cx={cx}
        cy={rotationY}
        r={5}
        fill="#191919"
        stroke="#9EFF00"
        strokeWidth={1.5}
        style={{ cursor: "grab" }}
        onPointerDown={startDrag("rotate")}
      >
        <title>{t("gizmo.rotateHint")}</title>
      </circle>

      {/* Non-uniform squash/stretch side handles */}
      {[
        { k: "n" as const, x: cx, y: tl.y, cur: "ns-resize" },
        { k: "s" as const, x: cx, y: tl.y + bh, cur: "ns-resize" },
        { k: "w" as const, x: tl.x, y: cy, cur: "ew-resize" },
        { k: "e" as const, x: tl.x + bw, y: cy, cur: "ew-resize" }
      ].map(h => (
        <rect
          key={h.k}
          x={h.x - 3.5}
          y={h.y - 3.5}
          width={7}
          height={7}
          rx={1.5}
          fill="#9EFF00"
          stroke="#191919"
          strokeWidth={1}
          style={{ cursor: h.cur }}
          onPointerDown={startDrag(h.k)}
        />
      ))}

      {/* Corner handles */}
      {[
        { k: "nw" as const, x: tl.x, y: tl.y, cur: "nwse-resize" },
        { k: "ne" as const, x: tl.x + bw, y: tl.y, cur: "nesw-resize" },
        { k: "sw" as const, x: tl.x, y: tl.y + bh, cur: "nesw-resize" },
        { k: "se" as const, x: tl.x + bw, y: tl.y + bh, cur: "nwse-resize" }
      ].map(h => (
        <rect
          key={h.k}
          x={h.x - 4}
          y={h.y - 4}
          width={8}
          height={8}
          fill="#191919"
          stroke="#9EFF00"
          strokeWidth={1.4}
          style={{ cursor: h.cur }}
          onPointerDown={startDrag(h.k)}
        />
      ))}

      {/* Pivot crosshair */}
      <g style={{ pointerEvents: "none" }} opacity={0.75}>
        <circle cx={piv.x} cy={piv.y} r={3} fill="none" stroke="#9EFF00" strokeWidth={1.1} />
        <line x1={piv.x - 5} y1={piv.y} x2={piv.x + 5} y2={piv.y} stroke="#9EFF00" strokeWidth={1} />
        <line x1={piv.x} y1={piv.y - 5} x2={piv.x} y2={piv.y + 5} stroke="#9EFF00" strokeWidth={1} />
      </g>
    </svg>
  );
};
