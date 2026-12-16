'use client';

// A link on a space's Dashboard to the tab that holds a thing's detail (liveworkspace/docs/specs/004-index/one-explorer.md
// "A space's Dashboard"): a real anchor to the view's address, so a modified click opens a new tab, and the Explorer's
// own navigation otherwise. Each press is reported once, as `Home·Selected` with the Dashboard's token for its part.

import type { MouseEvent, ReactNode } from 'react';
import type { DashboardPick } from '../../types';
import { FOCUS_RING } from '../../ui/classes';
import { ChevronRightIcon } from '../../ui/icons';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';

/** Follows `view` in this tab unless the click asks for another; reports the pick. */
export function useDashFollow() {
  const { viewHref, navigate, onHome } = useExplorer();
  return (view: ExplorerView, pick: DashboardPick) => ({
    href: viewHref(view),
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      onHome?.('Selected', pick);
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      navigate(view);
    },
  });
}

// A 28px pill on every screen: on a touch screen its 44px press area reaches past it (`touch-target`), so the heading
// row never grows and the heading keeps its place 16px from the card's top (one-explorer.md, Work Tracker 1868).
const HEADING_LINK = `relative touch-target -mr-1.5 inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-md px-1.5 text-[12.5px] font-medium text-brand-700 transition duration-micro hover:bg-brand-50 hover:text-brand-800 dark:text-brand-300 dark:hover:bg-brand-400/10 dark:hover:text-brand-200 ${FOCUS_RING}`;

/** A card heading's link to its tab ("Files ›"). */
export function CardLink({ view, label }: { view: ExplorerView; label: string }) {
  const follow = useDashFollow();
  return (
    <a {...follow(view, 'Dashboard.Heading')} data-space-dash-link="" className={HEADING_LINK}>
      {label}
      <ChevronRightIcon size={14} />
    </a>
  );
}

/** A card heading's action, drawn as its link ("Share ›" on the editors' panel's This <Kind>). */
export function CardAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} data-space-dash-link="" className={HEADING_LINK}>
      {label}
      <ChevronRightIcon size={14} />
    </button>
  );
}

/** A whole row or tile that opens `view`. */
export function DashLink({
  view,
  pick,
  label,
  className,
  children,
}: {
  view: ExplorerView;
  pick: DashboardPick;
  label?: string;
  className: string;
  children: ReactNode;
}) {
  const follow = useDashFollow();
  return (
    <a {...follow(view, pick)} aria-label={label} className={`${className} ${FOCUS_RING}`}>
      {children}
    </a>
  );
}
