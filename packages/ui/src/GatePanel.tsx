// The soft rounded panel a tool's gate sits in (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Always
// there"): Sign In or Sync, its glyph, title, line and button, in the Tools categories' tint, inset from the tool's
// edges, so every gate reads as one box. The gate keeps its own padding and centring inside it.
import type { ReactNode } from 'react';

export const GATE_PANEL_CLASS = 'mx-3 my-3 rounded-[18px] bg-slate-50 dark:bg-white/[0.03]';

export function GatePanel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-gate-panel="" className={`${GATE_PANEL_CLASS} ${className}`}>
      {children}
    </div>
  );
}
