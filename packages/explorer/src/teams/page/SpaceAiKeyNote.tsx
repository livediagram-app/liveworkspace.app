'use client';

// Who can use a space's AI key, said before the first other person is added to it (liveworkspace/docs/specs/003-accounts/
// ai-keys.md "What adding a key says"): over Invite by Email while only one person is in the space, and in Share My
// Work?. Nothing for a space with no key, or one whose keys can't be read.

import { useEffect, useState } from 'react';
import { Callout } from '@liveworkspace/ui/callout';
import type { SpaceAiKeyCompany, TeamMember } from '../../data/teams';
import { useTeams } from '../context';
import { memberState } from '../rules';

export const spaceAiKeyWords = (company: SpaceAiKeyCompany): string =>
  `This space has an ${company} key. Everyone you add, and anyone who joins later, can use it in every app. ${company} bills the key’s owner for what they use.`;

/** The company of the space's key, asked for as it is shown; null while there is none to say. */
export function useSpaceAiKey(spaceId: string | null): SpaceAiKeyCompany | null {
  const { host } = useTeams();
  const [held, setHeld] = useState<{ of: string; company: SpaceAiKeyCompany | null } | null>(null);
  useEffect(() => {
    if (!spaceId) return;
    let live = true;
    void host?.spaceAiKey?.(spaceId).then((company) => {
      if (live) setHeld({ of: spaceId, company });
    });
    return () => {
      live = false;
    };
  }, [host, spaceId]);
  return held?.of === spaceId ? held.company : null;
}

/** The note over Invite by Email, for a space with one person in it and a key. */
export function SpaceAiKeyNote({
  spaceId,
  members,
}: {
  spaceId: string;
  members: readonly TeamMember[];
}) {
  const alone = members.filter((m) => memberState(m) === 'joined').length <= 1;
  const company = useSpaceAiKey(alone ? spaceId : null);
  if (!company) return null;
  return (
    <div data-space-ai-key="">
      <Callout tone="info" size="md">
        {spaceAiKeyWords(company)}
      </Callout>
    </div>
  );
}
