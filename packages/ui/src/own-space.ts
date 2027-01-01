'use client';

// The page's one word on the reader's own space (liveworkspace/docs/specs/003-accounts/own-space.md): what it is
// called, and whether anyone else is in a space. Every app's screens ask here, so none keeps its own copy of the name
// or takes a space's id for others being in it. One signed-in person a page, so a module value, not a provider. It is
// told by whatever reads the person's token (the name, as the page opens) and accounts' list (the name and who is in).

import { useSyncExternalStore } from 'react';

/** What a person's own space is called before it has a name of its own, and always for a guest. */
export const MY_WORK_NAME = 'My Work';

export type OwnSpaceRef = {
  id: string;
  name: string;
  role: 'admin' | 'member';
  /** An ordinary space with a name (own-space.md "Converting the ones from before"). False for a My Work its owner
   *  shared before it was converted, which keeps that word and its own rules. */
  converted: boolean;
};

export type SpacesHere = {
  /** Null until known, for a guest, and for a My Work nobody has been added to that isn't converted. */
  own: OwnSpaceRef | null;
  /** They have no space of their own (liveworkspace/docs/specs/003-accounts/ending-a-space.md): they deleted or left it,
   *  and have needed none since. `own` null alone says only that theirs isn't known, or isn't converted. */
  none?: boolean;
  /** How many are in it; null until accounts' list says, when it is taken to be the reader alone. */
  members: number | null;
  /** The person's other spaces nobody else is in or can enter. */
  alone: ReadonlySet<string>;
  /** Somebody else's My Works they were added to, by whose: each is that account's until it is an ordinary space, and a
   *  file in one names no space. */
  myWorksOf: ReadonlySet<string>;
};

const NOBODY: ReadonlySet<string> = new Set();
const NOTHING: SpacesHere = {
  own: null,
  members: null,
  alone: NOBODY,
  myWorksOf: NOBODY,
};

let here: SpacesHere = NOTHING;
const listeners = new Set<() => void>();

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((id) => b.has(id));

const same = (a: SpacesHere, b: SpacesHere) =>
  a.members === b.members &&
  Boolean(a.none) === Boolean(b.none) &&
  a.own?.id === b.own?.id &&
  a.own?.name === b.own?.name &&
  a.own?.role === b.own?.role &&
  a.own?.converted === b.own?.converted &&
  sameSet(a.alone, b.alone) &&
  sameSet(a.myWorksOf, b.myWorksOf);

function set(next: SpacesHere): void {
  if (same(here, next)) return;
  here = next;
  for (const listener of listeners) listener();
}

/** What the person's token names as their own space. Accounts' list, once read, is newer and stands, unless the token
 *  names another space: they were removed from the one the list named. */
export function sayTokenOwnSpace(own: Omit<OwnSpaceRef, 'converted'> | null): void {
  // With none, the list is the newer: a token made before they left theirs still names it.
  if (!own || here.none || (here.members !== null && here.own?.id === own.id)) return;
  set({ ...here, own: { ...own, converted: true }, members: null });
}

/** What accounts' list says: the whole of it, each time it is read. */
export function saySpaces(next: SpacesHere): void {
  set(next);
}

/** The own space renamed here: every screen says the new name at once. */
export function sayOwnSpaceName(id: string, name: string): void {
  if (here.own?.id === id) set({ ...here, own: { ...here.own, name } });
}

/** Signed out: the next person's page starts from nothing. */
export function forgetSpaces(): void {
  set(NOTHING);
}

export const spacesHere = (): SpacesHere => here;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const onServer = () => NOTHING;

export const useSpacesHere = (): SpacesHere =>
  useSyncExternalStore(subscribe, spacesHere, onServer);

/** The own space's name, for a plain function; a component asks `useOwnSpaceName`. */
export const ownSpaceName = (): string => here.own?.name ?? MY_WORK_NAME;

export const useOwnSpaceName = (): string => useSpacesHere().own?.name ?? MY_WORK_NAME;

/** Whether a space is the reader's own: files in it name no space to them, or its id. */
export const isOwnSpace = (at: Pick<SpacesHere, 'own'>, spaceId: string | null): boolean =>
  spaceId === null || spaceId === at.own?.id;

/** Whether anyone else can open what is in a space (null: the reader's own). Private and shared are said by who is in
 *  it, never by whether a file names a space. One not known yet: the own space is private, any other is shared. */
export const isSharedSpace = (at: SpacesHere, spaceId: string | null): boolean =>
  isOwnSpace(at, spaceId) ? (at.members ?? 1) > 1 : !at.alone.has(spaceId!);

export const useSharedSpace = (spaceId: string | null): boolean =>
  isSharedSpace(useSpacesHere(), spaceId);

/** The space a listed item is in, by its id: the one it names, else the reader's own for a file somebody made in it. Null
 *  where the item alone can't say (reached by a link, in somebody's My Work, or before the reader's own has an id): its
 *  maker then stands for its space. */
export function listedSpaceId(item: {
  teamId?: string | null;
  ownerId?: string | null;
  sharedVia?: string | null;
}): string | null {
  if (item.teamId) return item.teamId;
  const { own, myWorksOf } = here;
  return own?.converted && !item.sharedVia && !myWorksOf.has(item.ownerId ?? '') ? own.id : null;
}
