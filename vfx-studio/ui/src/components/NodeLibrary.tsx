import { useState, type ReactElement } from "react";
import { Box, Brush, ChevronDown, ChevronRight, Layers, Palette, Pencil, RotateCcw, Sparkles, Trash2, Wand2, Zap, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getHostBridge } from "@ui/bridge/index";
import { useStudioStore } from "@ui/store/studio-store";
import { LibraryCard } from "./LibraryCard";

/** 节点库分类的展开方式。 */
type NodeLibraryProps = {
  /** 开启后同时只允许展开一个分组，默认可展开多个。 */
  accordion?: boolean;
};

/** 节点库中用于展示和管理的素材。 */
type LibraryItem = {
  kind: string;
  id?: string;
  name: string;
  description?: string;
  colors?: string[];
  shape?: { curves: unknown[] };
  aiGenerated?: boolean;
  custom?: boolean;
};

/** 节点分类及其可选的新建操作。 */
type LibraryGroup = {
  id: string;
  icon: LucideIcon;
  color?: string;
  title: string;
  subtitle: string;
  items: LibraryItem[];
  list?: boolean;
  create?: { label: string; icon: LucideIcon; onClick: () => void; primary?: boolean };
};

/** 向 AI 输入框发送新建或编辑请求。 */
function openComposer(kind: string, item?: LibraryItem): void {
  const edit = item ? { editAsset: { kind, id: item.id }, label: item.name } : {};
  window.dispatchEvent(new CustomEvent("vfx-open-composer", { detail: { createMode: kind, ...edit } }));
}

/** 可编辑素材均有资产 ID。 */
type LibraryActionsProps = {
  /** 当前卡片。 */
  item: LibraryItem & { id: string };
};

/** 可管理素材的删除按钮及确认提示。 */
const deleteLabels: Record<string, [string, string]> = {
  body: ["dock.deleteAiAsset", "dock.confirmDeleteBody"],
  trait: ["dock.deleteAiTrait", "dock.confirmDeleteTrait"],
  element: ["dock.deleteAiElement", "dock.confirmDeleteElement"],
  palette: ["dock.deleteCustomPalette", "dock.confirmDeletePalette"],
  custom_shape: ["dock.deleteCustomShape", "dock.confirmDeleteShape"]
};

/** 仅可管理的素材展示相应的卡片操作。 */
function LibraryActions({ item }: LibraryActionsProps): ReactElement {
  const { t } = useTranslation();
  const { kind, id, name, aiGenerated } = item;
  const customShape = kind === "custom_shape";
  const customPalette = kind === "palette" && item.custom;
  const generated = aiGenerated && kind !== "palette";
  const [title, confirmText] = deleteLabels[kind];
  const canDelete = customShape || customPalette || generated;

  /** 内置素材只隐藏，自定义或生成的素材确认后删除。 */
  function remove(): void {
    const studio = useStudioStore.getState();
    if (!canDelete) {
      studio.hideCatalogNode(`${kind}:${id}`);
      return;
    }
    if (!window.confirm(t(confirmText, { name }))) return;
    if (customShape) studio.deleteCustomShape(id);
    else if (customPalette) studio.deleteCustomPalette(id);
    else studio.deleteGeneratedAsset(kind, id);
  }

  /** 将生成的主体保存到参考库。 */
  async function saveBody(): Promise<void> {
    const sourceCode = await getHostBridge().fetchGeneratedSource?.("body", id).catch(() => "");
    window.dispatchEvent(new CustomEvent("vfx-open-card-modal", {
      detail: { mode: "save", presetName: name, sourceCode, assetId: id, scope: "part" }
    }));
  }

  return (
    <>
      {generated && kind === "body" && (
        <button className="v2-btn icon sm" title={t("canvas.saveAsCard")} onClick={saveBody}>
          <Sparkles size={10} color="var(--accent-lime)" />
        </button>
      )}
      {generated && (kind === "trait" || kind === "element") && (
        <button className="v2-btn icon sm" title={t(kind === "trait" ? "dock.aiEditTraitTitle" : "dock.aiEditElementTitle")} onClick={() => openComposer(kind, item)}>
          <Pencil size={10} />
        </button>
      )}
      <button
        className={`v2-btn icon sm${customShape ? " danger" : ""}`}
        title={canDelete ? t(title) : t(kind === "body" ? "dock.hideFromLibrary" : "dock.hideGeneric")}
        onClick={remove}
      >
        <Trash2 size={10} />
      </button>
    </>
  );
}

/** 节点库，切换工程文件时保留搜索词和已展开的分类。 */
export function NodeLibrary({ accordion = false }: NodeLibraryProps): ReactElement | null {
  const { t } = useTranslation();
  const active = useStudioStore(s => s.resourcePanel === "nodes");
  const mode = useStudioStore(s => s.workspaceMode);
  const registry = useStudioStore(s => s.registry);
  const hiddenNodes = useStudioStore(s => s.hiddenNodes);
  const customShapes = useStudioStore(s => s.customShapes);
  const [filter, setFilter] = useState("");
  const [openGroups, setOpenGroups] = useState<string[]>(["shapes"]);
  if (!active) return null;

  const query = filter.trim().toLowerCase();
  const hidden = new Set(hiddenNodes);

  /** 搜索和计数使用相同的素材集合。 */
  function matches(item: LibraryItem): boolean {
    return !query || `${item.name} ${item.id ?? ""} ${item.description ?? ""}`.toLowerCase().includes(query);
  }

  /** 将注册表中的素材转换为卡片数据。 */
  function assets(kind: string): LibraryItem[] {
    const items: (LibraryItem & { stage?: string; tag?: string })[] = registry.list(kind);
    return items.filter(item => !hidden.has(`${kind}:${item.id}`) && matches(item)).map(item => ({
      ...item, kind,
      description: kind === "trait" && !item.description
        ? t("thumb.stage", { stage: item.stage || "post" })
        : kind.startsWith("mc_") ? item.tag || item.description : item.description
    }));
  }

  /** 手风琴模式下打开新分类时收起其余分类。 */
  function toggle(id: string, header: HTMLButtonElement): void {
    if (openGroups.includes(id)) {
      setOpenGroups(openGroups.filter(key => key !== id));
      return;
    }
    setOpenGroups(accordion ? [id] : [...openGroups, id]);
    // 上方长列表收起后，原滚动位置可能会把新标题移出视口。
    if (accordion) requestAnimationFrame(() => header.scrollIntoView({ block: "nearest" }));
  }

  const shapes: LibraryItem[] = [
    { kind: "ribbon", name: t("dock.shapeRibbon"), description: t("dock.shapeRibbonDesc") },
    { kind: "projectile", name: t("dock.shapeProjectile"), description: t("dock.shapeProjectileDesc") },
    { kind: "beam", name: t("dock.shapeBeam"), description: t("dock.shapeBeamDesc") },
    { kind: "emitter", name: t("dock.shapeEmitter"), description: t("dock.shapeEmitterDesc") },
    ...customShapes.map(shape => ({
      kind: "custom_shape", id: shape.id, name: shape.name, shape,
      description: t("dock.customCurvesInfo", { count: shape.curves.length })
    }))
  ].filter(matches);
  shapes.push(...assets("body"));
  const traits = assets("trait");
  const elements = assets("element");
  const palettes = assets("palette");
  const textures = assets("texture");
  const groups: LibraryGroup[] = [
    {
      id: "shapes", icon: Layers, title: t("dock.groupShapes"), items: shapes,
      subtitle: t("dock.groupShapesCount", { count: shapes.length }),
      create: { label: t("dock.customShapeBtn"), icon: Brush, primary: true, onClick: () => useStudioStore.getState().setSketchModalOpts({ mode: "create" }) }
    },
    {
      id: "traits", icon: Sparkles, color: "var(--port-trait)", title: t("dock.groupTraits"), items: traits, list: true,
      subtitle: t("dock.groupTraitsCount", { count: traits.length }),
      create: { label: t("dock.newTraitBtn"), icon: Sparkles, onClick: () => openComposer("trait") }
    },
    {
      id: "elements", icon: Zap, color: "var(--port-element)", title: t("dock.groupElements"), items: elements,
      subtitle: t("dock.groupElementsCount", { count: elements.length }),
      create: { label: t("dock.newElementBtn"), icon: Zap, onClick: () => openComposer("element") }
    },
    {
      id: "palettes", icon: Palette, color: "var(--port-palette)", title: t("dock.groupPalettes"), items: palettes,
      subtitle: t("dock.groupPalettesCount", { count: palettes.length }),
      create: { label: t("dock.newPaletteBtn"), icon: Palette, onClick: () => useStudioStore.getState().setPaletteModalOpen(true) }
    },
    {
      id: "textures", icon: Wand2, color: "var(--port-texture)", title: t("dock.groupTextures"), items: textures,
      subtitle: t("dock.countItems", { count: textures.length })
    }
  ];
  if (mode === "3d") {
    const items = [...assets("mc_shader"), ...assets("mc_postfx")];
    groups.push({
      id: "mc3d", icon: Box, color: "var(--port-shader)", title: t("dock.groupMc3d"), items, list: true,
      subtitle: t("dock.countItems", { count: items.length })
    });
  }

  return (
    <>
      <div className="v2-dock-toolbar">
        <input className="v2-input" placeholder={t("dock.searchNodes")} value={filter} onChange={event => setFilter(event.target.value)} />
      </div>
      <div className="v2-scroll">
        {groups.map(({ id, title, subtitle, color, icon: Icon, create, items, list }) => {
          const open = openGroups.includes(id);
          const Chevron = open ? ChevronDown : ChevronRight;
          return (
            <div className="v2-cat-group" key={id}>
              <button type="button" className="v2-cat-head" aria-expanded={open} onClick={event => toggle(id, event.currentTarget)}>
                <span className="v2-badge-box" style={{ color }}><Icon size={14} /></span>
                <span className="v2-cat-text">
                  <strong>{title}</strong>
                  <small>{subtitle}</small>
                </span>
                <Chevron size={14} />
              </button>
              {open && (
                <div className={list ? "v2-cat-items" : "v2-cat-items v2-lib-grid"}>
                  {create && (
                    <button type="button" className={create.primary ? "v2-btn lime" : "v2-btn"} onClick={create.onClick}>
                      <create.icon size={13} color={color} />
                      {create.label}
                    </button>
                  )}
                  {items.map(item => (
                    <LibraryCard key={`${item.kind}:${item.id ?? ""}`} kind={item.kind} assetId={item.id} name={item.name}
                      description={item.description} shape={item.shape} colors={item.colors}>
                      {item.id && deleteLabels[item.kind] && <LibraryActions item={{ ...item, id: item.id }} />}
                    </LibraryCard>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {hiddenNodes.length > 0 && (
          <div className="v2-cat-restore">
            <button className="v2-btn sm" onClick={() => useStudioStore.getState().restoreCatalogNodes()}>
              <RotateCcw size={11} />
              {t("dock.restoreHidden", { count: hiddenNodes.length })}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
