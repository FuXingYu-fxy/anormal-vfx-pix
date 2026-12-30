import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { NodeLibrary } from "./NodeLibrary";
import { getHostBridge } from "@ui/bridge/index";
import { useStudioStore } from "@ui/store/studio-store";
import { clampDockMenuPosition } from "@ui/utils/left-dock-interactions.mjs";
import type { FsEntry } from "@host/bridge-types";

interface FileCtxMenu {
  x: number;
  y: number;
  target: FsEntry | null;
}

export const LeftResourceDock: React.FC = () => {
  const { t } = useTranslation();
  const leftDockOpen = useStudioStore(s => s.leftDockOpen);
  const resourcePanel = useStudioStore(s => s.resourcePanel);
  const workspaceMode = useStudioStore(s => s.workspaceMode);
  const entries = useStudioStore(s => s.entries);
  const templates = useStudioStore(s => s.templates);
  const activePath = useStudioStore(s => s.activePath);

  const openFile = useStudioStore(s => s.openFile);
  const createNewEffect = useStudioStore(s => s.createNewEffect);
  const createFolder = useStudioStore(s => s.createFolder);
  const renameEntry = useStudioStore(s => s.renameEntry);
  const duplicateFile = useStudioStore(s => s.duplicateFile);
  const deleteEntry = useStudioStore(s => s.deleteEntry);
  const moveEntry = useStudioStore(s => s.moveEntry);
  const refreshTree = useStudioStore(s => s.refreshTree);

  const showToast = useStudioStore(s => s.showToast);

  const [fileFilter, setFileFilter] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(["attack", "projectile", "status"]));
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<FileCtxMenu | null>(null);
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const dockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setCtxMenu(null);
    setNewMenuOpen(false);
  }, [resourcePanel, leftDockOpen]);

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("contextmenu", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close, true);
    };
  }, [ctxMenu]);

  const toggleFolder = (p: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const modeTemplates = useMemo(() => {
    return (templates || []).filter(tpl => {
      const pipe = tpl.pipeline || tpl.data?.pipeline || "pixel";
      return workspaceMode === "3d" ? pipe === "mc3d" : pipe !== "mc3d";
    });
  }, [templates, workspaceMode]);

  const handleFileContextMenu = (e: React.MouseEvent, target: FsEntry | null) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = dockRef.current?.getBoundingClientRect();
    if (!rect) return;
    const position = clampDockMenuPosition({ clientX: e.clientX, clientY: e.clientY, rect });
    setCtxMenu({ ...position, target });
  };

  const handleRenameEntry = async (entry: FsEntry) => {
    setCtxMenu(null);
    const next = window.prompt(t("dock.renamePrompt"), entry.name);
    if (!next?.trim() || next.trim() === entry.name) return;
    try {
      await renameEntry(entry.path, next.trim());
    } catch (err: any) {
      console.error("[dock] rename failed", err);
      showToast(t("dock.toastRenameFailed"));
    }
  };

  const handleDeleteEntry = async (entry: FsEntry) => {
    setCtxMenu(null);
    const ok = window.confirm(t("dock.confirmDeleteEntry", { name: entry.name }));
    if (!ok) return;
    try {
      await deleteEntry(entry.path);
    } catch (err: any) {
      console.error("[dock] delete failed", err);
      showToast(t("dock.toastDeleteFailed"));
    }
  };

  const renderTreeNodes = (items: FsEntry[], depth = 0) => {
    const q = fileFilter.trim().toLowerCase();
    return items.map(item => {
      if (item.type === "folder") {
        const isOpen = q ? true : expandedFolders.has(item.path);
        const isDropTarget = dragOverFolder === item.path;
        return (
          <React.Fragment key={item.path}>
            <div
              className={`v2-tree-row ${isDropTarget ? "drop-target" : ""}`}
              style={{ paddingLeft: 8 + depth * 14 }}
              draggable
              onDragStart={e => {
                e.dataTransfer.setData("application/vfx-fs-path", item.path);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={e => {
                if (e.dataTransfer.types.includes("application/vfx-fs-path")) {
                  e.preventDefault();
                  setDragOverFolder(item.path);
                }
              }}
              onDragLeave={() => setDragOverFolder(cur => (cur === item.path ? null : cur))}
              onDrop={e => {
                e.preventDefault();
                setDragOverFolder(null);
                const from = e.dataTransfer.getData("application/vfx-fs-path");
                if (from) moveEntry(from, item.path);
              }}
              onClick={() => toggleFolder(item.path)}
              onContextMenu={e => handleFileContextMenu(e, item)}
              title={t("dock.folderHint", { path: item.path })}
            >
              {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <Folder size={13} color="var(--text-3)" />
              <span className="v2-tree-label">{item.name}</span>
            </div>
            {isOpen && item.children && renderTreeNodes(item.children, depth + 1)}
          </React.Fragment>
        );
      }

      if (q && !`${item.name} ${item.path}`.toLowerCase().includes(q)) return null;
      const isActive = item.path === activePath;
      return (
        <div
          key={item.path}
          className={`v2-tree-row ${isActive ? "active" : ""}`}
          style={{ paddingLeft: 20 + depth * 14 }}
          draggable
          onDragStart={e => {
            e.dataTransfer.setData("application/vfx-fs-path", item.path);
            e.dataTransfer.effectAllowed = "move";
          }}
          onClick={() => openFile(item.path)}
          onContextMenu={e => handleFileContextMenu(e, item)}
          title={t("dock.fileHint", { path: item.path })}
        >
          <FileCode2 size={13} color={isActive ? "var(--accent-lime)" : "var(--text-3)"} />
          <span className="v2-tree-label">{item.name}</span>
        </div>
      );
    });
  };

  return (
    <aside ref={dockRef} className={`v2-left ${leftDockOpen ? "open" : "collapsed"}`} aria-hidden={!leftDockOpen}>
      {resourcePanel === "files" && (
        <>
          <div className="v2-dock-toolbar" style={{ position: "relative" }}>
            <input
              className="v2-input"
              placeholder={t("dock.searchProjects")}
              value={fileFilter}
              onChange={e => setFileFilter(e.target.value)}
            />
            <button
              className="v2-btn icon sm lime"
              title={t("dock.newEffectHint")}
              onClick={() => setNewMenuOpen(o => !o)}
            >
              <Plus size={13} />
            </button>
            <button className="v2-btn icon sm" title={t("dock.newFolderHint")} onClick={() => createFolder("")}>
              <FolderPlus size={13} />
            </button>
            <button className="v2-btn icon sm" title={t("dock.refreshHint")} onClick={() => refreshTree()}>
              <RefreshCw size={12} />
            </button>

            {newMenuOpen && (
              <div className="v2-pop-menu" style={{ right: 8, width: 210, maxHeight: 360, overflowY: "auto" }}>
                <div style={{ fontSize: 10.5, color: "var(--text-3)", padding: "4px 8px" }}>{t("dock.quickCreate")}</div>
                {(workspaceMode === "3d"
                  ? [
                      { preset: "mc3d_slash", label: t("dock.preset3dSlash") },
                      { preset: "mc3d_beam", label: t("dock.preset3dBeam") }
                    ]
                  : [
                      { preset: "curve", label: t("dock.presetCurve") },
                      { preset: "body", label: t("dock.presetBody") },
                      { preset: "projectile", label: t("dock.presetProjectile") },
                      { preset: "emitter", label: t("dock.presetEmitter") },
                      { preset: "blank", label: t("dock.presetBlank") }
                    ]
                ).map(opt => (
                  <button
                    key={opt.preset}
                    className="v2-pop-item"
                    onClick={() => {
                      setNewMenuOpen(false);
                      createNewEffect(opt.preset, "", opt.label);
                    }}
                  >
                    + {opt.label}
                  </button>
                ))}

                {modeTemplates.length > 0 && (
                  <>
                    <div className="v2-pop-sep" />
                    <div style={{ fontSize: 10.5, color: "var(--text-3)", padding: "4px 8px" }}>{t("dock.fromTemplates")}</div>
                    {modeTemplates.slice(0, 12).map(tpl => (
                      <button
                        key={tpl.id}
                        className="v2-pop-item"
                        onClick={async () => {
                          setNewMenuOpen(false);
                          const copy = structuredClone(tpl.data);
                          copy.id = `tpl_${Date.now().toString(36)}`;
                          const rel = `${(copy.name || tpl.id).replace(/[\\/:*?"<>|]/g, "_")}.vfx.json`;
                          await getHostBridge().writeFile(rel, copy);
                          await refreshTree();
                          await openFile(rel);
                        }}
                      >
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{tpl.name}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <div
            className={`v2-scroll ${dragOverFolder === "__root__" ? "drop-root-active" : ""}`}
            style={{ padding: "4px 0" }}
            onContextMenu={e => handleFileContextMenu(e, null)}
            onScroll={() => setCtxMenu(null)}
            onDragOver={e => {
              if (e.dataTransfer.types.includes("application/vfx-fs-path")) {
                e.preventDefault();
                setDragOverFolder("__root__");
              }
            }}
            onDragLeave={() => setDragOverFolder(cur => (cur === "__root__" ? null : cur))}
            onDrop={e => {
              e.preventDefault();
              setDragOverFolder(null);
              const from = e.dataTransfer.getData("application/vfx-fs-path");
              if (from) moveEntry(from, "");
            }}
          >
            {renderTreeNodes(entries)}
            {entries.length === 0 && (
              <div style={{ padding: 14, color: "var(--text-3)", fontSize: 11.5 }}>
                {t("dock.emptyProjects")}
              </div>
            )}
          </div>
        </>
      )}

      <NodeLibrary accordion />

      {/* ==================== File Tree Right-Click Context Menu ==================== */}
      {ctxMenu && (
        <div
          className="v2-ctx-menu v2-left-ctx-menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onPointerDown={e => e.stopPropagation()}
          onClick={e => e.stopPropagation()}
        >
          {ctxMenu.target === null && (
            <>
              <button
                className="v2-pop-item"
                onClick={() => {
                  setCtxMenu(null);
                  createNewEffect("blank", "", t("store.blankEffect"));
                }}
              >
                <Plus size={12} />
                <span>{t("dock.ctxNewBlank")}</span>
              </button>
              <button
                className="v2-pop-item"
                onClick={() => {
                  setCtxMenu(null);
                  createFolder("");
                }}
              >
                <FolderPlus size={12} />
                <span>{t("dock.ctxNewFolder")}</span>
              </button>
              <div className="v2-pop-sep" />
              <button
                className="v2-pop-item"
                onClick={() => {
                  setCtxMenu(null);
                  refreshTree();
                }}
              >
                <RefreshCw size={12} />
                <span>{t("dock.ctxRefresh")}</span>
              </button>
            </>
          )}

          {ctxMenu.target?.type === "folder" && (
            <>
              <button
                className="v2-pop-item"
                onClick={() => {
                  const p = ctxMenu.target!.path;
                  setCtxMenu(null);
                  createNewEffect("blank", p, t("store.newEffect"));
                }}
              >
                <Plus size={12} />
                <span>{t("dock.ctxNewEffectHere")}</span>
              </button>
              <button
                className="v2-pop-item"
                onClick={() => {
                  const p = ctxMenu.target!.path;
                  setCtxMenu(null);
                  createFolder(p);
                }}
              >
                <FolderPlus size={12} />
                <span>{t("dock.ctxNewSubfolder")}</span>
              </button>
              <div className="v2-pop-sep" />
              <button className="v2-pop-item" onClick={() => handleRenameEntry(ctxMenu.target!)}>
                <Pencil size={12} />
                <span>{t("dock.ctxRenameFolder")}</span>
              </button>
              <button className="v2-pop-item danger" onClick={() => handleDeleteEntry(ctxMenu.target!)}>
                <Trash2 size={12} />
                <span>{t("dock.ctxDeleteFolder")}</span>
              </button>
            </>
          )}

          {ctxMenu.target?.type === "file" && (
            <>
              <button
                className="v2-pop-item"
                onClick={() => {
                  const p = ctxMenu.target!.path;
                  setCtxMenu(null);
                  openFile(p);
                }}
              >
                <FileCode2 size={12} />
                <span>{t("dock.ctxOpenProject")}</span>
              </button>
              <button className="v2-pop-item" onClick={() => handleRenameEntry(ctxMenu.target!)}>
                <Pencil size={12} />
                <span>{t("common.rename")}</span>
              </button>
              <button
                className="v2-pop-item"
                onClick={() => {
                  const p = ctxMenu.target!.path;
                  setCtxMenu(null);
                  duplicateFile(p);
                }}
              >
                <Copy size={12} />
                <span>{t("dock.ctxDuplicate")}</span>
              </button>
              <button
                className="v2-pop-item"
                onClick={() => {
                  const p = ctxMenu.target!.path;
                  setCtxMenu(null);
                  navigator.clipboard?.writeText(p).catch(() => {});
                  showToast(t("dock.toastCopiedPath", { path: p }));
                }}
              >
                <Copy size={12} />
                <span>{t("dock.ctxCopyPath")}</span>
              </button>
              <div className="v2-pop-sep" />
              <button className="v2-pop-item danger" onClick={() => handleDeleteEntry(ctxMenu.target!)}>
                <Trash2 size={12} />
                <span>{t("common.delete")}</span>
              </button>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
