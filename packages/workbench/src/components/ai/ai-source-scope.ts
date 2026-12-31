'use client';

// What an editor tells every AI feature's source line (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source
// line (AiSource)"): which space its item is in and whether the person is signed in, and the bearer door the line
// reads the account's keys through. Its own small module, so an editor's first load carries this and none of the line
// (WorkbenchAiSource.tsx, loaded with the dialog that shows it).

import { useEffect, useSyncExternalStore } from 'react';
import { itemSpaceId } from '@liveworkspace/api-schema/my-work';
import { useSpacesHere, type SpacesHere } from '@liveworkspace/ui/own-space';
import { watchAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import type { AiKeysAnswer } from '@liveworkspace/settings-ui/ai-source';
import { accountDoor, useSpacesRead } from './spaces-read';

export { accountDoor };

export type AiSourceScope = {
  // The item's team, for its No AI switch; null for an item in no team, or before one exists.
  teamId: string | null;
  // The space the item is in, for its key: its team, or its owner's My Work; null for a guest's item, or before one exists.
  spaceId: string | null;
  // A signed-in account (a guest sees no line: the features are for accounts).
  signedIn: boolean;
  // The person is in the item's space: they opened it without a link.
  inSpace: boolean;
  // And that space is their own.
  ownSpace: boolean;
};

// The open editor's scope: one per page, so a module value with its listeners, not a provider around the tree.
const NONE: AiSourceScope = {
  teamId: null,
  spaceId: null,
  signedIn: false,
  inSpace: false,
  ownSpace: false,
};
let scope: AiSourceScope = NONE;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const getScope = () => scope;
const setScope = (next: AiSourceScope) => {
  if (
    next.teamId === scope.teamId &&
    next.spaceId === scope.spaceId &&
    next.signedIn === scope.signedIn &&
    next.inSpace === scope.inSpace &&
    next.ownSpace === scope.ownSpace
  )
    return;
  scope = next;
  for (const listener of listeners) listener();
};

// Whose item is open, as its fetch said: the page knows only whether it is the person's own. One item a page.
let owned: { itemId: string; ownerId: string } | null = null;

/** Says whose item the page just fetched, so someone else's My Work is named by its owner (`itemSpaceId`). */
export function sayItemOwner(itemId: string, ownerId: string): void {
  if (owned?.itemId === itemId && owned.ownerId === ownerId) return;
  owned = { itemId, ownerId };
  for (const listener of listeners) listener();
}

/** The space of an item, for the person reading it: the one it names; the person's own for theirs, and for one somebody
 *  else made in it; and its owner's My Work for one they were let into before that was an ordinary space. */
export function spaceOfOpenItem(
  { own, myWorksOf }: Pick<SpacesHere, 'own' | 'myWorksOf'>,
  at: { teamId: string | null; ownerId: string | null; accountId: string | null; inSpace: boolean },
): string | null {
  const { teamId, ownerId, accountId, inSpace } = at;
  if (teamId !== null || !inSpace || !accountId) return itemSpaceId({ teamId, ownerId });
  if (ownerId === null || ownerId === accountId)
    return own?.id ?? itemSpaceId({ ownerId: accountId });
  return own?.converted && !myWorksOf.has(ownerId) ? own.id : itemSpaceId({ ownerId });
}

/** Says, once for an editor, the team its item is in, whose item it is and whether the person is signed in; cleared as
 *  it goes. `own`: they are in its space (they opened it without a link) and it is kept on the server; its fetch says
 *  whose it is (`sayItemOwner`), which being in its space doesn't. Also starts the page's No AI flag (`@liveworkspace/settings-ui/ai-enabled`) for a signed-in person,
 *  so every AI entry point in the editor follows the account's choice. */
export function useAiSourceScope({
  itemId,
  teamId,
  own,
  accountId,
}: {
  itemId: string | null;
  teamId: string | null;
  own: boolean;
  accountId: string | null;
}): void {
  const fetched = useSyncExternalStore(
    subscribe,
    () => (owned && owned.itemId === itemId ? owned.ownerId : null),
    () => null,
  );
  const here = useSpacesHere();
  const spaceId = spaceOfOpenItem(here, { teamId, ownerId: fetched, accountId, inSpace: own });
  const signedIn = accountId !== null;
  const ownSpace =
    own &&
    signedIn &&
    teamId === null &&
    (spaceId === here.own?.id || (fetched ?? accountId) === accountId);
  useEffect(() => {
    setScope({ teamId, spaceId, signedIn, inSpace: own, ownSpace });
    return () => setScope(NONE);
  }, [teamId, spaceId, signedIn, own, ownSpace]);
  // In a space's item, the space's switch and its organisation's count too (ai-keys.md "No AI for a team or an
  // organisation"): the person's own has one once it is an ordinary space.
  const switchOf = teamId ?? (here.own?.converted && spaceId === here.own.id ? spaceId : null);
  useEffect(() => watchAiEnabled(signedIn ? accountDoor() : null, switchOf), [signedIn, switchOf]);
  useSpacesRead(signedIn && own);
}

/** The scope the open editor said. */
export const useEditorAiScope = (): AiSourceScope =>
  useSyncExternalStore(subscribe, getScope, getScope);

/** The team the open item is in, as a request says it beside the item: null for one in no team, or a guest. */
export const editorAiTeamId = (): string | null => (scope.signedIn ? scope.teamId : null);

/** Whether a key applies to the open item's work, the space's it is in, by the same order the source line and the
 *  servers follow: asked when a feature is about to run, never on load. False on any failure to read, so the
 *  feature runs as it would with no key. */
export async function aiKeyApplies(): Promise<boolean> {
  const spaceId = scope.signedIn ? scope.spaceId : null;
  // The door answers every failure (offline, signed out) rather than throwing.
  const answer = await accountDoor()<AiKeysAnswer>('/ai-key');
  if (!answer.ok) return false;
  // The line's own rule, loaded with the dialog that shows the line, so an editor's first load carries none of it.
  try {
    const { aiSourceOf } = await import('@liveworkspace/settings-ui/ai-source');
    return aiSourceOf(answer.data, spaceId).kind === 'key';
  } catch {
    return false;
  }
}
