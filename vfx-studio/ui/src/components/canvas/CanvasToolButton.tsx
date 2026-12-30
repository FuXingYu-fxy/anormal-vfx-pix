import React from "react";

interface CanvasToolButtonProps {
  /** Accessible name and tooltip. */
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  /** Filled accent style for the primary action of a tool group. */
  accent?: boolean;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Round icon button shared by the canvas side tools and the bottom controls.
 * @param props Label, icon, state and click handler
 * @returns Icon button
 */
export const CanvasToolButton: React.FC<CanvasToolButtonProps> = ({ label, icon, active = false, accent = false, onClick }) => (
  <button
    type="button"
    className={`vfx-tool-btn ${active ? "is-active" : ""} ${accent ? "is-accent" : ""}`}
    title={label}
    aria-label={label}
    aria-pressed={active}
    onClick={onClick}
  >
    {icon}
  </button>
);
