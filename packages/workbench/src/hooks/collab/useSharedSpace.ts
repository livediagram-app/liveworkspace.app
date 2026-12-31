'use client';

// The space of the open item while anyone else is in it (liveworkspace/docs/specs/003-accounts/own-space.md): what live
// cursors, presence, the Share words, mentions and the start screen's Sync switch go by. An item in a space of one is
// private and one in a space of several is shared, whichever space it is and whether or not the item names it.

import { useMemo } from 'react';
import { isSharedSpace, useSpacesHere } from '@liveworkspace/ui/own-space';
import { useEditorAiScope } from '../../components/ai/ai-source-scope';

type SpaceRef = { id: string; name: string };

/** The id of the space, or null while the reader is alone in it. `teamId`: the team the item names, which stands for
 *  somebody who reached it by a link. */
export function useSharedSpace(teamId: string | null | undefined): string | null {
  const here = useSpacesHere();
  const { spaceId, inSpace, ownSpace, signedIn } = useEditorAiScope();
  const named = teamId ?? null;
  if (!inSpace || !signedIn) return named;
  if (named !== null) return isSharedSpace(here, named) ? named : null;
  // The item names no space: it is in the reader's own, or in the My Work of somebody who let them in.
  return !ownSpace || isSharedSpace(here, null) ? spaceId : null;
}

/** The person's teams, and their own space once it is an ordinary one: everywhere people are found by their space. */
export function useSpacesWithOwn<T extends SpaceRef>(
  teams: readonly T[],
): readonly (T | SpaceRef)[] {
  const { own } = useSpacesHere();
  return useMemo(() => (own?.converted ? [own, ...teams] : teams), [own, teams]);
}
