// Items for the popup, command bar, side panel and new tab (extension.md): Home's recent with Live Now, search,
// Starred (the Explorer's pins), Shared With Me, one item, and its preview.
import type { EventType, HomeDash, Item } from '@liveworkspace/index-client';
import { isAppName, type AppName } from '@liveworkspace/sites';
import { itemUrl, shareLinkUrl } from '../shared/apps';
import type { ActivityView, Appearance, ItemView, LiveCall } from '../shared/types';
import { refuseAfterSignOut } from './auth';
import { fromIndex, type Api } from './api';

export const SEARCH_LIMIT = 12;
export const RECENT_LIMIT = 12;
const PREVIEWS_KEPT = 80;
// Kept pictures across restarts: the Cache API, pruned oldest first past this many.
const PREVIEWS_STORED = 300;
const PREVIEW_CACHE = 'lw-previews';
const PRUNE_EVERY = 25;
let storedSincePrune = 0;

const toDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Pictures by their versioned address; quietly a no-op where the Cache API is missing (tests). */
export const previewStore = {
  async get(url: string): Promise<string | null> {
    if (typeof caches === 'undefined') return null;
    try {
      const hit = await (await caches.open(PREVIEW_CACHE)).match(url);
      return hit ? await hit.text() : null;
    } catch {
      return null;
    }
  },
  async put(url: string, svg: string) {
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(PREVIEW_CACHE);
      await cache.put(url, new Response(svg, { headers: { 'content-type': 'image/svg+xml' } }));
      // Pruned now and then, not on every picture: listing the keys reads the whole store.
      if (++storedSincePrune < PRUNE_EVERY) return;
      storedSincePrune = 0;
      const keys = await cache.keys();
      for (const old of keys.slice(0, Math.max(0, keys.length - PREVIEWS_STORED)))
        await cache.delete(old);
    } catch {
      // Full or unavailable: it is fetched again next time.
    }
  },
  async clear() {
    if (typeof caches !== 'undefined') await caches.delete(PREVIEW_CACHE).catch(() => false);
  },
};

type Dash = Pick<HomeDash, 'live' | 'calls'> | undefined;

/** "24 elements · 3 comments": what an item holds, as a card's second line can say it. */
export function summaryLine(item: Pick<Item, 'summary'>): string | null {
  const parts: string[] = [];
  const { elements, comments } = item.summary ?? {};
  if (elements) parts.push(`${elements} ${elements === 1 ? 'element' : 'elements'}`);
  if (comments) parts.push(`${comments} ${comments === 1 ? 'comment' : 'comments'}`);
  return parts.length ? parts.join(' · ') : null;
}

export function itemView(item: Item, dash?: Dash): ItemView | null {
  if (!isAppName(item.app)) return null;
  const live = dash?.live.find((l) => l.item.id === item.id);
  const call = dash?.calls[item.id] ?? live?.call ?? null;
  return {
    id: item.id,
    app: item.app,
    title: item.title || 'Untitled',
    url: itemUrl(item.app, item.id),
    teamId: item.teamId ?? null,
    updatedAt: item.updatedAt,
    openedAt: item.lastOpenedAt ?? null,
    summary: summaryLine(item),
    editor: live?.editor?.name ?? null,
    call: call && call.people > 0 ? call : null,
  };
}

const views = (items: Item[], dash?: Dash) => items.flatMap((i) => itemView(i, dash) ?? []);

/** How a hover card says an item's latest change (index-client EventType). */
export const EVENT_WORDS: Partial<Record<EventType, string>> = {
  created: 'made it',
  edited: 'edited it',
  renamed: 'renamed it',
  moved: 'moved it',
  shared: 'shared it',
  commented: 'commented',
  comment_resolved: 'resolved a comment',
  action_assigned: 'assigned an action',
  action_done: 'finished an action',
};

/** The most History lines the side panel shows at once. */
export const HISTORY_LIMIT = 30;

// `me` names the signed-in person, so their own change reads as "You".
export function createItems(
  api: Api,
  me: () => Promise<string | null> = async () => null,
  signOuts: () => number = () => 0,
) {
  const previews = new Map<string, Promise<string | null>>();
  let lastDash: HomeDash | undefined;
  // Counts the times it was forgotten: a picture asked for before a sign-out is not kept after it.
  let forgotten = 0;

  return {
    /** Drops what is held in memory: the person signed out. */
    forget() {
      forgotten += 1;
      previews.clear();
      lastDash = undefined;
    },

    async home(arg: { team?: string | null } = {}) {
      const before = signOuts();
      const page = await api.index
        .listItems({ view: 'recent', limit: RECENT_LIMIT, dash: true, team: arg.team ?? undefined })
        .catch(fromIndex);
      refuseAfterSignOut(before, signOuts());
      lastDash = page.dash;
      const live: LiveCall[] = [];
      for (const l of page.dash?.live ?? []) {
        const call = page.dash?.calls[l.item.id] ?? l.call;
        if (call && call.people > 0 && isAppName(l.item.app))
          live.push({ itemId: l.item.id, app: l.item.app, title: l.item.title, ...call });
      }
      return {
        recent: views(page.items, page.dash),
        pins: views(page.dash?.pins ?? [], page.dash),
        live,
        editing: (page.dash?.live ?? []).filter((l) => l.editor?.name).length,
      };
    },

    async search(arg: { q: string; team?: string | null; app?: AppName }) {
      const q = arg.q.trim();
      if (!q) return [];
      const page = await api.index
        .listItems({
          view: 'all',
          q,
          limit: SEARCH_LIMIT,
          team: arg.team ?? undefined,
          app: arg.app,
        })
        .catch(fromIndex);
      return views(page.items, lastDash);
    },

    async pins() {
      const { pins } = await api.index.listPins().catch(fromIndex);
      return views(pins, lastDash);
    },

    async pin(arg: { id: string; on: boolean }) {
      if (arg.on) await api.index.pinItem(arg.id).catch(fromIndex);
      else await api.index.unpinItem(arg.id).catch(fromIndex);
    },

    /**
     * A share link at `level` to hand someone (extension.md "Item menu"): one of the item's live links at that level
     * for its every tab when there is one, else a new one. Never a connected tab's pass: that goes with its tab, and
     * would take everyone it was handed to with it. Only someone who may share the item gets one.
     */
    async shareLink(arg: { id: string; level: 'view' | 'edit' }): Promise<string> {
      const { links } = await api.index.listShareLinks(arg.id).catch(fromIndex);
      const now = Date.now();
      const held = links.find(
        (l) =>
          l.level === arg.level &&
          l.tabId === null &&
          !l.public &&
          !l.connection &&
          (l.expiresAt === null || l.expiresAt > now),
      );
      const link =
        held ??
        (await api.index.createShareLink(arg.id, { level: arg.level }).catch(fromIndex)).link;
      const read = await api.index.getItem(arg.id).catch(fromIndex);
      const app = read.item.app;
      if (!isAppName(app)) throw new Error('This item can’t be shared from here');
      return shareLinkUrl(app, link.code);
    },

    /** To the Trash (restored from there for its space's time); `restore` takes it back. */
    async trash(arg: { id: string }) {
      await api.index.deleteItem(arg.id).catch(fromIndex);
    },
    async restore(arg: { id: string }) {
      await api.index.restoreItem(arg.id).catch(fromIndex);
    },

    async shared() {
      const page = await api.index.listShared({ limit: RECENT_LIMIT }).catch(fromIndex);
      return views(
        page.shared.map((s) => s.item),
        lastDash,
      );
    },

    async item(arg: { id: string }) {
      const read = await api.index.getItem(arg.id).catch(fromIndex);
      return itemView(read.item, lastDash);
    },

    /** The item's preview as a data URL (an SVG the index allows this reader), or null when there is none to draw. */
    preview(arg: { id: string; v: number; appearance: Appearance }): Promise<string | null> {
      const key = `${arg.id}:${arg.v}:${arg.appearance}`;
      const held = previews.get(key);
      if (held) return held;
      const asked = forgotten;
      const read = (async () => {
        const url = `${api.workspace()}/api/previews/items/${encodeURIComponent(arg.id)}?v=${arg.v}&appearance=${arg.appearance}`;
        // Kept past the worker's sleep: a version's picture never changes, so a kept one is shown without asking.
        const kept = await previewStore.get(url);
        if (kept !== null) return toDataUrl(kept);
        const res = await api.raw(url);
        if (!res.ok) {
          // None to draw is kept; a busy or failing server is asked again at the next look.
          if (res.status === 429 || res.status >= 500) previews.delete(key);
          return null;
        }
        const svg = await res.text();
        if (asked === forgotten) void previewStore.put(url, svg);
        return toDataUrl(svg);
      })();
      previews.set(key, read);
      read.catch(() => previews.delete(key));
      if (previews.size > PREVIEWS_KEPT) previews.delete(previews.keys().next().value as string);
      return read;
    },

    /** The latest change to an item, for a hover card: who did what, when (the index's History). */
    async latest(arg: { id: string }) {
      const history = await api.index.itemHistory(arg.id, { limit: 1 }).catch(() => null);
      const event = history?.events?.[0];
      const self = event?.actorId ? await me().catch(() => null) : null;
      const agent = event?.detail?.agent ?? null;
      return event
        ? {
            who: agent ?? (self && event.actorId === self ? 'You' : (event.actorName ?? null)),
            what: EVENT_WORDS[event.type] ?? 'changed it',
            at: event.occurredAt,
          }
        : null;
    },

    /** The item's recent History, newest first, in words: what the side panel shows beside an open item. */
    async history(arg: { id: string; limit?: number }): Promise<ActivityView[]> {
      const limit = Math.min(Math.max(arg.limit ?? HISTORY_LIMIT, 1), HISTORY_LIMIT);
      const [page, self] = await Promise.all([
        api.index.itemHistory(arg.id, { limit }).catch(fromIndex),
        me().catch(() => null),
      ]);
      return (page.events ?? []).map((event) => {
        const detail = event.detail ?? {};
        const agent = detail.agent ?? null;
        const mine = !agent && Boolean(self) && event.actorId === self;
        return {
          id: event.id,
          who: agent ?? (mine ? 'You' : (event.actorName ?? 'Someone')),
          self: mine,
          what: EVENT_WORDS[event.type] ?? 'changed it',
          text:
            detail.text ??
            (event.type === 'renamed' && detail.from ? `was “${detail.from}”` : null) ??
            detail.action ??
            null,
          at: event.occurredAt,
        };
      });
    },
  };
}
