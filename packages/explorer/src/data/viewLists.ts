// Which index list each Explorer view reads, and which items still belong in it once a change is laid over
// them. One request a page, at most LIST_PAGE items; never a request per row or folder.

import type {
  App,
  IndexClient,
  Item,
  ItemFilters,
  Level,
  ItemApp,
} from '@liveworkspace/index-client';
import type { ExplorerView } from '../views';
import type { ShownItem } from './overlay';
import {
  compileLens,
  filtersKey,
  itemSubject,
  lensFilters,
  type Lens,
  type LensView,
} from '../lens';
import { relativeSince } from '../time';
import { readNewestForHome, readRecentForHome } from './homeReads';
import { LIST_PAGE, type ListLoader } from './useItemList';

export type SharedMeta = { level: Level; tabId: string | null; lastSeenAt: number };

type ViewList = {
  key: string;
  load: ListLoader;
  belongs: (item: ShownItem) => boolean;
  enabled: boolean;
  // At most this many shown (Recent's RECENT_LIMIT).
  cap?: number;
};

/** Recent shows the 12 most recently opened. It reads twice that, so hiding one from Recent lets the next in. */
const RECENT_LIMIT = 12;

// Live: out of the Trash and out of Archived, which every list but Archived and Search leaves out.
const live = (i: ShownItem) => i.trashedAt === null && !i.archivedAt;

/** The list's lens, as the index takes it: set, the filters sent with every page, their key (a new key reads the
 *  list again), whether a row still matches once changed here, and a folder's subtree for a lens set inside it
 *  (it reaches the subfolders). */
export type ListLens = {
  filters: ItemFilters;
  key: string;
  matches: (item: ShownItem) => boolean;
  subtree?: ReadonlySet<string>;
};

/** A parsed lens as a list takes it. `now` fixes Edited's cutoff for as long as the lens stands. */
export function makeListLens(
  lens: Lens,
  kind: LensView,
  viewerId: string | null,
  now: number,
  subtree?: ReadonlySet<string>,
): ListLens {
  const filters = lensFilters(lens, kind, now);
  const match = compileLens(lens, now, { text: false });
  return {
    filters,
    key: filtersKey(filters),
    matches: (item) => match(itemSubject(item, viewerId)),
    ...(subtree ? { subtree } : {}),
  };
}

/** The list behind a view, or null for a view with no item list (Home, Inbox): every app's items, or `only` that
 *  app's (the header's Which apps). With a lens, a scoped view lists its whole scope, subfolders included, as one flat
 *  list. */
export function viewList(
  client: IndexClient,
  view: ExplorerView,
  // Filled by the Shared list with each row's link details.
  sharedMeta?: Map<string, SharedMeta>,
  lens?: ListLens | null,
  only: App | null = null,
  // Several apps chosen at once (owner, 2026-12-12): asked of the index as its `apps` filter, and kept in the page.
  apps: readonly App[] | null = null,
): ViewList | null {
  const lensed = lens ? lens.matches : () => true;
  const inSeveral = (app: ItemApp, among: readonly ItemApp[]) => among.includes(app);
  const several = !only && apps && apps.length > 1 ? apps : null;
  // With the lens's Opens in as well, both must hold: the apps in both.
  const allowed =
    several && lens?.filters?.apps ? lens.filters.apps.filter((a) => inSeveral(a, several)) : null;
  const narrowed = only
    ? (i: ShownItem) => i.app === only && lensed(i)
    : several
      ? (i: ShownItem) => inSeveral(i.app, several) && lensed(i)
      : lensed;
  const page = (cursor: string | null) => ({
    limit: LIST_PAGE,
    ...(cursor ? { cursor } : {}),
    ...(only ? { app: only } : {}),
    ...lens?.filters,
    // With the lens's Opens in as well, both must hold: the apps in both.
    // An empty overlap is still sent as the chosen apps (an empty list is no filter to the index), and the page
    // keeps none of them below.
    ...(several ? { apps: allowed && allowed.length > 0 ? allowed : several } : {}),
  });
  const inTree = (folder: string) => (i: ShownItem) =>
    i.folderId !== null && (lens?.subtree ?? new Set([folder])).has(i.folderId);
  const items =
    (query: Parameters<IndexClient['listItems']>[0], counted = false): ListLoader =>
    async (cursor, signal) => {
      // A space root asks the index, beside its first page, how many items the whole root holds (Work Tracker 1899).
      const counts = counted && !cursor ? { counts: true } : {};
      const res = await client.listItems({ ...query, ...page(cursor), ...counts }, { signal });
      const kept = several
        ? res.items.filter((i) => inSeveral(i.app, allowed ?? several))
        : res.items;
      return {
        items: kept,
        nextCursor: res.nextCursor,
        ...(res.counts ? { counts: res.counts } : {}),
      };
    };
  const key = (...parts: (string | undefined)[]) =>
    [only ?? several?.join('+') ?? 'all', ...parts, ...(lens ? ['lens', lens.key] : [])].join(':');

  switch (view.kind) {
    case 'home':
    case 'inbox':
    case 'invites':
    case 'organisation':
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
    case 'brand':
    case 'offline':
    case 'usage':
    case 'people':
    case 'dashboard':
      return null;
    case 'all':
      // With a lens: every item of mine, at any depth.
      if (lens) {
        return {
          key: key('mine'),
          load: items({ view: 'all', team: 'personal' }),
          belongs: (i) => live(i) && narrowed(i) && i.teamId === null,
          enabled: true,
        };
      }
      // My Work: my own items in no folder (its folders are rows from the folder tree), counted whole for its Files tab.
      return {
        key: key('mine'),
        load: items({ view: 'unsorted', team: 'personal' }, true),
        belongs: (i) => live(i) && narrowed(i) && i.folderId === null && i.teamId === null,
        enabled: true,
      };
    case 'recent':
      // The RECENT_LIMIT most recently opened, from one page with room to spare.
      return {
        key: key('recent'),
        load: async (_cursor, signal) => {
          const res = await client.listItems(
            { view: 'recent', ...page(null), limit: 2 * RECENT_LIMIT },
            { signal },
          );
          return { items: res.items, nextCursor: null };
        },
        belongs: (i) => live(i) && narrowed(i) && !i.hiddenFromRecent,
        cap: RECENT_LIMIT,
        enabled: true,
      };
    case 'shared':
      return {
        key: key('shared'),
        load: async (cursor, signal) => {
          const res = await client.listShared(page(cursor), { signal });
          for (const s of res.shared) {
            sharedMeta?.set(s.item.id, {
              level: s.level,
              tabId: s.tabId,
              lastSeenAt: s.lastSeenAt,
            });
          }
          return {
            items: res.shared.map((s) =>
              s.item.sharedVia ? s.item : { ...s.item, sharedVia: s.code },
            ),
            nextCursor: res.nextCursor,
          };
        },
        belongs: (i) => live(i) && narrowed(i),
        enabled: true,
      };
    case 'trash': {
      // Offline's Trash is this browser's, which the index never sees.
      if (view.offline) return null;
      // One space's Trash: My Work's (`personal`, which keeps the person's archived items' too) or a team's.
      const team = view.team ?? null;
      return {
        key: key('trash', team ?? 'personal'),
        load: async (cursor, signal) => {
          const res = await client.listTrash(
            { ...page(cursor), team: team ?? 'personal' },
            { signal },
          );
          return { items: res.items, nextCursor: res.nextCursor };
        },
        belongs: (i) => i.trashedAt !== null && narrowed(i) && (i.teamId ?? null) === team,
        enabled: true,
      };
    }
    case 'archived':
      // Offline's Archive is this browser's, which the index never sees.
      if (view.offline) return null;
      // One space's Archive, or what is archived in every space the person is in, newest change first.
      return {
        key: key('archived', ...(view.team === undefined ? [] : [view.team ?? 'personal'])),
        load: items(
          view.team === undefined
            ? { view: 'archived' }
            : { view: 'archived', team: view.team ?? 'personal' },
        ),
        belongs: (i) =>
          i.trashedAt === null &&
          Boolean(i.archivedAt) &&
          narrowed(i) &&
          (view.team === undefined || (i.teamId ?? null) === view.team),
        enabled: true,
      };
    case 'search':
      // Every item the person can open, theirs and shared, and what is archived in their spaces, narrowed by the lens; nothing
      // until it narrows.
      return {
        key: key('search'),
        load: items({ view: 'search' }),
        belongs: (i) => i.trashedAt === null && narrowed(i),
        enabled: lens !== null && lens !== undefined,
      };
    case 'folder': {
      const folder = view.id;
      return {
        key: key('folder', folder),
        load: items(lens ? { view: 'all', folder, deep: true } : { view: 'all', folder }),
        belongs: lens
          ? (i) => live(i) && narrowed(i) && inTree(folder)(i)
          : (i) => live(i) && narrowed(i) && i.folderId === folder,
        enabled: true,
      };
    }
    case 'team': {
      const { id: team, folderId } = view;
      if (folderId) {
        return {
          key: key('team', team, folderId),
          load: items(
            lens
              ? { view: 'all', folder: folderId, deep: true }
              : { view: 'all', folder: folderId },
          ),
          belongs: lens
            ? (i) => live(i) && narrowed(i) && inTree(folderId)(i)
            : (i) => live(i) && narrowed(i) && i.folderId === folderId,
          enabled: true,
        };
      }
      if (lens) {
        return {
          key: key('team', team),
          load: items({ view: 'all', team }),
          belongs: (i) => live(i) && narrowed(i) && i.teamId === team,
          enabled: true,
        };
      }
      // The team's root, counted whole for its kind chips and Files tab.
      return {
        key: key('team', team),
        load: items({ view: 'unsorted', team }, true),
        belongs: (i) => live(i) && narrowed(i) && i.teamId === team && i.folderId === null,
        enabled: true,
      };
    }
  }
}

// Home's Most Used and Recent groups: this many most used, then this many recent not among them, each two rows of four on a
// desktop (Home asks for New's four more of each, homeOpenedLoader; MOST_USED_MAX is the most the index sends).
export const JUMP_BACK_IN_PER_GROUP = 8;

/** Whether an item came to Most Used and Recent as one of the most used (only those carry their opens and use days). */
export const isMostUsed = (item: Pick<Item, 'useDays' | 'useOpens'>) =>
  typeof item.useOpens === 'number' || typeof item.useDays === 'number';

/** How much a most used item was used: its opens in the window, or its days from an index that sends only those. */
const usesOf = (item: Pick<Item, 'useDays' | 'useOpens'>) => item.useOpens ?? item.useDays ?? 0;

/**
 * Most Used and Recent's set: the `n` most used (opened at least once in the window), then the `n + extra` most recent not
 * among them. Nothing is padded. Most used first, in their order (opens, then the latest open), then recent.
 */
export function jumpBackInSet<T extends Pick<Item, 'id' | 'useDays' | 'useOpens'>>(
  mostUsed: readonly T[],
  recent: readonly T[],
  n = JUMP_BACK_IN_PER_GROUP,
  extra = 0,
): T[] {
  const used = mostUsed.filter((i) => usesOf(i) > 0).slice(0, n);
  const taken = new Set(used.map((i) => i.id));
  return [...used, ...recent.filter((i) => !taken.has(i.id)).slice(0, n + extra)];
}

/**
 * Most Used and Recent for Home and the panel: one request, Recent's first page carrying the Most Used items beside it
 * (the index's `used`). Asks for enough recent ones that `n + extra` remain once the most used are taken out.
 */
export function jumpBackInLoader(
  client: IndexClient,
  n = JUMP_BACK_IN_PER_GROUP,
  extra = 0,
  only: App | null = null,
): ListLoader {
  return async (_cursor, signal) => {
    // Folded with Home's other reads asked with it (homeReads.ts).
    const res = await readRecentForHome(client, { limit: 2 * n + extra, used: n }, signal, only);
    return { items: jumpBackInSet(res.mostUsed, res.items, n, extra), nextCursor: null };
  };
}

/** How many Home's New shows: one row of four on a desktop. */
export const HOME_NEW = 4;

/**
 * Home's Most Used and Recent (one-explorer.md "Each item shows once"): one request, as `jumpBackInLoader`, asking
 * New's `newCount` more of each than it shows, so both still fill once New's items (at most `newCount`) and Most
 * Used's (at most `n`) leave them: `n + newCount` most used, and `2n + newCount` recent. The set is every most used
 * one, then every recent one not among them; Home's dashboard (`homeDashboard`) gives each item to one part.
 */
export function homeOpenedLoader(
  client: IndexClient,
  n = JUMP_BACK_IN_PER_GROUP,
  newCount = HOME_NEW,
  // More recent ones still, for Home's dashboard: its parts each take theirs from the one page.
  more = 0,
  only: App | null = null,
): ListLoader {
  const used = n + newCount;
  const limit = 2 * n + newCount + more;
  return async (_cursor, signal) => {
    const res = await readRecentForHome(client, { limit, used }, signal, only);
    return { items: jumpBackInSet(res.mostUsed, res.items, used, limit - used), nextCursor: null };
  };
}

/** Home's New: the items made most recently in the person's spaces, folded into Home's one items read. */
export function newestLoader(
  client: IndexClient,
  n = HOME_NEW,
  only: App | null = null,
): ListLoader {
  return async (_cursor, signal) => ({
    items: await readNewestForHome(client, n, signal, only),
    nextCursor: null,
  });
}

/** New's line: when it was made, and where it lives ("Made 2 hours ago · Marketing"). */
export function newLine(item: Pick<Item, 'createdAt'>, now: number, place: string | null): string {
  const made = `Made ${relativeSince(item.createdAt, now)}`;
  return place ? `${made} · ${place}` : made;
}

export type { Item };

/** The one line an empty Home says, on the page and in the panel: "The plans you open will gather here." (`other`:
 *  "The other plans …", in the panel when the open item is the only one). */
export function homeEmptyLine(lowerMany: string, other = false): string {
  return `The ${other ? 'other ' : ''}${lowerMany} you open will gather here.`;
}

/** Home's one empty state for the whole view, when every section is empty (one-explorer.md "Nothing on Home"). */
export function homeNothingLine(lowerMany: string): string {
  return `The ${lowerMany} you make, open or have shared with you gather here.`;
}

/** Why a card is there: "Opened 12 times" for a most used one (its opens in the window; "Used on 5 days" from an
 * index that counts only days); otherwise "Opened 2 hours ago" (or when it last changed, for one never opened). */
export function jumpBackInLine(
  item: Pick<Item, 'useDays' | 'useOpens' | 'lastOpenedAt' | 'updatedAt'>,
  now: number,
): string {
  if (typeof item.useOpens === 'number')
    return item.useOpens === 1 ? 'Opened once' : `Opened ${item.useOpens} times`;
  if (typeof item.useDays === 'number')
    return item.useDays === 1 ? 'Used on 1 day' : `Used on ${item.useDays} days`;
  const at = item.lastOpenedAt ?? item.updatedAt;
  return `${item.lastOpenedAt ? 'Opened' : 'Changed'} ${relativeSince(at, now)}`;
}
