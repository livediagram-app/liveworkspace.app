'use client';

// What a team's view needs before its page (./page/TeamView.tsx) loads: the team's members, read when it opens, its
// headline and a name's initials. Kept out of the page's module so the page, its dialogs and menus load only when a
// team view draws (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits").

import { useCallback, useEffect, useState } from 'react';
import { isAbort } from '../data/errors';
import type { TeamDetails } from '../data/teams';
import { useTeams } from './context';
import { memberState } from './rules';

export type TeamLoad =
  | { state: 'loading' }
  | { state: 'found'; details: TeamDetails }
  | { state: 'gone' }
  // Accounts could not be asked (no host, or it failed): the team's library still shows, without its card.
  | { state: 'unknown' };

// The last details read of each team, per host, for the page's life: a team's page drawn again (its Files and Trash
// are drawn by another pane than its Dashboard, so a switch between them draws the page anew) shows them at once while
// they are read again, never its loading skeleton in place of its header and tabs (Work Tracker 1719).
const lastRead = new WeakMap<object, Map<string, TeamDetails>>();

const keptOf = (host: object | null | undefined, teamId: string): TeamLoad | null => {
  const kept = host ? lastRead.get(host)?.get(teamId) : undefined;
  return kept ? { state: 'found', details: kept } : null;
};

/** A team's members, read when it opens (and on `reload`), the last read shown meanwhile. `null` asks nothing (My Work,
 *  while it is only its owner's). */
export function useTeamDetails(teamId: string | null) {
  const { host } = useTeams();
  const [load, setLoad] = useState<{ teamId: string | null; load: TeamLoad }>(() => ({
    teamId,
    load: (teamId ? keptOf(host, teamId) : null) ?? {
      state: host && teamId ? 'loading' : 'unknown',
    },
  }));
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    // No host: nothing to ask, and the team shows as unknown (below).
    if (!host || !teamId) return;
    const controller = new AbortController();
    host.team(teamId, controller.signal).then(
      (details) => {
        let kept = lastRead.get(host);
        if (!kept) lastRead.set(host, (kept = new Map<string, TeamDetails>()));
        if (details) kept.set(teamId, details);
        else kept.delete(teamId);
        setLoad({ teamId, load: details ? { state: 'found', details } : { state: 'gone' } });
      },
      (e: unknown) => {
        // The page already up stays when reading it again fails, rather than losing its tabs to a passing error.
        if (!isAbort(e))
          setLoad((was) =>
            was.teamId === teamId && was.load.state === 'found'
              ? was
              : { teamId, load: { state: 'unknown' } },
          );
      },
    );
    return () => controller.abort();
  }, [host, teamId, epoch]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  const current: TeamLoad =
    !host || !teamId
      ? { state: 'unknown' }
      : load.teamId === teamId
        ? load.load
        : (keptOf(host, teamId) ?? { state: 'loading' });
  return [current, reload] as const;
}

/** "3 members · 1 invited · You’re an admin": the headline after the organisation. */
export function teamFacts(details: TeamDetails): string[] {
  const joined = details.members.filter((m) => m.status === 'joined').length;
  const invited = details.members.filter((m) => memberState(m) === 'invited').length;
  return [
    `${joined} ${joined === 1 ? 'member' : 'members'}`,
    invited ? `${invited} invited` : null,
    details.team.myRole === 'admin' ? 'You’re an admin' : null,
  ].filter((part): part is string => part !== null);
}

/** "Northwind · 3 members · 1 invited · You’re an admin". */
export function teamHeadline(details: TeamDetails): string {
  return [details.team.organisation, ...teamFacts(details)].filter(Boolean).join(' · ');
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  // Code points, so a team named "🚀 Launch" shows its rocket, not half of it.
  const first = (word: string | undefined) => (word ? Array.from(word)[0]! : '');
  return (first(parts[0]) + (parts.length > 1 ? first(parts.at(-1)) : '')).toUpperCase() || '?';
}
