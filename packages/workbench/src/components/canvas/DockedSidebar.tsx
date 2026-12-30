'use client';

// A sidebar docked down one side of the canvas (docs/specs/007-editor/pages-mode.md "Contents", livesites's site-editor.md
// "Joined to the corners"): opaque, flush against its side and down to the canvas's foot, its inner top corner
// rounded and a soft shadow on its inner edge. Joined, it rises to the canvas's top and its first `top` px are the
// corner card's row (the menu box at the left, the Share card at the right), drawn over it, so the two read as one
// surface. It slides in from its side as it docks, and simply appears under reduced motion.
//
// livedocuments' and livedesign's Contents (PageContentsSidebar) and livesites's Pages sidebar and right panel all draw
// through this, so the joined treatment is one piece, mirrored for the right.
import type { CSSProperties, ReactNode, Ref } from 'react';
import { toSurfacePx, uiScaleStyle } from '../../lib/ui-scale';
import { MenuJoinBand } from './menu-join';

export type DockedSidebarSide = 'left' | 'right';

const SIDE_CLASS: Record<DockedSidebarSide, string> = {
  left: 'rounded-tr-2xl border-r shadow-[4px_0_16px_-8px_rgb(15_23_42/0.12)] motion-safe:starting:-translate-x-3',
  right:
    'rounded-tl-2xl border-l shadow-[-4px_0_16px_-8px_rgb(15_23_42/0.12)] motion-safe:starting:translate-x-3',
};

/** The surface every docked sidebar shares: the classes a caller's own docked panel takes to match. */
export const DOCKED_SIDEBAR_SURFACE =
  'pointer-events-auto absolute bottom-0 z-[var(--z-panel)] flex cursor-default flex-col overflow-hidden border-t border-slate-200 bg-white motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:ease-out motion-safe:starting:opacity-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100';

export function DockedSidebar({
  side,
  label,
  top,
  width,
  scale,
  joined = false,
  sidebarRef,
  data,
  style,
  children,
  handle,
}: {
  side: DockedSidebarSide;
  // The landmark's name ("Contents", "Pages", "Design").
  label: string;
  // Where it starts, in screen px from the canvas's top: below the toolbar strip. Joined, its join band's height.
  top: number;
  // Its width in its own px (drawn at the panels' UI scale, so on screen it is `width * scale`).
  width: number;
  // The panels' UI scale, for its contents.
  scale: number;
  // Joined to the corner card above it: it rises to the top, the card's row its first band.
  joined?: boolean;
  sidebarRef?: Ref<HTMLElement>;
  // `data-*` attributes the chrome measures it by (`data-contents-sidebar`, `data-site-pages-sidebar`).
  data?: Record<`data-${string}`, string>;
  style?: CSSProperties;
  children: ReactNode;
  // The resize handle on its inner edge, where it has one.
  handle?: ReactNode;
}) {
  return (
    <aside
      ref={sidebarRef}
      aria-label={label}
      {...data}
      data-docked-sidebar={side}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      style={{
        ...uiScaleStyle(scale),
        [side]: 0,
        top: joined ? 0 : toSurfacePx(top, scale),
        width,
        ...style,
      }}
      className={`${DOCKED_SIDEBAR_SURFACE} ${SIDE_CLASS[side]}`}
    >
      {joined ? <MenuJoinBand height={toSurfacePx(top, scale)} /> : null}
      {children}
      {handle}
    </aside>
  );
}
