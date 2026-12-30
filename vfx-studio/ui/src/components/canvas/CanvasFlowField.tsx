import React, { useCallback } from "react";
import { Background, BackgroundVariant, ConnectionLineType, MiniMap, ReactFlow, SelectionMode, useStore } from "@xyflow/react";
import type { ReactFlowProps } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM } from "@ui/utils/canvas-geometry.js";
import { resolveNodeTone } from "@ui/utils/canvas-nodes";
import { edgeTypes, nodeTypes } from "@ui/components/canvas/canvasFlowTypes";
import { disconnectWire } from "@ui/components/canvas/wireActions";
import type { CanvasEditor } from "@ui/hooks/useCanvasEditor";

/** Canvas height below which the mini map would collide with the tool rail, in pixels. */
const MINIMAP_MIN_CANVAS_HEIGHT = 520;

interface CanvasFlowFieldProps {
  editor: CanvasEditor;
  theme: "dark" | "light";
  edgesHidden: boolean;
  locked: boolean;
  miniMapVisible: boolean;
}

/** Tint of a node in the mini map, by node kind. */
const minimapNodeColor = (node: { type?: string }) => resolveNodeTone(node.type ?? "");

/**
 * The React Flow surface itself: nodes, wires, background, mini map and the gesture configuration.
 * @param props Editor state and view options
 * @returns Interactive node canvas
 */
export const CanvasFlowField: React.FC<CanvasFlowFieldProps> = ({ editor, theme, edgesHidden, locked, miniMapVisible }) => {
  const { graph, contextMenu } = editor;
  const { t } = useTranslation();
  const canvasHeight = useStore(state => state.height);

  // Clicking a wire disconnects it; the edge renderer stops propagation for its own cross button.
  const onEdgeClick = useCallback<NonNullable<ReactFlowProps["onEdgeClick"]>>((event, edge) => {
    event.preventDefault();
    event.stopPropagation();
    disconnectWire(edge.id);
  }, []);

  return (
    <ReactFlow
      className="vfx-flow"
      colorMode={theme}
      nodes={graph.nodes}
      edges={edgesHidden ? [] : graph.edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={graph.onNodesChange}
      onNodeDragStart={graph.onNodeDragStart}
      onNodeDragStop={graph.onNodeDragStop}
      onEdgeClick={onEdgeClick}
      onNodeContextMenu={contextMenu.onNodeContextMenu}
      onSelectionContextMenu={contextMenu.onSelectionContextMenu}
      onNodeMouseMove={editor.onNodeMouseMove}
      onNodeMouseLeave={editor.onNodeMouseLeave}
      onPaneClick={editor.onPaneClick}
      onPaneContextMenu={contextMenu.onPaneContextMenu}
      onDoubleClick={contextMenu.onPaneDoubleClick}
      onPaneMouseMove={editor.onPaneMouseMove}
      onPaneMouseLeave={editor.onPaneMouseLeave}
      onConnect={editor.onConnect}
      onConnectStart={editor.onConnectStart}
      onConnectEnd={editor.onConnectEnd}
      isValidConnection={editor.isValidConnection}
      connectionLineType={ConnectionLineType.Bezier}
      connectionRadius={40}
      selectionMode={SelectionMode.Partial}
      multiSelectionKeyCode={["Meta", "Control", "Shift"]}
      // Space plays the preview in this workbench, so panning keeps to dragging and the middle mouse button.
      panActivationKeyCode={null}
      zoomOnDoubleClick={false}
      // Deleting nodes stays with the workbench-wide shortcut so it shares its undo and toast handling.
      deleteKeyCode={null}
      nodesDraggable={!locked}
      minZoom={CANVAS_MIN_ZOOM}
      maxZoom={CANVAS_MAX_ZOOM}
      paneClickDistance={5}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="var(--bg-canvas-dot)" />
      {miniMapVisible && canvasHeight >= MINIMAP_MIN_CANVAS_HEIGHT && (
        <MiniMap className="vfx-minimap" position="bottom-left" ariaLabel={t("canvas.toolMinimap")} nodeColor={minimapNodeColor} pannable zoomable />
      )}
    </ReactFlow>
  );
};
