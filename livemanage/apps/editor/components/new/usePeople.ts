import { useEffect, useState } from 'react';
import type { TeamRef } from '@liveworkspace/explorer';
import { apiTeamMembers } from '@/lib/api/team-people';

/** Someone in one of the teams the account is in, to copy into a new file once. */
export type Teammate = { key: string; name: string; email: string; team: string };

/** Everyone in the account's teams but the account itself, by name. */
export function usePeople(
  accountId: string | null,
  teams: readonly TeamRef[],
): readonly Teammate[] {
  const [people, setPeople] = useState<readonly Teammate[]>([]);
  useEffect(() => {
    if (!accountId || teams.length === 0) return;
    let live = true;
    void Promise.allSettled(
      teams.map(async (team) =>
        (await apiTeamMembers(accountId, team.id))
          .filter((m) => m.status === 'joined' && m.userId && m.userId !== accountId)
          .map((m) => ({
            key: `${team.id} ${m.id}`,
            name: m.name || (m.email ?? '').split('@')[0] || '',
            email: m.email ?? '',
            team: team.name,
          })),
      ),
    ).then((read) => {
      if (!live) return;
      const all = read.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      setPeople(all.filter((p) => p.name).toSorted((a, b) => a.name.localeCompare(b.name)));
    });
    return () => {
      live = false;
    };
  }, [accountId, teams]);
  return people;
}

export const matching = (people: readonly Teammate[], typed: string, most = 6): Teammate[] => {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return people
    .filter((p) => words.every((word) => `${p.name} ${p.email}`.toLowerCase().includes(word)))
    .slice(0, most);
};
