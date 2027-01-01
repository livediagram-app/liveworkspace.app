'use client';

// Home (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard"): under the hero, the dashboard
// (HomeDashboard): Continue and Pinned, then the movable widgets. A first run shows the host's starting points in its
// place (HomeWelcome). With the hero hidden, Home takes the ordinary page header.

import type { ReactNode } from 'react';
import { FileDropPane } from '../files/FileDrop';
import { useExplorer } from './context';
import { createAt } from './NewChoices';
import { PaneHeader } from './PaneHeader';
import { HomeDashboard } from './home/HomeDashboard';
import { useFirstRun } from '../welcome/context';
import { HomeWelcome } from '../welcome/HomeWelcome';

const HOME_PLACE = { folderId: null, teamId: null };

// `card`: the host's card above everything else on Home (liveworkspace.app's Finish setting up).
export function HomePane({ hero, card = null }: { hero: boolean; card?: ReactNode }) {
  const { onCreate } = useExplorer();
  const { firstRun } = useFirstRun();
  const header = hero ? null : (
    // The chosen app's kind where Create offers every app's (in no app it once made the default app's whatever was picked).
    <PaneHeader title="Home" onCreateItem={createAt(onCreate, HOME_PLACE)} uploadTo={HOME_PLACE} />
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
      <FileDropPane place={HOME_PLACE}>
        <HomeDashboard />
      </FileDropPane>
    </div>
  );
}
