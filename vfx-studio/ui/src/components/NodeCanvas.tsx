import React, { useRef } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { useStudioStore } from "@ui/store/studio-store";
import { useCanvasEditor } from "@ui/hooks/useCanvasEditor";
import { CanvasAlignmentGuides } from "@ui/components/canvas/CanvasAlignmentGuides";
import { CanvasContextMenu } from "@ui/components/canvas/CanvasContextMenu";
import { CanvasControls } from "@ui/components/canvas/CanvasControls";
import { CanvasEmptyHint } from "@ui/components/canvas/CanvasEmptyHint";
import { CanvasFlowField } from "@ui/components/canvas/CanvasFlowField";
import { CanvasSelectionBar } from "@ui/components/canvas/CanvasSelectionBar";
import { CanvasShortcutModal } from "@ui/components/canvas/CanvasShortcutModal";
import { CanvasSideTools } from "@ui/components/canvas/CanvasSideTools";

/**
 * Node canvas and the floating tools around it: the side tool rail, the bottom controls, the
 * selection actions, context menus and the canvas empty state.
 * @param props Floating panels rendered above the canvas, such as the AI composer
 * @returns Canvas host
 */
const NodeCanvasEditor: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const theme = useStudioStore(s => s.studioSettings.theme);
  const leftDockOpen = useStudioStore(s => s.leftDockOpen);
  const composerOpen = useStudioStore(s => s.composerOpen);
  const aiBusy = useStudioStore(s => s.aiBusy);
  const toggleLeftDock = useStudioStore(s => s.toggleLeftDock);
  const toggleComposer = useStudioStore(s => s.toggleComposer);
  const autoLayoutNodes = useStudioStore(s => s.autoLayoutNodes);
  const mergeSelectedIntoComposite = useStudioStore(s => s.mergeSelectedIntoComposite);
  const removeSelectedNodes = useStudioStore(s => s.removeSelectedNodes);

  const editor = useCanvasEditor(hostRef);
  const { menu, close: closeMenu } = editor.contextMenu;
  const { dropPoint } = editor.dragDrop;

  return (
    <div
      ref={hostRef}
      className={`vfx-canvas ${composerOpen ? "is-composer-open" : ""}`}
      onDragEnter={editor.dragDrop.onDragEnter}
      onDragOver={editor.dragDrop.onDragOver}
      onDragLeave={editor.dragDrop.onDragLeave}
      onDrop={editor.dragDrop.onDrop}
    >
      <CanvasFlowField editor={editor} theme={theme} edgesHidden={editor.edgesHidden} locked={editor.locked} miniMapVisible={editor.miniMapVisible} />
      <CanvasAlignmentGuides guides={editor.graph.guides} />

      <CanvasSideTools
        libraryOpen={leftDockOpen}
        onToggleLibrary={toggleLeftDock}
        aiOpen={composerOpen}
        aiBusy={aiBusy}
        onToggleAi={toggleComposer}
        onAdd={editor.openAddMenuAtButton}
        onAutoLayout={autoLayoutNodes}
      />
      <CanvasControls
        miniMapVisible={editor.miniMapVisible}
        onToggleMiniMap={editor.onToggleMiniMap}
        edgesHidden={editor.edgesHidden}
        onToggleEdges={editor.onToggleEdges}
        snapEnabled={editor.snapEnabled}
        onToggleSnap={editor.onToggleSnap}
        locked={editor.locked}
        onToggleLock={editor.onToggleLock}
        onFit={editor.viewport.fitAll}
        onHelp={editor.onToggleHelp}
      />
      <CanvasSelectionBar
        count={editor.selectedCount}
        canMerge={editor.canMergeSelection}
        onMerge={() => mergeSelectedIntoComposite()}
        onDelete={removeSelectedNodes}
      />
      {editor.graph.nodes.length === 0 && <CanvasEmptyHint />}

      {children}

      {dropPoint && (
        <div className="vfx-drop-preview" style={{ left: dropPoint.x, top: dropPoint.y }}>
          <span>{t("canvas.dropHint")}</span>
        </div>
      )}
      {editor.denyTip && (
        <div className="vfx-deny-tip" style={{ left: editor.denyTip.clientX, top: editor.denyTip.clientY }}>
          {t("canvas.connectDenied")}
        </div>
      )}
      <CanvasContextMenu
        menu={menu}
        onClose={closeMenu}
        createNode={editor.createNode}
        copy={editor.clipboard.copy}
        paste={() => editor.clipboard.paste()}
        hasClipboard={editor.clipboard.hasContent}
      />
      <CanvasShortcutModal open={editor.helpOpen} onClose={editor.onToggleHelp} />
    </div>
  );
};

/**
 * Node canvas of the workbench, built on React Flow.
 * @param props Floating panels rendered above the canvas, such as the AI composer
 * @returns Canvas with its provider
 */
export const NodeCanvas: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <ReactFlowProvider>
    <NodeCanvasEditor>{children}</NodeCanvasEditor>
  </ReactFlowProvider>
);
