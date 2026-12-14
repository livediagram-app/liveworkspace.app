'use client';

// A space's page without a team's own header (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): its
// head (the space's disc, name and one line, then its Files, Assets and Trash tabs) and the open tab under it. My Work's
// and Offline's pages, and a team's while accounts can't be asked for its details. The head loads from its own chunk
// (lazy.ts), a block of its height standing in, so the open tab is drawn at once and never moves.

import type { ComponentProps, ReactNode } from 'react';
import { useExplorer } from '../context';
import { SpaceHead } from './lazy';
import { spaceTabIdOf } from './space';
import { SPACE_PANEL_CLASS } from './steady';

export function SpaceShell({
  children,
  ...head
}: ComponentProps<typeof SpaceHead> & { children: ReactNode }) {
  const { space, tab } = head;
  const { view } = useExplorer();
  const key = 'offline' in space ? 'offline' : (space.team ?? 'personal');
  return (
    <div className="flex flex-col gap-5" data-space-page={key}>
      <SpaceHead {...head} />
      {/* Keyed by the open tab, so the incoming one fades in (steady.ts); the head above never moves. */}
      <div
        key={spaceTabIdOf(tab, view)}
        role="tabpanel"
        aria-labelledby={spaceTabIdOf(tab, view)}
        id={`space-panel-${tab}`}
        className={SPACE_PANEL_CLASS}
      >
        {children}
      </div>
    </div>
  );
}
