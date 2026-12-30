import { memo, type DragEvent, type ReactElement, type ReactNode } from "react";
import { Flame, Orbit, Skull, Snowflake, Sparkles, Sun, Zap, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { createVfxFile, makeDefaultBeamNode, makeDefaultEmitterNode, makeDefaultProjectileNode, makeDefaultRibbonNode } from "@sdk/core/vfx-file.js";
import { useStudioStore } from "@ui/store/studio-store";
import type { VfxFile, VfxNode } from "@ui/types/studio";
import { VfxNodeThumb } from "./canvas/VfxNodeThumb";

/** 节点库卡片与预览使用的资产信息。 */
type LibraryCardProps = {
  /** 节点类型 */
  kind: string;
  /** 参数化形态无需资产 ID */
  assetId?: string | null;
  /** 显示名称 */
  name: string;
  /** 悬停说明 */
  description?: string;
  /** 自定义形态数据 */
  shape?: VfxNode["data"];
  /** 色板色阶 */
  colors?: string[];
  /** 资产管理操作 */
  children?: ReactNode;
};

// 画布已有落点预览，复用透明图片隐藏浏览器默认的卡片拖影。
const transparentDragImage = new Image();
transparentDragImage.src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/>";

const shapeFactories: Record<string, () => VfxNode> = {
  ribbon: makeDefaultRibbonNode,
  projectile: makeDefaultProjectileNode,
  beam: makeDefaultBeamNode,
  emitter: makeDefaultEmitterNode
};

const elementIcons: Record<string, [LucideIcon, string]> = {
  fire: [Flame, "#ff8850"],
  ice: [Snowflake, "#84dbff"],
  thunder: [Zap, "#ffe060"],
  venom: [Skull, "#9cde69"],
  void: [Orbit, "#be99ff"],
  holy: [Sun, "#fff0b0"]
};

/** 独立预览默认形态，避免搜索或画布编辑触发重复编译。 */
const LibraryPreview = memo(function LibraryPreview({ kind, assetId, shape, colors }: LibraryCardProps): ReactElement {
  const registry = useStudioStore(s => s.registry);
  if (kind === "element") {
    const [Icon, color] = elementIcons[assetId ?? ""] ?? [Sparkles, "var(--port-element)"];
    return <Icon size={36} strokeWidth={1.8} color={color} />;
  }
  if (kind === "palette") {
    return <div className="vfx-thumb-swatches">{colors?.map((color, index) => (
      <span key={index} style={{ background: color }} />
    ))}</div>;
  }

  const node = shapeFactories[kind]?.() ?? {
    id: "preview", type: kind, x: 0, y: 0, data: shape ?? { assetId }
  };
  const file = createVfxFile("blank") as VfxFile;
  // 由形态自身时长确定取帧位置，避免短促爆发被空工程的默认时长拉到尾帧。
  if (kind === "body" || kind === "custom_shape") file.playback.frames = 1;
  file.graph.nodes.push(node);
  return <VfxNodeThumb fitContent node={node} thumbFile={file} registry={registry} />;
});

/** 统一节点库的拖拽和双击添加，管理按钮独立于添加操作。 */
export function LibraryCard({ children, ...props }: LibraryCardProps): ReactElement {
  const { kind, assetId = null, name, description } = props;
  const { t } = useTranslation();
  const spawnNode = useStudioStore(s => s.spawnNode);
  const showToast = useStudioStore(s => s.showToast);
  const textOnly = kind === "trait" || kind === "mc_shader" || kind === "mc_postfx";

  /** 沿用画布接收的资产格式。 */
  function startDrag(event: DragEvent<HTMLDivElement>): void {
    event.dataTransfer.setData("application/vfx-asset", JSON.stringify({ kind, assetId }));
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setDragImage(transparentDragImage, 0, 0);
  }

  /** 在画布自动选位。 */
  function addNode(): void {
    if (spawnNode(kind, assetId)) showToast(t("dock.toastAddedToCanvas"));
  }

  return (
    <div className="v2-lib-card" draggable title={description || name} onDragStart={startDrag} onDoubleClick={addNode}>
      {!textOnly && <div className="v2-lib-preview"><LibraryPreview {...props} /></div>}
      <strong>{name}</strong>
      {textOnly && description && <small>{description}</small>}
      {children && <div className="v2-lib-actions" onDoubleClick={event => event.stopPropagation()}>{children}</div>}
    </div>
  );
}
