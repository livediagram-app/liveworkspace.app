// Per-tab calls: lazy load, upsert (the autosave path), the unload flush, the comment endpoints, linking a tab into
// another item, and delete (each product's docs/specs/006-*/per-tab-storage.md). Every editor's lib/api/tabs.ts binds
// this once with its api core, its item path (`documents`, `designs`, `projects`), its offline store and the few
// places its copy had drifted, and keeps only its own extra calls.
import { forgetTabCopy, noteTabCopied, noteTabStamp } from './tab-stamps';
import {
  TAB_BASE_REV_HEADER,
  TAB_STALE_BASE,
  elementsDigestSync,
} from '@liveworkspace/api-schema/tab-delta';
import { dedupeInFlight } from '../dedupe';
import { elementsWithOwnSaves } from '../own-unanswered-saves';
import { createTabDeltaSaves, type TabDeltaConfig } from './tab-delta-save';
import {
  createTabDrafts,
  draftChangesOver,
  type TabDraftEvent,
  type TabDraftStore,
} from './tab-drafts';
import { isMoving, movedTo, whileItStays } from '../offline/item-moves';
import { TabStaleError } from './tab-stale';
import { createTabThreadCalls } from './tab-thread-calls';
import { createUnansweredSaves } from './tab-unanswered';

type ApiHeaders = (
  ownerId: string,
  opts?: { share?: string | null; body?: boolean; extra?: Record<string, string> },
) => Promise<HeadersInit>;

// The tab fields the calls read.
type TabBase = {
  id: string;
  folder?: string;
  folderColor?: string;
  elements: { type: string }[];
};

/** One tab's entry in the item's metadata save (`PUT /api/<items>/:id`). */
export type MetaTabEntry = { id: string; folder?: string; folderColor?: string | null } & Record<
  string,
  unknown
>;

/** The metadata save's tab list, the same from the debounced save and the unload flush: each tab's id and folder, a
 *  foldered tab's colour (null for Automatic, tab-folders.md "Persistence & realtime"; a loose tab has none), and what
 *  `extra` adds (liveknowledge: a page's `parent`, page-tree.md "Storage"). A field left out keeps the stored one, so
 *  a list that dropped one lost the change it carried. */
export function metaTabEntries<T extends { id: string; folder?: string; folderColor?: string }>(
  tabs: readonly T[],
  extra?: (tab: T) => Record<string, unknown>,
): MetaTabEntry[] {
  return tabs.map((t) => ({
    ...extra?.(t),
    id: t.id,
    folder: t.folder,
    ...(t.folder ? { folderColor: t.folderColor ?? null } : {}),
  }));
}

export type TabCallsConfig<Tab extends TabBase, NoGrant> = {
  core: {
    API_BASE: string;
    apiFetch: (input: string, init?: RequestInit, opts?: NoGrant) => Promise<Response>;
    apiHeaders: ApiHeaders;
    expectOk: <T>(res: Response, action: string) => Promise<T>;
    expectOkOrNull: <T>(res: Response, action: string) => Promise<T | null>;
    expectOkVoid: (res: Response, action: string) => Promise<void>;
    apiDelete: (
      url: string,
      ownerId: string,
      opts: { action: string; share?: string | null },
    ) => Promise<void>;
    tabForWire: (tab: Tab) => unknown;
    saveTimeoutSignal: (body: string) => AbortSignal;
  };
  // The item's collection in the api's paths, and its id's name in the tab the api answers.
  itemPath: string;
  idKey: string;
  changesetSeenHeader: string;
  offline: {
    isOfflineId: (id: string) => Promise<boolean>;
    isOfflineIdSync: (id: string) => boolean;
    loadTab: (id: string, tabId: string) => Promise<Tab | null>;
    // `base`: the tab as last saved from here.
    // `apart`: what is put there is not what the screen shows, so the next save is made over what is stored again.
    saveTab: (
      id: string,
      tab: Tab,
      now: number,
      base?: Tab,
      opts?: { apart: boolean },
    ) => Promise<void>;
    // The tab with its pictures inside it, as an Offline tab carries them: asked of a tab this page had from the server,
    // whose pictures go some time after the server's copy. Absent where tabs hold none.
    withPictures?: (ownerId: string, itemId: string, tab: Tab) => Promise<Tab>;
    deleteTab: (id: string, tabId: string, now: number) => Promise<void>;
    // What is unsaved as the page goes, kept before it can (offline/unsaved-edits).
    flush: (
      id: string,
      change: {
        tabs: Tab[];
        deletedIds: string[];
        meta?: { name?: string; tabs: MetaTabEntry[] };
      },
      now: number,
      // The tabs as last saved from here.
      bases?: readonly Tab[],
    ) => void;
    // This browser counts an offline item's opens, since the server never sees it.
    recordOpen: (id: string, now: number) => Promise<unknown>;
  };
  // How a read declares itself an open of the item, for the reader's Home: a header on the tab read, or a call of
  // its own beside it (the index's recordOpen).
  openHeader?: string;
  onOpen?: (itemId: string, shareCode: string | null) => void;
  // Coerce what the store holds into what the editor renders (tables to rectangular grids); absent, as stored.
  normalizeElement?: (el: Tab['elements'][number]) => Tab['elements'][number];
  // The header a save's change summary rides in, where the product sends one.
  saveChangesHeader?: string;
  // The unload flush's headers, built synchronously; null skips the flush.
  unloadHeaders: (
    ownerId: string,
    itemId: string,
    shareCode: string | null,
  ) => Record<string, string> | null;
  // Whether a body may go as keepalive now. Absent, each flush keeps its own 60 KB budget.
  takeKeepalive?: (body: string | undefined) => boolean;
  // The unload flush's requests go at once, with the grant they hold.
  noGrantWait: NoGrant;
  // Delta saves (livediagram's docs/specs/006-document/delta-saves.md): the product's element diff. Absent, every
  // save sends the whole tab and no base copy is held.
  delta?: TabDeltaConfig<Tab['elements'][number] & { id: string }>;
  // More of a tab that rides the metadata save beside its id and folder, as the autosave's `metaTabFields` (liveknowledge:
  // a page's `parent`), so the unload flush's metadata save carries it too.
  metaTabFields?: (tab: Tab) => Record<string, unknown>;
  // Drafts of the unload flush's tabs (delta-saves.md "Drafts of unsaved changes"), with `delta` only: the browser
  // storage they live in. Absent, no draft is kept or read.
  drafts?: TabDraftStore;
};

export type { AddedComment } from './tab-thread-calls';

// The keepalive bodies one unload flush sends at most: browsers allow 64 KB in all per page; the rest is headroom
// for another keepalive request in flight. Safe range: 32 KB to 63 KB.
const KEEPALIVE_BUDGET_BYTES = 60 * 1024;

// What a draft made over no copy of the server's is stamped with: no tab is ever stored at it.
const NO_REV = Number.MAX_SAFE_INTEGER;

// The headers an unload request about one item carries, built synchronously: identity, the share link, the held
// grant and the share password. Null for a signed-in owner with no cached token, whose requests would only 401.
export function createUnloadHeaders(deps: {
  identityHeaders: (ownerId: string, token: string | null) => Record<string, string>;
  getLastKnownToken: () => string | null;
  heldGrant: (itemId: string, share: { code: string } | null) => string | null;
  grantHeader: string;
  getSessionSharePassword: () => string | null;
}) {
  return (
    ownerId: string,
    itemId: string,
    shareCode: string | null,
  ): Record<string, string> | null => {
    let base: Record<string, string>;
    try {
      base = deps.identityHeaders(ownerId, deps.getLastKnownToken());
    } catch {
      console.warn('[save] unload flush skipped: no session token for a signed-in owner');
      return null;
    }
    if (shareCode) base['X-Share-Code'] = shareCode;
    const grant = deps.heldGrant(itemId, shareCode ? { code: shareCode } : null);
    if (grant) base[deps.grantHeader] = grant;
    // The share password is a synchronous session read too: without it an edit-role visitor's flush 403s on a
    // protected item, losing the final debounce window's edits.
    const sharePassword = deps.getSessionSharePassword();
    if (sharePassword) base['X-Share-Password'] = sharePassword;
    return base;
  };
}

/** A tab as the editor shows it and the revision stored; `hold`, for a load asked not to, makes it the copy the next
 *  save is made over. `unanswered` is this editor's own saves of the tab that the copy may hold and the save baseline
 *  does not (baseWithOwnSaves); absent when there are none. */
export type LoadedTab<Tab> = {
  tab: Tab;
  rev: number;
  hold?: () => void;
  unanswered?: readonly Tab[];
};

// Whether a guarded whole save was refused for a newer stored copy.
async function isStaleRefusal(res: Response): Promise<boolean> {
  if (res.status !== 409) return false;
  try {
    return ((await res.clone().json()) as { error?: unknown }).error === TAB_STALE_BASE;
  } catch {
    return false;
  }
}

// The revision a save wrote and the elements it stored, from the tab the api echoes; null when the answer names none.
async function savedEchoOf(
  res: Response,
): Promise<{ rev: number | null; elements: unknown[] | null; updatedAt?: unknown }> {
  try {
    const body = (await res.json()) as {
      tab?: { rev?: unknown; elements?: unknown; updatedAt?: unknown };
    };
    const rev = body.tab?.rev;
    const elements = body.tab?.elements;
    return {
      rev: typeof rev === 'number' ? rev : null,
      elements: Array.isArray(elements) ? elements : null,
      updatedAt: body.tab?.updatedAt,
    };
  } catch {
    return { rev: null, elements: null };
  }
}

export function createTabCalls<Tab extends TabBase, NoGrant, Summary>(
  config: TabCallsConfig<Tab, NoGrant>,
) {
  const { core, offline, itemPath } = config;
  type DeltaElement = Tab['elements'][number] & { id: string };
  // The base copies and the delta save, only for a product that sends deltas.
  const deltas = config.delta
    ? createTabDeltaSaves<DeltaElement>({
        diff: config.delta.diff,
        fetch: (url, init) => core.apiFetch(url, init),
        expectOkVoid: (res, action) => core.expectOkVoid(res, action),
        saveTimeoutSignal: (body) => core.saveTimeoutSignal(body),
      })
    : null;
  // The saves sent from here whose answer never came (delta-saves.md "A save nobody answered").
  const unanswered = createUnansweredSaves<Tab, DeltaElement>();
  // The unload flush's drafts, only beside delta saves: a draft is stamped with its base copy's revision.
  const drafts = deltas && config.drafts ? createTabDrafts<Tab>(config.drafts) : null;

  // The tabs on screen whose copy is this browser's record, by item and tab: once the item has moved to the server, a
  // save of one is made over what the server holds (offline-mode.md "Edits made while it moves").
  const keptHere = new Set<string>();
  const copyKey = (itemId: string, tabId: string) => `${itemId}␟${tabId}`;
  const nowKeptHere = (itemId: string, tabId: string) => {
    keptHere.add(copyKey(itemId, tabId));
    forgetTabCopy(itemId, tabId);
  };

  // An Offline tab and what this browser's drafts hold of it: an edit sent to the server as its page closed, while the
  // item was on its way here, may have missed both copies.
  async function loadKeptTab(
    ownerId: string,
    itemId: string,
    tabId: string,
    draft: boolean,
  ): Promise<LoadedTab<Tab> | null> {
    const draftRead = drafts && draft ? drafts.read(ownerId, itemId, tabId) : null;
    const tab = await offline.loadTab(itemId, tabId);
    if (!tab) return null;
    nowKeptHere(itemId, tabId);
    // No revision of the server's is the record's: the draft is judged by what it changed alone.
    if (drafts && draftRead)
      drafts.settle(ownerId, itemId, tabId, await draftRead, {
        rev: -1,
        elements: tab.elements,
        tab: tab,
      });
    return { tab, rev: 0 };
  }

  // The full tab payload, elements and per-tab metadata, pulled lazily when the user opens a tab. `open` declares
  // this read an open of the item, for the reader's Home: only the editor's first-tab read sets it. The tab's
  // revision rides beside it, never inside it; an offline tab has none (0). `draft` reads this browser's draft of
  // the tab beside it and decides on it (delta-saves.md "Drafts of unsaved changes"): the editor's own loads only.
  async function loadTabRevisioned(
    ownerId: string,
    itemId: string,
    tabId: string,
    shareCode: string | null,
    opts: { open?: boolean; draft?: boolean; hold?: boolean } = {},
  ): Promise<LoadedTab<Tab> | null> {
    if (await offline.isOfflineId(itemId)) {
      if (opts.open) void offline.recordOpen(itemId, Date.now());
      return loadKeptTab(ownerId, itemId, tabId, opts.draft === true);
    }
    if (opts.open) config.onOpen?.(itemId, shareCode);
    const openHeaders =
      opts.open && config.openHeader ? { extra: { [config.openHeader]: '1' } } : {};
    // Read beside the tab's own GET, so the draft costs the load no wait of its own.
    const draftRead = drafts && opts.draft ? drafts.read(ownerId, itemId, tabId) : null;
    const res = await core.apiFetch(`${core.API_BASE}/${itemPath}/${itemId}/tabs/${tabId}`, {
      headers: await core.apiHeaders(ownerId, { share: shareCode, ...openHeaders }),
    });
    const body = await core.expectOkOrNull<{ tab: Record<string, unknown> }>(res, 'load tab');
    // Not on the server: a tab of this browser's alone, which the next save makes there.
    if (!body) keptHere.delete(copyKey(itemId, tabId));
    if (!body) return null;
    const { [config.idKey]: _id, orderIndex: _oi, updatedAt, rev, ...rest } = body.tab;
    void _id;
    void _oi;
    const clientTab = rest as unknown as Tab;
    const stored = clientTab.elements;
    // The base copy is the elements as stored, so it is taken before the load's own fixes below. With `hold: false`
    // the caller holds it once the copy is on screen: until then a save is still made over the older one.
    const hold = () => {
      keptHere.delete(copyKey(itemId, tabId));
      noteTabStamp(itemId, tabId, updatedAt);
      noteTabCopied(itemId, tabId, typeof rev === 'number' ? rev : null);
      if (deltas && typeof rev === 'number' && Array.isArray(stored)) {
        deltas.hold(itemId, tabId, rev, stored as DeltaElement[]);
        unanswered.moved(itemId, tabId, rev);
      }
    };
    if (opts.hold !== false) hold();
    // Coerce on load: this is the single boundary where stored elements enter the editor, so a legacy or
    // hand-edited row cannot reach the renderer and break it. A no-op for the common case.
    const normalizeTab = (tab: Tab): Tab => {
      const normalize = config.normalizeElement;
      if (!normalize || !tab.elements.some((el) => el.type === 'table')) return tab;
      return {
        ...tab,
        elements: tab.elements.map((el) => (el.type === 'table' ? normalize(el) : el)),
      };
    };
    const shown = normalizeTab(clientTab);
    // This browser's draft of the tab, judged against the revision and elements as stored; one put back waits for
    // the editor (takeDraftReplay), one overtaken is announced (onDraft).
    if (drafts && draftRead && typeof rev === 'number' && Array.isArray(stored)) {
      drafts.settle(
        ownerId,
        itemId,
        tabId,
        await draftRead,
        { rev, elements: stored, tab: clientTab },
        normalizeTab,
      );
    }
    const own = opts.hold === false ? unanswered.of(itemId, tabId).map((save) => save.tab) : [];
    // An api older than tab revisions answers none: nothing held, so every changeset is news.
    return {
      tab: shown,
      rev: typeof rev === 'number' ? rev : 0,
      ...(opts.hold === false ? { hold } : {}),
      ...(own.length > 0 ? { unanswered: own } : {}),
    };
  }
  const loadTabDeduped = dedupeInFlight<
    Parameters<typeof loadTabRevisioned>,
    LoadedTab<Tab> | null
  >(
    loadTabRevisioned,
    // The open marker is part of the key: an unmarked load already in flight must not swallow the editor's marked
    // one, or the open would never be recorded.
    (ownerId, itemId, tabId, shareCode, opts) =>
      `${ownerId}␟${itemId}␟${tabId}␟${shareCode ?? ''}␟${opts?.open ? 'open' : ''}␟${opts?.draft ? 'draft' : ''}␟${opts?.hold === false ? 'unheld' : ''}`,
  );

  // The tab alone, for callers that need no revision (a duplicate, Take Offline, the Drive mirror).
  // Never the copy a save is made over: what it reads is not what the editor shows.
  async function loadTab(...args: Parameters<typeof loadTabRevisioned>): Promise<Tab | null> {
    const [ownerId, itemId, tabId, shareCode, opts] = args;
    const loaded = await loadTabDeduped(ownerId, itemId, tabId, shareCode, {
      ...opts,
      hold: false,
    });
    return loaded?.tab ?? null;
  }

  // Upsert a single tab: the active edit path. `allowEmpty` opts into overwriting a stored tab that has content
  // with an empty one (`X-Allow-Empty: 1`, the per-tab storage data-loss backstop), set only when the tab's content
  // was authoritatively loaded. `roomCursor` is where this client stood in the realtime room when it took the
  // snapshot; `changesetSeen` the highest changeset revision applied to this tab here.
  const saveTab = (
    ownerId: string,
    itemId: string,
    tab: Tab,
    shareCode: string | null = null,
    opts: SaveOptions = {},
  ): Promise<number | null> =>
    whileItStays(itemId, () => saveTabWhereItIs(ownerId, itemId, tab, shareCode, opts));

  type SaveOptions = {
    allowEmpty?: boolean;
    roomCursor?: { epoch: string; seq: number } | null;
    changesetSeen?: number;
    saveChanges?: string | null;
    // Throw TabStaleError rather than write over a copy someone else saved since the one on screen here.
    refuseStale?: boolean;
    // The tab as last saved from here, which an Offline save is made over.
    base?: Tab;
  };

  async function saveTabWhereItIs(
    ownerId: string,
    itemId: string,
    tab: Tab,
    shareCode: string | null,
    opts: SaveOptions,
  ): Promise<number | null> {
    if (await offline.isOfflineId(itemId)) {
      const own =
        offline.withPictures && !keptHere.has(copyKey(itemId, tab.id))
          ? // One that can't be had stays named, as it is on screen.
            await offline.withPictures(ownerId, itemId, tab).catch(() => tab)
          : tab;
      await offline.saveTab(itemId, own, Date.now(), opts.base, { apart: own !== tab });
      nowKeptHere(itemId, tab.id);
      return null;
    }
    // The first save since the item moved to the server: another tab may have edited it there or here, so the copy
    // stored is read and this edit put on it, as for any copy someone else saved.
    if (opts.refuseStale && keptHere.has(copyKey(itemId, tab.id))) throw new TabStaleError(tab.id);
    const headers = new Headers(await core.apiHeaders(ownerId, { share: shareCode, body: true }));
    if (opts.allowEmpty) headers.set('X-Allow-Empty', '1');
    if (opts.roomCursor) {
      headers.set('X-Room-Cursor', `${opts.roomCursor.epoch}:${opts.roomCursor.seq}`);
    }
    if (opts.changesetSeen !== undefined) {
      headers.set(config.changesetSeenHeader, String(opts.changesetSeen));
    }
    if (opts.saveChanges && config.saveChangesHeader) {
      headers.set(config.saveChangesHeader, opts.saveChanges);
    }
    const baseRev = opts.refuseStale ? (deltas?.revOf(itemId, tab.id) ?? null) : null;
    if (baseRev !== null) headers.set(TAB_BASE_REV_HEADER, String(baseRev));
    const wire = core.tabForWire(tab);
    const url = `${core.API_BASE}/${itemPath}/${itemId}/tabs/${tab.id}`;
    // A draft kept before this save started is in what it sends, so it goes once the save lands.
    const startedAt = drafts?.saveStarted() ?? 0;
    const landed = (rev: number | null) => {
      drafts?.saveLanded(ownerId, itemId, tab.id, startedAt);
      return rev;
    };
    const wireElements = (wire as { elements: DeltaElement[] }).elements;
    const over = deltas?.revOf(itemId, tab.id) ?? null;
    const send = async (): Promise<number | null> => {
      if (deltas) {
        // A delta when one is held and worth sending; null (no base, too large, or refused) saves whole below.
        const sent = await deltas.send({
          itemId,
          tabId: tab.id,
          url,
          tab: wire as { elements: DeltaElement[] },
          headers,
          refuseStale: opts.refuseStale,
        });
        if (sent) return sent.rev;
      }
      const body = JSON.stringify(wire);
      const res = await core.apiFetch(url, {
        method: 'PUT',
        headers,
        body,
        // A hung save would hold every later save of this tab behind it (saveTimeoutMs).
        signal: core.saveTimeoutSignal(body),
      });
      if (baseRev !== null && (await isStaleRefusal(res))) throw new TabStaleError(tab.id);
      await core.expectOkVoid(res, 'save tab');
      const echo = await savedEchoOf(res);
      noteTabStamp(itemId, tab.id, echo.updatedAt);
      if (echo.rev !== null) deltas?.noteRev(itemId, tab.id, echo.rev);
      // The echo is what the api stored, merges and all: the next delta's base copy.
      if (deltas && echo.rev !== null && echo.elements) {
        deltas.holdEcho(itemId, tab.id, echo.rev, echo.elements as DeltaElement[], wireElements);
      }
      return echo.rev;
    };
    const rev = await unanswered.track(itemId, tab.id, { over, tab, elements: wireElements }, send);
    // The copy held here is what this save stored, and any save before it that nobody answered is in it.
    unanswered.moved(itemId, tab.id, rev ?? Infinity);
    // A save that could not be refused may have gone over one this page never saw.
    noteTabCopied(itemId, tab.id, baseRev === null ? null : rev);
    return landed(rev);
  }

  // The last-ditch unload flush of pending tab/meta writes, so a fast edit then reload doesn't lose changes. A
  // `beforeunload` handler can't await, and the account token provider is async, so this builds headers
  // synchronously and uses `keepalive` to let each request outlive the teardown. A tab with a base copy goes as a
  // delta, planned synchronously, when it fits the keepalive budget (delta saves). Callers pass an already-diffed
  // change set; empty sets fire nothing. Only tabs whose content is authoritative in memory (`loadedTabIds`) may
  // authorise an empty-body overwrite.
  function flushSavesBeacon(args: {
    ownerId: string;
    itemId: string;
    shareCode: string | null;
    changedTabs: Tab[];
    deletedIds: string[];
    loadedTabIds: Set<string>;
    orderChanged: boolean;
    nameChanged: boolean;
    name: string;
    tabs: Tab[];
    changesetSeen?: ReadonlyMap<string, number>;
    saveChanges?: ReadonlyMap<string, string>;
    // The save baseline (the autosave's last saved tabs): a draft keeps what each tab changed over it, so the next
    // load can put the change onto a newer copy that left it alone. Absent, a draft is judged by its elements alone.
    lastSavedTabs?: readonly Tab[];
  }): void {
    // Offline Mode: kept in this browser before the page can go, then written (offline/unsaved-edits). The rename and
    // tab order too, like the cloud branch below.
    const moved = movedTo(args.itemId);
    if (moved ? moved === 'here' : offline.isOfflineIdSync(args.itemId)) {
      offline.flush(
        args.itemId,
        {
          tabs: args.changedTabs,
          deletedIds: args.deletedIds,
          ...(args.orderChanged || args.nameChanged
            ? {
                meta: {
                  // Only a rename from here: with the order alone, another tab's may be newer.
                  ...(args.nameChanged ? { name: args.name } : {}),
                  tabs: metaTabEntries(args.tabs, config.metaTabFields),
                },
              }
            : {}),
        },
        Date.now(),
        args.lastSavedTabs,
      );
      return;
    }
    // Null when nothing can be sent (a signed-in session whose token lapsed): the drafts below are still kept, so the
    // edits come back on the next load once signed in again, rather than going with the page.
    const base = config.unloadHeaders(args.ownerId, args.itemId, args.shareCode);
    const jsonHeaders = { ...base, 'Content-Type': 'application/json' };
    // Browsers refuse keepalive bodies past 64 KB in all (per page). Keepalive while the bodies fit; past that, a
    // plain request, which still lands when the page lives on.
    let keepaliveLeft = KEEPALIVE_BUDGET_BYTES;
    const keepaliveFor =
      config.takeKeepalive ??
      ((body: string | undefined) => {
        const bytes = body ? new TextEncoder().encode(body).length : 0;
        if (bytes > keepaliveLeft) return false;
        keepaliveLeft -= bytes;
        return true;
      });
    const tabUrl = (tabId: string) => `${core.API_BASE}/${itemPath}/${args.itemId}/tabs/${tabId}`;
    for (const t of args.changedTabs) {
      const seen = args.changesetSeen?.get(t.id);
      const changes = config.saveChangesHeader ? args.saveChanges?.get(t.id) : undefined;
      const headers: Record<string, string> = {
        ...jsonHeaders,
        ...(args.loadedTabIds.has(t.id) ? { 'X-Allow-Empty': '1' } : {}),
        ...(seen !== undefined ? { [config.changesetSeenHeader]: String(seen) } : {}),
        ...(changes ? { [config.saveChangesHeader as string]: changes } : {}),
      };
      const wire = core.tabForWire(t);
      const url = tabUrl(t.id);
      // The whole body, made once: the draft keeps it too.
      let wholeBody: string | null = null;
      const bodyOf = () => (wholeBody ??= JSON.stringify(wire));
      // A delta where one is held and fits the keepalive budget, so a large tab's last edits outlive the page
      // (delta-saves.md "Unload"). Refused, the whole tab follows if the page is still here to send it.
      const planned = deltas?.planUnload({
        itemId: args.itemId,
        tabId: t.id,
        url,
        tab: wire as { elements: DeltaElement[] },
      });
      // A draft of what goes, over the base copy's revision, so an edit the api refuses or never gets comes back on
      // the next load (delta-saves.md "Drafts of unsaved changes"). Written before anything is sent.
      const over = keptHere.has(copyKey(args.itemId, t.id));
      // The item moved to the server since this tab read it here: no revision to go by, only what it changed.
      const baseRev = over ? NO_REV : drafts ? deltas?.base(args.itemId, t.id)?.rev : undefined;
      if (drafts && baseRev !== undefined) {
        // What this editor's own saves over that copy sent: the api may hold one of them by the next load.
        const own = unanswered
          .of(args.itemId, t.id)
          .filter((s) => s.over === baseRev && JSON.stringify(core.tabForWire(s.tab)) !== bodyOf())
          .map((s) => elementsDigestSync(s.elements));
        const before = args.lastSavedTabs?.find((s) => s.id === t.id);
        drafts.write(args.ownerId, args.itemId, t.id, {
          baseRev,
          tab: bodyOf(),
          changed: planned?.changed ?? null,
          removed: planned?.removed ?? null,
          ...(own.length > 0 ? { own } : {}),
          ...(before
            ? {
                over: draftChangesOver(
                  core.tabForWire(before) as Record<string, unknown>,
                  wire as Record<string, unknown>,
                ),
              }
            : {}),
        });
      }
      if (!base) continue;
      const startedAt = drafts?.saveStarted() ?? 0;
      // While the item moves, this may land in the copy that is about to go: the draft stays for the next load to judge.
      const moving = isMoving(args.itemId);
      const landed = () =>
        moving ? undefined : drafts?.saveLanded(args.ownerId, args.itemId, t.id, startedAt);
      const lastSaved = args.lastSavedTabs?.find((s) => s.id === t.id);
      const heldBase = over
        ? lastSaved
          ? { rev: NO_REV, elements: lastSaved.elements as DeltaElement[] }
          : null
        : (deltas?.base(args.itemId, t.id) ?? null);
      // A save still out lands first, or not at all: this one is made over the copy it stores, one revision on, or it
      // would be refused for the save it follows. It holds that save's edits too, so in either order nothing is lost.
      const out = unanswered.inFlight(args.itemId, t.id);
      const follows = out !== null && heldBase !== null && out.over === heldBase.rev;
      const knownRev = heldBase ? heldBase.rev + (follows ? 1 : 0) : null;
      const put = (body: string, over: number | null, keepalive: boolean) =>
        core.apiFetch(
          url,
          {
            method: 'PUT',
            headers: over === null ? headers : { ...headers, [TAB_BASE_REV_HEADER]: String(over) },
            body,
            keepalive,
          },
          config.noGrantWait,
        );
      // Someone else saved the tab since the copy these edits were made over ("A save over a newer copy"): where the
      // page lives on, the edits go onto the copy stored now, rather than over it. A copy that can't be read leaves
      // the draft to tell of it on the next load.
      const ontoStored = async () => {
        const read = await core.apiFetch(url, { headers: base }, config.noGrantWait);
        if (!read.ok) return;
        const stored = ((await read.json()) as { tab?: { rev?: unknown; elements?: unknown } }).tab;
        if (typeof stored?.rev !== 'number' || !Array.isArray(stored.elements)) return;
        const sent = unanswered.of(args.itemId, t.id).map((s) => s.elements);
        const elements = deltas?.onto(
          heldBase && {
            elements: elementsWithOwnSaves(
              heldBase.elements,
              sent,
              stored.elements as DeltaElement[],
            ),
          },
          (wire as { elements: DeltaElement[] }).elements,
          stored.elements as DeltaElement[],
        );
        if (!elements) return;
        // Made over a copy from before the move, a field goes only where it was changed here.
        const fields = over && lastSaved ? changedFields(lastSaved, t) : null;
        const tab = fields ? { ...stored, ...fields, elements } : { ...(wire as object), elements };
        const res = await put(JSON.stringify(tab), stored.rev, false);
        if (res.ok) landed();
      };
      // Never whole over a copy this tab has not read: onto it where the page lives on, else the draft tells of it.
      if (over) {
        void ontoStored().catch(() => {});
        continue;
      }
      const whole = (keepalive = keepaliveFor(bodyOf())) => {
        void put(bodyOf(), knownRev, keepalive)
          .then(async (res) => {
            if (res.ok) landed();
            else if (knownRev !== null && (await isStaleRefusal(res))) await ontoStored();
          })
          .catch(() => {});
      };
      // Behind a save still out, whole where it fits, which is stored whichever of the two lands first; a delta only
      // proves out over that save's copy.
      if (follows && keepaliveFor(bodyOf())) {
        whole(true);
        continue;
      }
      const delta = follows
        ? deltas?.planUnload({
            itemId: args.itemId,
            tabId: t.id,
            url,
            tab: wire as { elements: DeltaElement[] },
            over: { rev: out.over! + 1, elements: out.elements },
          })
        : planned;
      if (delta && keepaliveFor(delta.body)) {
        void core
          .apiFetch(
            delta.url,
            { method: 'POST', headers, body: delta.body, keepalive: true },
            config.noGrantWait,
          )
          .then((res) => delta.settle(res))
          .then((settled) => {
            // A copy newer than the base goes through the whole save's own check, and onto it.
            if (settled === 'refused') whole();
            else if (settled === 'saved') landed();
          })
          .catch(() => {});
        continue;
      }
      whole();
    }
    if (!base) return;
    for (const tabId of args.deletedIds) {
      void core
        .apiFetch(
          tabUrl(tabId),
          { method: 'DELETE', headers: base, keepalive: keepaliveFor(undefined) },
          config.noGrantWait,
        )
        .catch(() => {});
    }
    if (args.orderChanged || args.nameChanged) {
      // The same list as the debounced save's, so a folder colour or a page moved in the last moments is kept.
      const body = JSON.stringify({
        // Only a rename from here, as the debounced save: with the order alone, the stored name may be newer.
        ...(args.nameChanged ? { name: args.name } : {}),
        tabs: metaTabEntries(args.tabs, config.metaTabFields),
      });
      void core
        .apiFetch(
          `${core.API_BASE}/${itemPath}/${args.itemId}`,
          { method: 'PUT', headers: jsonHeaders, body, keepalive: keepaliveFor(body) },
          config.noGrantWait,
        )
        .catch(() => {});
    }
  }

  // The fields of `tab` that differ from `before`'s, as a save sends them.
  function changedFields(before: Tab, tab: Tab): Record<string, unknown> {
    const was = core.tabForWire(before) as Record<string, unknown>;
    const now = core.tabForWire(tab) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(now).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(was[key])),
    );
  }

  const deleteTab = (
    ownerId: string,
    itemId: string,
    tabId: string,
    shareCode: string | null = null,
  ): Promise<void> =>
    whileItStays(itemId, () => deleteTabWhereItIs(ownerId, itemId, tabId, shareCode));

  async function deleteTabWhereItIs(
    ownerId: string,
    itemId: string,
    tabId: string,
    shareCode: string | null,
  ): Promise<void> {
    if (await offline.isOfflineId(itemId)) return offline.deleteTab(itemId, tabId, Date.now());
    await core.apiDelete(`${core.API_BASE}/${itemPath}/${itemId}/tabs/${tabId}`, ownerId, {
      action: 'delete tab',
      share: shareCode,
    });
    forgetTabCopy(itemId, tabId);
  }

  // A peer's save moves the base copy (delta-saves.md): what this editor's save of `tabId` that wrote `rev`
  // announces to the room (the stored elements' digest, or null when no copy is held at `rev`), and a peer's
  // announcement taken over `tab` as this editor's baseline holds it.
  async function savedDigest(tabId: string, rev: number): Promise<string | null> {
    return deltas ? deltas.stampOf(tabId, rev) : null;
  }
  async function adoptPeerSave(
    itemId: string,
    tab: Tab,
    rev: number,
    digest: string,
  ): Promise<boolean> {
    if (!deltas || offline.isOfflineIdSync(itemId)) return false;
    const wire = core.tabForWire(tab) as { elements: DeltaElement[] };
    const adopted = await deltas.adopt(itemId, tab.id, rev, digest, wire.elements);
    if (adopted) unanswered.moved(itemId, tab.id, rev);
    return adopted;
  }

  // Drafts a load put back, for the editor to put on screen (takeDraftReplay), and every draft put back or dropped
  // (onDraft). Without drafts, nothing is ever put back.
  const takeDraftReplay = (ownerId: string, itemId: string, tabId: string): Tab | null =>
    drafts ? drafts.takeReplay(ownerId, itemId, tabId) : null;
  const discardDraft = (ownerId: string, itemId: string, tabId: string): void =>
    drafts?.discard(ownerId, itemId, tabId);
  const onDraft = (listener: (event: TabDraftEvent) => void): (() => void) =>
    drafts ? drafts.subscribe(listener) : () => {};

  return {
    ...createTabThreadCalls<Summary, NoGrant>({ core, itemPath }),
    loadTabRevisioned: loadTabDeduped,
    loadTab,
    saveTab,
    flushSavesBeacon,
    deleteTab,
    savedDigest,
    adoptPeerSave,
    takeDraftReplay,
    discardDraft,
    onDraft,
  };
}
