'use client';

// A space's courses (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Courses tab"): the index's one read
// (`GET /space-courses`), kept per space for the page's life, so the tab's badge, its being shown at all, and the tab
// itself share one answer and a space opened again draws at once while it reads again quietly. Coming back to the
// browser tab after 30 seconds away reads again too, as the Dashboard does.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { IndexClient, SpaceCourses } from '@liveworkspace/index-client';
import { isAbort } from '../../data/errors';
import { useReturnToTab } from '../../data/useReturnToTab';
import { useExplorer } from '../context';

export type CoursesSpace = { team: string } | { organisation: string };

type Held = { answer: SpaceCourses | null; error: boolean };

// Per client, so a sign-out's new client never sees the last person's courses.
const stores = new WeakMap<IndexClient, Map<string, Held>>();
const listeners = new Set<() => void>();
const keyOf = (space: CoursesSpace) =>
  'team' in space ? `t:${space.team}` : `o:${space.organisation}`;

function heldOf(client: IndexClient, key: string): Held | undefined {
  return stores.get(client)?.get(key);
}

function hold(client: IndexClient, key: string, held: Held) {
  let store = stores.get(client);
  if (!store) stores.set(client, (store = new Map<string, Held>()));
  store.set(key, held);
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// One read at a time per space, whoever asks (the tab row and the tab both do).
const inFlight = new WeakMap<IndexClient, Map<string, Promise<void>>>();

function read(client: IndexClient, space: CoursesSpace): Promise<void> {
  const key = keyOf(space);
  let flights = inFlight.get(client);
  if (!flights) inFlight.set(client, (flights = new Map<string, Promise<void>>()));
  const running = flights.get(key);
  if (running) return running;
  const flight = client
    .spaceCourses(space)
    .then(
      (answer) => hold(client, key, { answer, error: false }),
      (err: unknown) => {
        if (isAbort(err)) return;
        // A failed read keeps what was on screen; with nothing there it says so.
        const was = heldOf(client, key);
        hold(client, key, { answer: was?.answer ?? null, error: !was?.answer });
      },
    )
    .finally(() => flights.delete(key));
  flights.set(key, flight);
  return flight;
}

export type SpaceCoursesState = {
  /** Null until the first answer. */
  data: SpaceCourses | null;
  /** The read failed with nothing to show. */
  error: boolean;
  retry: () => void;
};

/** The space's courses; null `space` reads nothing (a page that has none). */
export function useSpaceCourses(space: CoursesSpace | null): SpaceCoursesState {
  const { client } = useExplorer();
  const key = space ? keyOf(space) : null;
  const held = useSyncExternalStore(
    subscribe,
    () => (key ? heldOf(client, key) : undefined),
    () => undefined,
  );
  const [turn, setTurn] = useState(0);
  const team = space && 'team' in space ? space.team : null;
  const organisation = space && 'organisation' in space ? space.organisation : null;
  useEffect(() => {
    if (team) void read(client, { team });
    else if (organisation) void read(client, { organisation });
  }, [client, team, organisation, turn]);
  useReturnToTab(() => setTurn((n) => n + 1), 30_000, key !== null);
  const retry = useCallback(() => setTurn((n) => n + 1), []);
  return { data: held?.answer ?? null, error: held?.error ?? false, retry };
}

/** The courses not yet passed that are the reader's: the tab's badge. */
export function coursesToDo(data: SpaceCourses | null): number | null {
  if (!data) return null;
  return data.courses.filter((c) => c.mine && c.mine.passedAt === undefined).length;
}

/** The tab is shown while the space has a course, or while it is the open one (a link to it waits for the read). */
export function coursesTabShown(data: SpaceCourses | null, open: boolean): boolean {
  return open || (data !== null && data.courses.length > 0);
}
