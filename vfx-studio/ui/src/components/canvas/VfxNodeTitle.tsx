import React, { useCallback, useEffect, useRef, useState } from "react";
import { EyeOff } from "lucide-react";
import { useStudioStore } from "@ui/store/studio-store";
import { resolveNodeKind, resolveNodeTone } from "@ui/utils/canvas-nodes";
import type { VfxNode } from "@ui/types/studio";

/** Window event that asks a node to switch its title into rename mode; sent by the context menu. */
export const RENAME_NODE_EVENT = "vfx-rename-node";

/**
 * Asks the node with the given id to start renaming its title.
 * @param nodeId Id of the node to rename
 */
export function requestNodeRename(nodeId: string): void {
  window.dispatchEvent(new CustomEvent(RENAME_NODE_EVENT, { detail: { id: nodeId } }));
}

interface VfxNodeTitleProps {
  node: VfxNode;
  title: string;
}

/**
 * Compact one-line title floating above a node card: a kind-colored dot, the name and the kind.
 * Double-clicking the name renames the node in place.
 * @param props Graph node and its resolved title
 * @returns Title row
 */
export const VfxNodeTitle: React.FC<VfxNodeTitleProps> = ({ node, title }) => {
  const renameNode = useStudioStore(s => s.renameNode);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const composingRef = useRef(false);

  const startEditing = useCallback(() => {
    setDraft(title);
    setEditing(true);
  }, [title]);

  useEffect(() => {
    const onRequest = (event: Event) => {
      if ((event as CustomEvent).detail?.id === node.id) startEditing();
    };
    window.addEventListener(RENAME_NODE_EVENT, onRequest);
    return () => window.removeEventListener(RENAME_NODE_EVENT, onRequest);
  }, [node.id, startEditing]);

  const finishEditing = (save: boolean) => {
    setEditing(false);
    const next = draft.trim();
    if (save && next && next !== title) renameNode(node.id, next);
  };

  return (
    <div className={`vfx-node-title ${editing ? "is-editing" : ""}`}>
      <span className="vfx-node-title-dot" style={{ background: resolveNodeTone(node.type) }} />
      {editing ? (
        <input
          className="vfx-node-rename nodrag nowheel nopan"
          autoFocus
          value={draft}
          spellCheck={false}
          onChange={event => setDraft(event.target.value)}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onBlur={() => finishEditing(!composingRef.current)}
          onPointerDown={event => event.stopPropagation()}
          onClick={event => event.stopPropagation()}
          onDoubleClick={event => event.stopPropagation()}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              finishEditing(true);
            } else if (event.key === "Escape") {
              event.preventDefault();
              finishEditing(false);
            }
          }}
        />
      ) : (
        <>
          <span
            className="vfx-node-title-text"
            title={title}
            onDoubleClick={event => {
              event.preventDefault();
              event.stopPropagation();
              startEditing();
            }}
          >
            {title}
          </span>
          <span className="vfx-node-title-kind">{resolveNodeKind(node)}</span>
          {node.bypass && <EyeOff size={11} className="vfx-node-title-hidden" />}
        </>
      )}
    </div>
  );
};
