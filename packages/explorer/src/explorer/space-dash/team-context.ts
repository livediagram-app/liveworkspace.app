'use client';

// The team a space's Dashboard is drawn for (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"):
// its members and the reader's role, from the team page's own read (TeamView), so the Dashboard's People and its
// Audit Log link cost no request of their own. Null on My Work, and on a team's page while accounts can't be asked.

import { createContext, useContext } from 'react';
import type { TeamDetails } from '../../data/teams';

export type DashTeam = {
  details: TeamDetails;
  /** Whether the reader runs the team: the Activity widget's Audit Log link is theirs alone. */
  admin: boolean;
};

export const DashTeamContext = createContext<DashTeam | null>(null);

export const useDashTeam = (): DashTeam | null => useContext(DashTeamContext);
