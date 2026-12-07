'use client';

// The start before anything is made (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's
// hero"): a `/new?category=<id>` link (a tile on Explorer Home's hero) shows the editor's start on that category
// with nothing made yet. Back leaves it with nothing made. A pick is handed on (handStartChoice), the blank item is
// made as `/new` makes it, and its start, the first one drawn in the editor, makes the pick (takeStartChoice), so what
// a pick does is the start's own, the same as on any new item's first tab.
import { createContext, use, type ReactNode } from 'react';
import { workbench } from '../../bindings';

/** The `/new` query name that asks for the start first. */
export const START_FIRST_PARAM = 'category';

// A category id as the starts name theirs ("boards", "blank-pages"): anything else is no category, so a stray link
// shows the start on its usual first category. Its own query name: `?start=blank` already opens an item with its start
// closed.
const CATEGORY_ID = /^[a-z][a-z0-9-]{0,39}$/;

/** The category a `/new` query asks the start to open on first, or null: `/new` makes the item at once. */
export function startFirstCategory(search: string): string | null {
  const id = new URLSearchParams(search).get(START_FIRST_PARAM);
  return id && CATEGORY_ID.test(id) ? id : null;
}

/** What was picked on the start before the item was made: the category it was on, and the card or rail entry. */
export type StartChoice = { category: string; card: string };

const choiceKey = () => `${workbench.startQueryKey}:choice`;

// How long a handed pick waits for its item's start: the create and the editor's load. A pick older than this was for a
// create that never opened, and is never made on another item's empty tab.
export const START_CHOICE_TTL_MS = 120_000;

/** Hands a pick to the next start drawn, in this browser tab only; null clears a stale one. `/new` hands it (or null)
 *  as each create starts, and clears it when the create fails. */
export function handStartChoice(choice: StartChoice | null, now = Date.now()): void {
  try {
    if (choice) sessionStorage.setItem(choiceKey(), JSON.stringify({ ...choice, at: now }));
    else sessionStorage.removeItem(choiceKey());
  } catch {
    // No session storage: the new item opens on its start, unpicked.
  }
}

/** The pick handed to this start, read once, or null. */
export function takeStartChoice(now = Date.now()): StartChoice | null {
  try {
    const raw = sessionStorage.getItem(choiceKey());
    sessionStorage.removeItem(choiceKey());
    if (!raw) return null;
    const v = JSON.parse(raw) as (Partial<StartChoice> & { at?: unknown }) | null;
    return v &&
      typeof v.category === 'string' &&
      typeof v.card === 'string' &&
      typeof v.at === 'number' &&
      now - v.at >= 0 &&
      now - v.at < START_CHOICE_TTL_MS
      ? { category: v.category, card: v.card }
      : null;
  } catch {
    return null;
  }
}

type StartFirstValue = { category: string; onChoose: (choice: StartChoice) => void };

const StartFirstContext = createContext<StartFirstValue | null>(null);

/** Inside, the start makes nothing: it opens on `category`, and a pick goes to `onChoose` instead of the start's own. */
export function StartFirst({
  category,
  onChoose,
  children,
}: StartFirstValue & { children: ReactNode }) {
  return <StartFirstContext value={{ category, onChoose }}>{children}</StartFirstContext>;
}

/** The page `/new` shows before anything is made: the editor's header over its plain ground, the app's start on it
 *  (`children`, drawn as on an empty tab), inside StartFirst. */
export function StartFirstScreen({
  header,
  category,
  onChoose,
  children,
}: StartFirstValue & { header: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-dvh flex-col" data-start-first="">
      {header}
      <main className="relative flex-1 bg-slate-50 dark:bg-slate-950">
        <StartFirst category={category} onChoose={onChoose}>
          {children}
        </StartFirst>
      </main>
    </div>
  );
}

/** Where the × goes when there is no page to go back to: the app's Explorer, whose Home holds the tiles. */
export const START_FIRST_HOME = '/explorer';

/** The × on a start shown before anything is made: back where the link was pressed (Home, on this app's address or
 *  liveworkspace.app's), nothing made; the app's Explorer when the page was opened on its own. */
export function leaveStartFirst(): void {
  if (window.history.length > 1 && document.referrer) window.history.back();
  else window.location.assign(START_FIRST_HOME);
}

/** The start-first frame this start is drawn in, or null for an editor's start. */
export function useStartFirst(): StartFirstValue | null {
  return use(StartFirstContext);
}
