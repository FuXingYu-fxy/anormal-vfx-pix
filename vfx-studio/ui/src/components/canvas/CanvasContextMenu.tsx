import React, { useLayoutEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCanvasMenuItems } from "@ui/hooks/useCanvasMenuItems.tsx";
import type { CanvasMenuContent, UseCanvasMenuItemsOptions } from "@ui/hooks/useCanvasMenuItems.tsx";
import type { ContextMenuItem, ContextMenuState } from "@ui/types/canvas";

/** Distance kept between a menu and the window edge. */
const VIEWPORT_MARGIN = 8;

interface CanvasContextMenuProps extends UseCanvasMenuItemsOptions {
  menu: ContextMenuState | null;
  onClose: () => void;
}

interface ContextMenuRowProps {
  item: ContextMenuItem;
  onClose: () => void;
}

/**
 * One menu row. Rows with children open a submenu on hover or with the right arrow key.
 * @param props Row item and the close handler of the owning menu
 * @returns Menu row, or a divider for separator items
 */
const ContextMenuRow: React.FC<ContextMenuRowProps> = ({ item, onClose }) => {
  const [open, setOpen] = useState(false);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const submenuRef = useRef<HTMLDivElement | null>(null);

  // Submenus open to the right of their row, or to the left when that would leave the window.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const submenu = submenuRef.current;
    if (!open || !row || !submenu) return;
    const rowRect = row.getBoundingClientRect();
    const submenuRect = submenu.getBoundingClientRect();
    const fitsRight = rowRect.right + submenuRect.width + VIEWPORT_MARGIN <= window.innerWidth;
    const left = fitsRight ? rowRect.right + 4 : rowRect.left - submenuRect.width - 4;
    const top = Math.max(VIEWPORT_MARGIN, Math.min(rowRect.top, window.innerHeight - submenuRect.height - VIEWPORT_MARGIN));
    submenu.style.left = `${Math.max(VIEWPORT_MARGIN, left) - rowRect.left}px`;
    submenu.style.top = `${top - rowRect.top}px`;
  }, [open]);

  if (item.separator) return <div className="vfx-canvas-menu-sep" role="separator" />;

  const click = () => {
    if (item.children) setOpen(true);
    else if (!item.disabled) item.onClick?.();
    if (!item.children) onClose();
  };

  return (
    <div
      ref={rowRef}
      className="vfx-canvas-menu-row"
      onMouseEnter={() => Boolean(item.children) && !item.disabled && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        role="menuitem"
        className={`vfx-canvas-menu-item ${item.danger ? "is-danger" : ""} ${item.children ? "has-submenu" : ""}`}
        disabled={item.disabled}
        aria-haspopup={item.children ? "menu" : undefined}
        aria-expanded={item.children ? open : undefined}
        onClick={click}
        onKeyDown={event => {
          if (item.children && event.key === "ArrowRight") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {item.icon && <span className="vfx-canvas-menu-icon">{item.icon}</span>}
        <span className="vfx-canvas-menu-label">{item.label}</span>
        {item.hint && <span className="vfx-canvas-menu-hint">{item.hint}</span>}
        {item.shortcut && <kbd className="vfx-canvas-menu-key">{item.shortcut}</kbd>}
        {item.children && <ChevronRight size={12} className="vfx-canvas-menu-arrow" />}
      </button>
      {item.children && open && (
        <div
          ref={submenuRef}
          role="menu"
          className="vfx-canvas-menu is-submenu"
          onKeyDown={event => {
            if (event.key === "Escape" || event.key === "ArrowLeft") {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
        >
          {item.children.map(child => (
            <ContextMenuRow key={child.key} item={child} onClose={onClose} />
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Canvas context menu: the blank-canvas menu, the node menu or the "create a connected node" menu,
 * depending on `menu`. It closes after an action runs, when clicked elsewhere or on Escape.
 * @param props Menu state, node actions and a close handler
 * @returns Positioned menu, or null when no menu is open
 */
export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({ menu, onClose, ...menuActions }) => {
  const content: CanvasMenuContent | null = useCanvasMenuItems(menu, menuActions);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // The menu is positioned at the pointer; keep it fully inside the window.
  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!menu || !element) return;
    const rect = element.getBoundingClientRect();
    element.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(menu.x, window.innerWidth - rect.width - VIEWPORT_MARGIN))}px`;
    element.style.top = `${Math.max(VIEWPORT_MARGIN, Math.min(menu.y, window.innerHeight - rect.height - VIEWPORT_MARGIN))}px`;
  }, [menu, content]);

  if (!menu || !content || !content.items.length) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      className="vfx-canvas-menu"
      style={{ left: menu.x, top: menu.y }}
      onContextMenu={event => event.preventDefault()}
    >
      {content.title && <div className="vfx-canvas-menu-title">{content.title}</div>}
      {content.items.map(item => (
        <ContextMenuRow key={item.key} item={item} onClose={onClose} />
      ))}
    </div>
  );
};
