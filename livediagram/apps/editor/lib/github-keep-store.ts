'use client';

// Where each open diagram kept in GitHub stands, as this page last heard (docs/specs/027-repositories/
// github-diagrams.md). A diagram's own load says it is kept (`noteGithubSummary`), so the first paint is read-only and a
// diagram no repository keeps costs nothing; then the page reads the rest, and again whenever the room says it moved.
// A module store, as the loaders that fill it are plain functions and the badge, the panel and the editor's read-only
// rule all read it from far apart.
import { useSyncExternalStore } from 'react';
import type { GithubKeepState, GithubKeepSummary, GithubKeepView } from '@livediagram/api-schema';

export type GithubKeepEntry = {
  state: GithubKeepState;
  /** The whole of it, null until read. */
  view: GithubKeepView | null;
  /** The pull request is being made from here: nothing more is edited meanwhile. */
  sending: boolean;
};

let entries: ReadonlyMap<string, GithubKeepEntry> = new Map();
const listeners = new Set<() => void>();

function put(documentId: string, entry: GithubKeepEntry | null): void {
  const next = new Map(entries);
  if (entry) next.set(documentId, entry);
  else if (!next.delete(documentId)) return;
  entries = next;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const githubKeepOf = (documentId: string | null): GithubKeepEntry | null =>
  (documentId && entries.get(documentId)) || null;

/** What a load of the diagram said. A state that moved since the view was read drops the view, so it is read again. */
export function noteGithubSummary(
  documentId: string,
  summary: GithubKeepSummary | undefined,
): void {
  const held = githubKeepOf(documentId);
  if (!summary) return put(documentId, null);
  if (held?.state === summary.state) return;
  put(documentId, { state: summary.state, view: null, sending: held?.sending ?? false });
}

/** The whole of where it stands, as the api last answered; null: no repository keeps it. */
export function setGithubView(documentId: string, view: GithubKeepView | null): void {
  const sending = githubKeepOf(documentId)?.sending ?? false;
  put(documentId, view && { state: view.state, view, sending });
}

export function setGithubSending(documentId: string, sending: boolean): void {
  const held = githubKeepOf(documentId);
  if (held) put(documentId, { ...held, sending });
}

/** Whether this page may only look at the diagram (and comment): kept, and not unlocked by this person, or being sent. */
export const githubShut = (entry: GithubKeepEntry | null): boolean =>
  !!entry && (entry.sending || !!entry.view?.locking || !entry.view?.holder?.you);

export function useGithubKeep(documentId: string | null): GithubKeepEntry | null {
  return useSyncExternalStore(
    subscribe,
    () => githubKeepOf(documentId),
    () => null,
  );
}

export function useGithubShut(documentId: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => githubShut(githubKeepOf(documentId)),
    () => false,
  );
}

/** For tests: forgets every diagram. */
export function resetGithubKeep(): void {
  entries = new Map();
  for (const l of listeners) l();
}
