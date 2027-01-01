'use client';

// Asks what adding the first other person to a space made for someone means (ShareSpaceWarning.tsx), before the
// invitation is sent or the join link turned on. A space with anybody else in it, asked or let in by a link was asked
// about when they were, and any other team was made to be shared: neither asks.

import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react';
import { isMadeForPerson, type TeamDetails } from '../../data/teams';
import { useTeams } from '../context';
import { memberState } from '../rules';

const ShareSpaceWarning = lazy(() =>
  import('./ShareSpaceWarning').then((m) => ({ default: m.ShareSpaceWarning })),
);

export function useShareWarning(
  { team, members, inviteLink }: TeamDetails,
  own: boolean,
): { beforeAdding: () => Promise<boolean>; warning: ReactNode } {
  const open = members.filter((m) => ['joined', 'invited'].includes(memberState(m))).length;
  const { myTeams } = useTeams();
  const first = (own || isMadeForPerson(team, myTeams)) && open <= 1 && !inviteLink;
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const [asking, setAsking] = useState(false);
  const beforeAdding = useCallback(
    () =>
      first
        ? new Promise<boolean>((resolve) => {
            answer.current?.(false);
            answer.current = resolve;
            setAsking(true);
          })
        : Promise.resolve(true),
    [first],
  );
  const settle = (yes: boolean) => {
    setAsking(false);
    answer.current?.(yes);
    answer.current = null;
  };
  return {
    beforeAdding,
    warning: asking ? (
      <Suspense fallback={null}>
        <ShareSpaceWarning
          space={team.id}
          name={team.name}
          members={members}
          onCancel={() => settle(false)}
          onShare={() => settle(true)}
        />
      </Suspense>
    ) : null,
  };
}
