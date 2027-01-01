// Where New on a space's own page makes a file: the space's root (liveworkspace/docs/specs/003-accounts/ending-a-space.md
// "The default space"). A create that names no place goes to the reader's default space, so their own space's page names it
// whenever that is another: what is made on a page is on that page, and never where other people would see it.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import type { Placement } from '../types';
import { useTeams } from '../teams/context';
import { useExplorer } from './context';

/** The root of a space (null: the reader's own), as New is given it. */
export function useRootPlace(team: string | null): Placement {
  const { viewerId } = useExplorer();
  const { host, myTeams } = useTeams();
  const { own } = useSpacesHere();
  if (team !== null || !viewerId || !host) return { folderId: null, teamId: team };
  const id = own?.converted ? own.id : myWorkId(viewerId);
  // Not read yet, it could be anywhere: named.
  const set = myTeams ? myTeams.defaultSpace : { id: null, ask: true };
  const isDefault = !set?.ask && (set?.id ?? id) === id;
  return { folderId: null, teamId: isDefault ? null : id };
}
