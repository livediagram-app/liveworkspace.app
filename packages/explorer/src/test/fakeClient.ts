// An in-memory index for the Explorer's tests: the client's read and write calls over plain arrays, a log
// of every call (to count requests), refusals on demand, and abort signals honoured like fetch's.

import {
  IndexError,
  type App,
  type Folder,
  type FolderMovePlan,
  type InboxReadChange,
  type InboxResponse,
  type IndexClient,
  type Item,
  type ItemFilters,
  type ItemListQuery,
  type ListCounts,
  type SharedListQuery,
  type TeamAuditEvent,
  type TeamAuditQuery,
  type HistoryQuery,
  type ItemEvent,
  type HomeLayout,
  type ItemCall,
  type ItemPresence,
  type LiveNowItem,
  PINS_MAX,
  SPACE_DASH_ACTIVITY_MAX,
  SPACE_DASH_DAY_MS,
  SPACE_DASH_LINKS_MAX,
  SPACE_DASH_RECENT_MAX,
  SPACE_DASH_TRASH_MAX,
  SPACE_DASH_WEEK_MS,
  isSpaceActivityType,
  spaceDashCount,
  type SpaceActivityType,
  type SpaceCourse,
  type SpaceCourses,
  type SpaceDash,
  type SpaceDashLinkLevel,
  type UpdateFolderInput,
} from '@liveworkspace/index-client';
import { trashLeavingSoon, trashPurgeDueAt } from '@liveworkspace/api-schema/trash';

export { madeLater, makeEvent, makeItem } from './fakeItems';

export type Call = { method: string; args: unknown[] };

export type FakeIndex = {
  client: IndexClient;
  items: Item[];
  folders: Folder[];
  // The reader's default folders: key to folder id.
  placementDefaults: Map<string, string>;
  inbox: InboxResponse;
  // The items' History events, newest first or not (the fake sorts).
  events: ItemEvent[];
  // The team audit log's rows (each with its `team`), newest first, and the CSV
  // files Export CSV reads in turn (the cursor is the next file's index).
  audit: (TeamAuditEvent & { team: string })[];
  auditFiles: string[];
  // What planFolderMove answers.
  folderPlan: FolderMovePlan;
  calls: Call[];
  // Methods that answer with this refusal until removed.
  fail: Map<string, IndexError>;
  // Holds every call of a method until released.
  hold: Set<string>;
  release: () => void;
  count: (method: string) => number;
  // Home's dashboard: the pinned ids in order, the saved layout, Live Now's rows and the live calls by item id.
  pins: string[];
  home: { layout: HomeLayout | null; live: LiveNowItem[]; calls: Record<string, ItemPresence> };
  // Each item's live call, as GET /items/:id/calls answers it (the editors' panel's Here Now).
  itemCalls: Record<string, ItemCall>;
};

const abortError = () => new DOMException('The operation was aborted.', 'AbortError');

export function createFakeIndex(
  seed: {
    items?: Item[];
    folders?: Folder[];
    events?: ItemEvent[];
    defaults?: Record<string, string>;
    audit?: (TeamAuditEvent & { team: string })[];
    auditFiles?: string[];
    pins?: string[];
    layout?: HomeLayout | null;
    live?: LiveNowItem[];
    calls?: Record<string, ItemPresence>;
    /** Share links on the seeded items, for the Dashboard's Shared by Link (Work Tracker 1687). */
    links?: { itemId: string; level: SpaceDashLinkLevel; public?: boolean; expiresAt?: number }[];
    /** A space's courses, for its Courses tab. */
    courses?: SpaceCourse[];
  } = {},
): FakeIndex {
  const pins = seed.pins ?? [];
  const home = { layout: seed.layout ?? null, live: seed.live ?? [], calls: seed.calls ?? {} };
  const itemCalls: Record<string, ItemCall> = {};
  const audit = seed.audit ?? [];
  const auditFiles = seed.auditFiles ?? [];
  const items = seed.items ?? [];
  const events = seed.events ?? [];
  const folders = seed.folders ?? [];
  const folderPlan: FolderMovePlan = {
    files: 0,
    folders: 0,
    trashed: 0,
    tooLarge: false,
    blocked: [],
    blockedCount: 0,
    gains: { count: 0, names: [] },
    loses: { count: 0, names: [] },
    linked: 0,
    posts: 0,
    version: 'v1',
  };
  let moves = 0;
  const spaceCourses = seed.courses ?? [];
  const placementDefaults = new Map(Object.entries(seed.defaults ?? {}));
  const calls: Call[] = [];
  const fail = new Map<string, IndexError>();
  const hold = new Set<string>();
  let waiting: (() => void)[] = [];
  const inbox: InboxResponse = {
    threads: [],
    actions: [],
    forms: [],
    accessRequests: [],
    updates: [],
    calls: [],
    notices: [],
    courses: [],
    signOffs: [],
  };

  function answer<T>(
    method: string,
    args: unknown[],
    signal: AbortSignal | undefined,
    value: () => T,
  ): Promise<T> {
    calls.push({ method, args });
    return new Promise<T>((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());
      signal?.addEventListener('abort', () => reject(abortError()), { once: true });
      const go = () => {
        if (signal?.aborted) return;
        const refusal = fail.get(method);
        if (refusal) reject(refusal);
        else
          try {
            resolve(value());
          } catch (e) {
            reject(e);
          }
      };
      if (hold.has(method)) waiting.push(go);
      else queueMicrotask(go);
    });
  }

  function page<T>(all: T[], limit = 50, cursor?: string) {
    const start = cursor ? Number(cursor) : 0;
    const slice = all.slice(start, start + limit);
    const next = start + limit < all.length ? String(start + limit) : null;
    return { slice, next };
  }

  // The index's lens filters (one-explorer-contracts.md "The lens's filters"), the asker being user_me.
  function narrow(out: Item[], q: ItemFilters): Item[] {
    const words = q.q ? q.q.toLowerCase().split(/\s+/).filter(Boolean) : [];
    const last = (intent: string | null) =>
      intent ? intent.slice(intent.lastIndexOf(':') + 1) : null;
    return out.filter(
      (i) =>
        words.every((w) => i.title.toLowerCase().includes(w)) &&
        (!q.apps?.length || q.apps.includes(i.app)) &&
        (!q.source?.length || (i.source !== null && q.source.includes(i.source))) &&
        (q.since === undefined || i.updatedAt >= q.since) &&
        (!q.owner || (q.owner === 'me') === (i.ownerId === 'user_me')) &&
        (!q.intent?.length || q.intent.includes(last(i.intent) ?? '')) &&
        (!q.space?.length ||
          q.space.some((s) =>
            s === 'shared'
              ? Boolean(i.sharedVia)
              : s === 'mine'
                ? !i.sharedVia && i.teamId === null
                : !i.sharedVia && i.teamId === s.slice('team:'.length),
          )),
    );
  }

  function subtree(root: string): Set<string> {
    const out = new Set([root]);
    for (let grew = true; grew;) {
      grew = false;
      for (const f of folders) {
        if (f.parentId && out.has(f.parentId) && !out.has(f.id)) {
          out.add(f.id);
          grew = true;
        }
      }
    }
    return out;
  }

  function select(q: ItemListQuery): Item[] {
    let out = items.filter((i) => i.trashedAt === null);
    // Archived as the index has it: its own scope, read by the Archived view and Search alone.
    if (q.view === 'archived') out = out.filter((i) => i.archivedAt);
    else if (q.view !== 'search') out = out.filter((i) => !i.archivedAt);
    if (q.app) out = out.filter((i) => i.app === q.app);
    if (q.view === 'unsorted') out = out.filter((i) => i.folderId === null);
    // My Work and the teams' libraries: what a link reaches lives in another's space.
    if (q.view === 'all' && !q.folder) out = out.filter((i) => !i.sharedVia);
    if (q.view === 'recent') {
      out = out.filter((i) => i.lastOpenedAt !== null && !i.hiddenFromRecent);
    }
    if (q.team === 'personal') out = out.filter((i) => i.teamId === null && !i.sharedVia);
    else if (q.team) out = out.filter((i) => i.teamId === q.team);
    if (q.folder) {
      const reach = q.deep ? subtree(q.folder) : new Set([q.folder]);
      out = out.filter((i) => i.folderId !== null && reach.has(i.folderId));
    }
    return narrow(out, q);
  }

  const find = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) throw new IndexError(404, 'not_found');
    return item;
  };

  const pinnedItems = (app?: App) =>
    pins.flatMap((id) => {
      const item = items.find((i) => i.id === id);
      return item && item.trashedAt === null && !item.archivedAt && (!app || item.app === app)
        ? [{ ...item }]
        : [];
    });

  const client = {
    listItems: (query: ItemListQuery = {}, options: { signal?: AbortSignal } = {}) =>
      answer('listItems', [query], options.signal, () => {
        const { slice, next } = page(select(query), query.limit, query.cursor);
        // A seeded item's `useDays` and `useOpens` are the index's use_days for it: only Most Used carries them.
        const bare = ({ useDays: _days, useOpens: _opens, ...i }: Item) => i;
        const result: {
          items: Item[];
          nextCursor: string | null;
          mostUsed?: Item[];
          mine?: { count: number; more: boolean };
          counts?: ListCounts;
          any?: boolean;
          newest?: Item[];
          dash?: {
            pins: Item[];
            live: LiveNowItem[];
            calls: Record<string, ItemPresence>;
            layout: HomeLayout | null;
          };
        } = {
          items: slice.map(bare),
          nextCursor: next,
        };
        // Home's reads beside a first page: every space's count (yours and your teams', not links') and whether
        // anything opens.
        if (query.mine && !query.cursor) {
          const own = select({ view: 'all', app: query.app }).length;
          result.mine = { count: Math.min(own, query.mine), more: own > query.mine };
        }
        // A space root's counts beside its first page: the root's list in all, and each app's items in the whole space
        // (the list an app chip's Opens in reads), the index's cap never reached here.
        if (query.counts && !query.cursor) {
          const apps: ListCounts['apps'] = {};
          for (const i of select({ ...query, view: 'all' })) apps[i.app] = (apps[i.app] ?? 0) + 1;
          result.counts = { apps, appsMore: false, total: select(query).length, more: false };
        }
        if (query.any && !query.cursor)
          result.any = select({ view: 'search', app: query.app }).length > 0;
        // Home's New: the person's own and their teams' (not links'), the most recently made first.
        if (query.newest && !query.cursor) {
          result.newest = select({ view: 'all', app: query.app })
            .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
            .slice(0, query.newest)
            .map(bare);
        }
        if (query.used && query.view === 'recent' && !query.cursor) {
          // By use, not by opens, as the index has it: one edited but never opened counts.
          result.mostUsed = select({ ...query, view: undefined })
            .filter((i) => !i.hiddenFromRecent && (i.useOpens ?? i.useDays ?? 0) > 0)
            .sort(
              (a, b) =>
                (b.useOpens ?? b.useDays!) - (a.useOpens ?? a.useDays!) ||
                (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0),
            )
            .slice(0, query.used)
            .map((i) => ({ ...i }));
        }
        // Home's dashboard: the pins the reader still opens, Live Now, the calls and the saved layout.
        if (query.dash && !query.cursor) {
          result.dash = {
            pins: pinnedItems(query.app),
            live: home.live.filter((l) => !query.app || l.item.app === query.app),
            calls: { ...home.calls },
            layout: home.layout,
          };
        }
        return result;
      }),
    listTrash: (
      query: { app?: App; team?: string; limit?: number; cursor?: string } = {},
      options: { signal?: AbortSignal } = {},
    ) =>
      answer('listTrash', [query], options.signal, () => {
        // `team`: one space's Trash, `personal` for the person's own (the index's GET /trash?team=).
        const inSpace = (i: Item) =>
          query.team === undefined ||
          (query.team === 'personal' ? !i.teamId : i.teamId === query.team);
        const all = items.filter(
          (i) => i.trashedAt !== null && (!query.app || i.app === query.app) && inSpace(i),
        );
        const { slice, next } = page(all, query.limit, query.cursor);
        return { items: slice.map((i) => ({ ...i })), nextCursor: next };
      }),
    listShared: (query: SharedListQuery = {}, options: { signal?: AbortSignal } = {}) =>
      answer('listShared', [query], options.signal, () => {
        const all = narrow(
          items.filter((i) => i.sharedVia && (!query.app || i.app === query.app)),
          query,
        );
        const { slice, next } = page(all, query.limit, query.cursor);
        return {
          shared: slice.map((i) => ({
            item: { ...i },
            code: i.sharedVia!,
            level: i.access,
            tabId: null,
            lastSeenAt: 1,
          })),
          nextCursor: next,
        };
      }),
    listFolders: (
      query: { limit?: number; cursor?: string } = {},
      options: { signal?: AbortSignal } = {},
    ) =>
      answer('listFolders', [query], options.signal, () => {
        const { slice, next } = page(folders, query.limit, query.cursor);
        return { folders: slice.map((f) => ({ ...f })), nextCursor: next };
      }),
    itemCalls: (itemId: string, options: { signal?: AbortSignal } = {}) =>
      answer('itemCalls', [itemId], options.signal, () => ({
        live: itemCalls[itemId] ?? null,
        meetings: [],
      })),
    listPins: (options: { signal?: AbortSignal } = {}) =>
      answer('listPins', [], options.signal, () => ({ pins: pinnedItems() })),
    // A space's Courses tab (space-courses.ts): no courses unless a test seeds them, so the tab stays hidden.
    spaceCourses: (
      space: { team: string } | { organisation: string },
      options: { signal?: AbortSignal } = {},
    ): Promise<SpaceCourses> =>
      answer('spaceCourses', [space], options.signal, () => ({
        courses: spaceCourses.map((c) => ({ ...c })),
        admin: true,
        name: '',
      })),
    // A space's Dashboard (space-dash.ts), worked out from the seeded items and events: the space's live items, never a
    // link's; the counts, the last changed eight and the newest events of the space's types.
    spaceDash: (
      query: { team?: string | null } = {},
      options: { signal?: AbortSignal } = {},
    ): Promise<SpaceDash> =>
      answer('spaceDash', [query], options.signal, () => {
        const team = query.team ?? null;
        const now = Date.now();
        const live = items
          .filter(
            (i) =>
              !i.sharedVia &&
              i.trashedAt === null &&
              !i.archivedAt &&
              (team === null ? i.teamId === null : i.teamId === team),
          )
          .sort((a, b) => b.updatedAt - a.updatedAt);
        const ids = new Set(live.map((i) => i.id));
        const byId = new Map(live.map((i) => [i.id, i]));
        const editorOf = (id: string) => {
          const e = events
            .filter((x) => x.itemId === id && x.type === 'edited')
            .sort((a, b) => b.occurredAt - a.occurredAt)[0];
          return e ? { id: e.actorId, name: e.actorName ?? null } : null;
        };
        // Its Trash as GET /trash lists it (a person's own holds what they archived, then deleted), the soonest due
        // first; its live items' links, each by its most open.
        const due = (i: Item) => trashPurgeDueAt(i.trashedAt!, i.purgeAt);
        const binned = items
          .filter(
            (i) =>
              !i.sharedVia &&
              i.trashedAt !== null &&
              (team === null ? i.teamId === null : i.teamId === team),
          )
          .sort((a, b) => due(a) - due(b));
        const soon = binned.filter((i) => trashLeavingSoon(i.trashedAt!, now, i.purgeAt));
        const rank = { edit: 3, participate: 2, view: 1 } as const;
        const linked = live.flatMap((item) => {
          const of = (seed.links ?? []).filter(
            (l) => l.itemId === item.id && (l.expiresAt === undefined || l.expiresAt > now),
          );
          if (of.length === 0) return [];
          const level = of.reduce<SpaceDashLinkLevel>(
            (best, l) => (rank[l.level] > rank[best] ? l.level : best),
            'view',
          );
          const exp = of.flatMap((l) => (l.expiresAt === undefined ? [] : [l.expiresAt]));
          return [
            {
              item: { ...item },
              level,
              public: of.some((l) => l.public),
              expiresAt: exp.length ? Math.min(...exp) : null,
            },
          ];
        });
        const flagged = (l: (typeof linked)[number]) =>
          l.public || l.level === 'edit' || (l.expiresAt !== null && l.expiresAt < now + 7 * 864e5);
        const count = (k: 'edit' | 'participate' | 'view' | 'public') =>
          linked.filter((l) => (k === 'public' ? l.public : !l.public && l.level === k)).length;
        return {
          trash: {
            count: spaceDashCount(binned.length),
            soon: soon.length,
            soonBy: soon.length ? Math.max(...soon.map(due)) : null,
            nextAt: binned[0] ? due(binned[0]) : null,
            items: binned.slice(0, SPACE_DASH_TRASH_MAX).map((i) => ({ ...i })),
          },
          links: {
            files: linked.length,
            edit: count('edit'),
            participate: count('participate'),
            view: count('view'),
            public: count('public'),
            items: [...linked]
              .sort((a, b) => Number(flagged(b)) - Number(flagged(a)))
              .slice(0, SPACE_DASH_LINKS_MAX),
          },
          items: spaceDashCount(live.length),
          added: spaceDashCount(live.filter((i) => i.createdAt >= now - SPACE_DASH_WEEK_MS).length),
          changed: spaceDashCount(
            live.filter((i) => i.updatedAt >= now - SPACE_DASH_WEEK_MS).length,
          ),
          today: spaceDashCount(live.filter((i) => i.updatedAt >= now - SPACE_DASH_DAY_MS).length),
          recent: live.slice(0, SPACE_DASH_RECENT_MAX).map((item) => ({
            item: { ...item },
            editedAt: item.updatedAt,
            editor: editorOf(item.id),
          })),
          activity: events
            .filter((e) => e.itemId !== null && ids.has(e.itemId) && isSpaceActivityType(e.type))
            .sort((a, b) => b.occurredAt - a.occurredAt)
            .slice(0, SPACE_DASH_ACTIVITY_MAX)
            .map((e) => ({
              id: e.id,
              type: e.type as SpaceActivityType,
              at: e.occurredAt,
              editor: e.actorId ? { id: e.actorId, name: e.actorName ?? null } : null,
              item: { ...byId.get(e.itemId!)! },
            })),
          // Live Now's rows, every space's: the seeded ones.
          ...(home.live.length > 0
            ? { live: home.live.map((l) => ({ ...l, item: { ...l.item } })) }
            : {}),
        };
      }),

    pinItem: (id: string, replace?: string) =>
      answer('pinItem', replace === undefined ? [id] : [id, replace], undefined, () => {
        find(id);
        if (pins.includes(id)) return;
        if (replace !== undefined && pins.includes(replace)) {
          pins.splice(pins.indexOf(replace), 1, id);
          return;
        }
        if (pins.length >= PINS_MAX) throw new IndexError(409, 'pins_full');
        pins.push(id);
      }),
    unpinItem: (id: string) =>
      answer('unpinItem', [id], undefined, () => {
        const at = pins.indexOf(id);
        if (at >= 0) pins.splice(at, 1);
      }),
    orderPins: (order: readonly string[]) =>
      answer('orderPins', [order], undefined, () => {
        pins.splice(0, pins.length, ...order.filter((id) => pins.includes(id)));
      }),
    saveHomeLayout: (layout: HomeLayout) =>
      answer('saveHomeLayout', [layout], undefined, () => {
        home.layout = { main: [...layout.main], side: [...layout.side] };
      }),
    resetHomeLayout: () =>
      answer('resetHomeLayout', [], undefined, () => {
        home.layout = null;
      }),
    folderPreviews: (
      ids: readonly string[],
      query: { app?: App } = {},
      options: { signal?: AbortSignal } = {},
    ) =>
      answer('folderPreviews', [ids, query], options.signal, () => ({
        previews: ids
          .filter((id) => folders.some((f) => f.id === id))
          .map((folderId) => {
            const inside = items
              .filter(
                (i) =>
                  i.folderId === folderId &&
                  i.trashedAt === null &&
                  (!query.app || i.app === query.app),
              )
              .sort((a, b) => b.updatedAt - a.updatedAt);
            // Every app's live items in the folder and every folder under it, as the index counts them.
            const tree = new Set([folderId]);
            for (let grew = true; grew;) {
              grew = false;
              for (const f of folders)
                if (f.parentId && tree.has(f.parentId) && !tree.has(f.id)) {
                  tree.add(f.id);
                  grew = true;
                }
            }
            const apps: Partial<Record<App, number>> = {};
            for (const i of items)
              if (i.folderId && tree.has(i.folderId) && i.trashedAt === null)
                apps[i.app] = (apps[i.app] ?? 0) + 1;
            return {
              folderId,
              itemCount: inside.length,
              items: inside.slice(0, 4).map((i) => ({ ...i })),
              apps,
            };
          }),
      })),
    inbox: (query: { app?: App } = {}, options: { signal?: AbortSignal } = {}) =>
      answer('inbox', [query], options.signal, () => ({
        threads: inbox.threads.filter((t) => !query.app || t.app === query.app),
        actions: inbox.actions.filter((a) => !query.app || a.app === query.app),
        forms: inbox.forms.filter((f) => !query.app || f.app === query.app),
        accessRequests: (inbox.accessRequests ?? []).filter(
          (r) => !query.app || r.app === query.app,
        ),
        suggestions: (inbox.suggestions ?? []).filter((r) => !query.app || r.app === query.app),
        updates: (inbox.updates ?? []).filter((u) => !query.app || u.app === query.app),
        calls: (inbox.calls ?? []).filter((c) => !query.app || c.app === query.app),
        notices: (inbox.notices ?? []).filter((n) => !query.app || n.app === query.app),
        cardNotices: (inbox.cardNotices ?? []).filter((n) => !query.app || n.app === query.app),
        courses: (inbox.courses ?? []).filter((c) => !query.app || c.app === query.app),
        signOffs: (inbox.signOffs ?? []).filter((o) => !query.app || o.app === query.app),
        // The read state the index keeps for an account (inbox-reading.md), when a test sets it.
        ...(inbox.read
          ? {
              read: {
                before: inbox.read.before,
                at: { ...inbox.read.at },
                ...(inbox.read.done ? { done: { ...inbox.read.done } } : {}),
                ...(inbox.read.snoozed ? { snoozed: { ...inbox.read.snoozed } } : {}),
              },
            }
          : {}),
      })),
    // PUT /inbox/read: kept as the index keeps it.
    markInbox: (change: InboxReadChange) =>
      answer('markInbox', [change], undefined, () => {
        const read = (inbox.read ??= { before: 0, at: {} });
        if (change.all) {
          read.before = Date.now();
          read.at = {};
        }
        for (const r of change.read ?? []) read.at[r.key] = Math.max(r.at, read.at[r.key] ?? 0);
        for (const key of change.unread ?? []) read.at[key] = 0;
        for (const r of change.done ?? []) (read.done ??= {})[r.key] = r.at;
        for (const key of change.undone ?? []) delete read.done?.[key];
        for (const r of change.snooze ?? []) (read.snoozed ??= {})[r.key] = r.until;
        for (const key of change.unsnooze ?? []) delete read.snoozed?.[key];
        return undefined;
      }),
    // Request Access (request-access.md): a grant or a decline closes the open request.
    grantAccessRequest: (itemId: string, requestId: string, input: { level?: string } = {}) =>
      answer('grantAccessRequest', [itemId, requestId, input], undefined, () => {
        inbox.accessRequests = (inbox.accessRequests ?? []).filter((r) => r.id !== requestId);
        return { link: { code: 'granted', level: input.level ?? 'view' } };
      }),
    declineAccessRequest: (itemId: string, requestId: string) =>
      answer('declineAccessRequest', [itemId, requestId], undefined, () => {
        inbox.accessRequests = (inbox.accessRequests ?? []).filter((r) => r.id !== requestId);
      }),
    itemHistory: (
      itemId: string,
      query: HistoryQuery = {},
      options: { signal?: AbortSignal } = {},
    ) =>
      answer('itemHistory', [itemId, query], options.signal, () => {
        const mine = events
          .filter((e) => e.itemId === itemId)
          .sort((a, b) => b.occurredAt - a.occurredAt);
        const { slice, next } = page(mine, query.limit ?? 30, query.cursor);
        return { events: slice, nextCursor: next };
      }),
    getItem: (id: string) => answer('getItem', [id], undefined, () => ({ item: { ...find(id) } })),
    // Those of the ids the fake holds, in the order asked: one it doesn't hold is left out, as one out of reach is.
    lookupItems: (ids: readonly string[]) =>
      answer('lookupItems', [ids], undefined, () => ({
        items: ids.flatMap((id) => {
          const item = items.find((i) => i.id === id);
          return item ? [{ ...item }] : [];
        }),
      })),
    updateItem: (id: string, input: Partial<Item>) =>
      answer('updateItem', [id, input], undefined, () => {
        const item = find(id);
        // Naming a place moves an archived one out (the index's PATCH).
        const out = item.archivedAt && ('folderId' in input || 'teamId' in input);
        Object.assign(item, input, out ? { archivedAt: null } : {});
        return { item: { ...item } };
      }),
    archiveItem: (id: string) =>
      answer('archiveItem', [id], undefined, () => {
        const item = find(id);
        if (item.ownerId !== 'user_me') throw new IndexError(403, 'not_owner');
        Object.assign(item, {
          archivedAt: Date.now(),
          folderId: null,
          teamId: null,
          lastOpenedAt: null,
          hiddenFromRecent: false,
        });
        return { item: { ...item } };
      }),
    hideFromRecent: (id: string) =>
      answer('hideFromRecent', [id], undefined, () => {
        find(id).hiddenFromRecent = true;
      }),
    showInRecent: (id: string) =>
      answer('showInRecent', [id], undefined, () => {
        find(id).hiddenFromRecent = false;
      }),
    deleteItem: (id: string, options: { permanent?: boolean } = {}) =>
      answer('deleteItem', [id, options], undefined, () => {
        if (options.permanent) items.splice(items.indexOf(find(id)), 1);
        else Object.assign(find(id), { trashedAt: Date.now(), trashReason: 'deleted' });
      }),
    restoreItem: (id: string) =>
      answer('restoreItem', [id], undefined, () => {
        const item = find(id);
        Object.assign(item, { trashedAt: null, trashReason: null });
        return { item: { ...item } };
      }),
    copyItem: (id: string, input: { title?: string } = {}) =>
      answer('copyItem', [id, input], undefined, () => {
        const from = find(id);
        const copy = { ...from, id: `${from.id}-copy`, title: input.title ?? from.title };
        items.unshift(copy);
        return { item: { ...copy } };
      }),
    // Dismissed: the item leaves the person's Shared list (and its count), as the index's DELETE /shared/:id does.
    removeShared: (id: string) =>
      answer('removeShared', [id], undefined, () => {
        const at = items.findIndex((i) => i.id === id && i.sharedVia);
        if (at >= 0) items.splice(at, 1);
      }),
    emptyTrash: (query: { team?: string; app?: App } = {}) =>
      answer('emptyTrash', [query], undefined, () => {
        const before = items.length;
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i]!;
          if (it.trashedAt === null) continue;
          if ((it.teamId ?? undefined) !== query.team) continue;
          if (query.app && it.app !== query.app) continue;
          items.splice(i, 1);
        }
        return { purged: before - items.length };
      }),
    createFolder: (input: {
      id?: string;
      name: string;
      parentId?: string | null;
      teamId?: string | null;
    }) =>
      answer('createFolder', [input], undefined, () => {
        const folder: Folder = {
          id: input.id ?? `folder-${folders.length}`,
          name: input.name,
          parentId: input.parentId ?? null,
          teamId: input.teamId ?? null,
          ownerId: 'user_me',
          createdAt: 1,
          updatedAt: 1,
        };
        folders.push(folder);
        return { folder: { ...folder } };
      }),
    updateFolder: (id: string, input: UpdateFolderInput) =>
      answer('updateFolder', [id, input], undefined, () => {
        const folder = folders.find((f) => f.id === id)!;
        const { expect: _expect, undo: _undo, ...change } = input;
        const across = change.teamId !== undefined && change.teamId !== folder.teamId;
        if (!across) {
          Object.assign(folder, change);
          return { folder: { ...folder } };
        }
        // As the index does: everything in it goes to the other space too.
        const inside = new Set([id]);
        for (let grew = true; grew;) {
          grew = false;
          for (const f of folders)
            if (f.parentId && inside.has(f.parentId) && !inside.has(f.id)) {
              inside.add(f.id);
              grew = true;
            }
        }
        const teamId = change.teamId ?? null;
        for (const f of folders) if (inside.has(f.id)) f.teamId = teamId;
        const files = items.filter((i) => i.folderId && inside.has(i.folderId));
        for (const i of files) i.teamId = teamId;
        Object.assign(folder, change);
        return {
          folder: { ...folder },
          moved: { id: `move-${++moves}`, files: files.length, folders: inside.size - 1 },
        };
      }),
    planFolderMove: (id: string, teamId: string | null, o: { signal?: AbortSignal } = {}) =>
      answer('planFolderMove', [id, teamId], o.signal, () => ({ plan: { ...folderPlan } })),
    deleteFolder: (id: string) =>
      answer('deleteFolder', [id], undefined, () => {
        // As the index does: the folder's children (folders and items) move up a level.
        const parentId = folders.find((f) => f.id === id)?.parentId ?? null;
        for (const f of folders) if (f.parentId === id) f.parentId = parentId;
        for (const i of items) if (i.folderId === id) i.folderId = parentId;
        folders.splice(
          folders.findIndex((f) => f.id === id),
          1,
        );
      }),
    listPlacementDefaults: () =>
      answer('listPlacementDefaults', [], undefined, () => ({
        defaults: [...placementDefaults].map(([key, folderId]) => ({ key, folderId })),
      })),
    setPlacementDefault: (key: string, folderId: string) =>
      answer('setPlacementDefault', [key, folderId], undefined, () => {
        placementDefaults.set(key, folderId);
      }),
    clearPlacementDefault: (key: string) =>
      answer('clearPlacementDefault', [key], undefined, () => {
        placementDefaults.delete(key);
      }),
    listShareLinks: (id: string) =>
      answer('listShareLinks', [id], undefined, () => ({ links: [], passwordSet: false })),
    teamAudit: (query: TeamAuditQuery, options: { signal?: AbortSignal } = {}) =>
      answer('teamAudit', [query], options.signal, () => {
        const rows = audit
          .filter(
            (e) =>
              e.team === query.team &&
              (!query.person || e.actor?.id === query.person) &&
              (!query.kind || e.type === query.kind) &&
              (query.from === undefined || e.occurredAt >= query.from) &&
              (query.to === undefined || e.occurredAt < query.to),
          )
          .map(({ team: _team, ...e }) => e);
        const { slice, next } = page(rows, query.limit, query.cursor);
        return { events: slice, nextCursor: next };
      }),
    teamAuditCsv: (query: Omit<TeamAuditQuery, 'limit'>) =>
      answer('teamAuditCsv', [query], undefined, () => {
        const at = query.cursor ? Number(query.cursor) : 0;
        return {
          csv: auditFiles[at] ?? '',
          nextCursor: at + 1 < auditFiles.length ? String(at + 1) : null,
        };
      }),
  } as unknown as IndexClient;

  return {
    client,
    items,
    folders,
    folderPlan,
    placementDefaults,
    inbox,
    events,
    audit,
    auditFiles,
    calls,
    fail,
    hold,
    release: () => {
      const run = waiting;
      waiting = [];
      hold.clear();
      for (const go of run) go();
    },
    count: (method) => calls.filter((c) => c.method === method).length,
    pins,
    home,
    itemCalls,
  };
}
