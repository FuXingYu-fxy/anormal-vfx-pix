import React from "react";
import { Box, Folder, Settings, Sparkles, Swords, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStudioStore } from "@ui/store/studio-store";

/** 主导航，工程文件和节点库共享画布。 */
export function ActivityRail(): React.ReactElement {
  const { t } = useTranslation();
  const activeSection = useStudioStore(s => s.activeSection);
  const setActiveSection = useStudioStore(s => s.setActiveSection);

  const resourcePanel = useStudioStore(s => s.resourcePanel);
  const openResourcePanel = useStudioStore(s => s.openResourcePanel);
  const activeItem = activeSection === "workbench" ? resourcePanel : activeSection;

  const items = [
    { id: "files", label: t("nav.files"), shortLabel: t("nav.filesShort"), icon: <Folder size={18} /> },
    { id: "nodes", label: t("nav.nodes"), shortLabel: t("nav.nodesShort"), icon: <Workflow size={18} /> },
    { id: "slashfx", label: t("nav.slashfx"), shortLabel: t("nav.slashfxShort"), icon: <Swords size={18} /> },
    { id: "gallery", label: t("nav.gallery"), shortLabel: t("nav.galleryShort"), icon: <Sparkles size={18} /> }
  ] as const;

  return (
    <nav className="v2-rail" aria-label={t("nav.ariaMain")}>
      <div className="v2-rail-brand" title="Anormal VFX Studio">
        <span className="v2-brand-mark" style={{ width: 28, height: 28 }}>
          <Box size={15} strokeWidth={2.4} />
        </span>
      </div>

      <div className="v2-rail-top">
        {items.map(it => (
          <button
            key={it.id}
            type="button"
            className={`v2-rail-btn ${activeItem === it.id ? "active" : ""}`}
            onClick={() => {
              if (it.id === "files" || it.id === "nodes") openResourcePanel(it.id);
              else setActiveSection(it.id);
            }}
            title={it.label}
          >
            {it.icon}
            <span className="v2-rail-lbl">{it.shortLabel}</span>
          </button>
        ))}
      </div>

      <div className="v2-rail-bottom">
        <button
          type="button"
          className={`v2-rail-btn ${activeSection === "settings" ? "active" : ""}`}
          onClick={() => setActiveSection("settings")}
          title={t("nav.settingsTitle")}
        >
          <Settings size={18} />
          <span className="v2-rail-lbl">{t("nav.settings")}</span>
        </button>
      </div>
    </nav>
  );
}
