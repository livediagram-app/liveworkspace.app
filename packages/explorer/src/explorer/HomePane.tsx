'use client';

// Home (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard"): under the hero, the dashboard
// (HomeDashboard): Continue and Pinned, then the movable widgets. A first run shows the host's starting points in its
// place (HomeWelcome). With the hero hidden, Home takes the ordinary page header.

import type { ReactNode } from 'react';
import { useExplorer } from './context';
import { PaneHeader } from './PaneHeader';
import { HomeDashboard } from './home/HomeDashboard';
import { useFirstRun } from '../welcome/context';
import { HomeWelcome } from '../welcome/HomeWelcome';

// `card`: the host's card above everything else on Home (liveworkspace.app's Finish setting up).
export function HomePane({ hero, card = null }: { hero: boolean; card?: ReactNode }) {
  const { onCreate } = useExplorer();
  const { firstRun } = useFirstRun();
  const header = hero ? null : (
    <PaneHeader title="Home" onCreateItem={() => onCreate({ folderId: null, teamId: null })} />
  );

  // A first run (the host's welcome, and nothing the person can open yet): starting points in place of the lists.
  if (firstRun)
    return (
      <div data-explorer-view="home">
        {header}
        {card}
        <HomeWelcome withSearch={!hero} />
      </div>
    );

  return (
    <div data-explorer-view="home">
      {header}
      {card}
      <HomeDashboard />
    </div>
  );
}
