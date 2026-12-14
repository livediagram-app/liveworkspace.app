// Live links (extension.md "Live links"): the links script runs on every site only while the setting is on AND the
// browser granted every site; the badges' and the hover card's reads. The new tab's Due Today rides here (./due) so
// main.ts's one spread of these handlers carries it.
import type { HomeDash, Level } from '@liveworkspace/index-client';
import { appNoun, parseItemLink, type ItemLink } from '../shared/apps';
import { ENVIRONMENT, type Environment } from '../shared/env';
import { LINKS_SCRIPT, LINKS_SCRIPT_ID } from '../shared/overlay';
import { RpcError } from '../shared/rpc';
import { readSettings, writeSettings, type Settings } from '../shared/settings';
import type { ItemView } from '../shared/types';
import { hostPermissions } from '../manifest';
import type { Api } from './api';
import { createDue } from './due';
import { createItems, itemView } from './items';

export const ALL_SITES = '<all_urls>';
/** How long the badges' live dots trust one read of Home's Live Now. */
export const LIVE_TTL_MS = 60_000;
/** The most ids one badge read takes: a page's first links, never the whole of a long thread. */
export const BADGE_IDS_MAX = 300;

/** Our own sites: the links script never runs on them, they already show their items. */
export function ownSites(environment: Environment = ENVIRONMENT): string[] {
  if (environment === 'development') return hostPermissions(environment);
  return hostPermissions(environment).flatMap((pattern) => {
    const host = new URL(pattern.slice(0, -1)).host.replace(/^www\./, '');
    return [`*://${host}/*`, `*://*.${host}/*`];
  });
}

export const hasAllSites = () => chrome.permissions.contains({ origins: [ALL_SITES] });

let syncing: Promise<void> = Promise.resolve();

/** Register the links script when Live links is on and allowed, unregister it otherwise. One sync at a time, so two
 *  quick changes never register it twice. */
export function syncLinks(settings: Pick<Settings, 'liveLinks'>): Promise<void> {
  const next = syncing.then(async () => {
    const want = settings.liveLinks && (await hasAllSites().catch(() => false));
    const held =
      (await chrome.scripting
        .getRegisteredContentScripts({ ids: [LINKS_SCRIPT_ID] })
        .catch(() => [])) ?? [];
    if (want && !held.length) {
      await chrome.scripting.registerContentScripts([
        {
          id: LINKS_SCRIPT_ID,
          js: [LINKS_SCRIPT],
          matches: [ALL_SITES],
          excludeMatches: ownSites(),
          runAt: 'document_idle',
          allFrames: false,
          persistAcrossSessions: true,
        },
      ]);
    } else if (!want && held.length) {
      await chrome.scripting.unregisterContentScripts({ ids: [LINKS_SCRIPT_ID] });
    }
  });
  syncing = next.catch(() => undefined);
  return next;
}

/** The browser's grant changed (Settings, or the person in chrome://extensions): follow it. Given back, Live links
 *  turns off, so Settings never shows it on with nothing running. */
export function watchPermission() {
  const changed = async (permissions: chrome.permissions.Permissions) => {
    if (!permissions.origins?.includes(ALL_SITES)) return;
    let settings = await readSettings();
    if (settings.liveLinks && !(await hasAllSites()))
      settings = await writeSettings({ liveLinks: false });
    await syncLinks(settings);
  };
  chrome.permissions.onAdded.addListener((p) => void changed(p));
  chrome.permissions.onRemoved.addListener((p) => void changed(p));
}

export type LinkCard =
  | { state: 'signed_out'; link: ItemLink; noun: string }
  | { state: 'denied'; link: ItemLink; noun: string }
  | {
      state: 'ok';
      link: ItemLink;
      item: ItemView;
      noun: string;
      access: Level;
      latest: { who: string | null; what: string; at: number } | null;
      comments: number;
      /** Who is in it now: the call's people, else whoever edited it in Live Now's window. */
      people: string[];
      inCall: boolean;
    };

const statusOf = (error: unknown) =>
  error instanceof RpcError && error.code === 'signed_out'
    ? 401
    : (error as { status?: number } | null)?.status;

export function createLinks(api: Api, me?: () => Promise<string | null>) {
  const items = createItems(api, me);
  let dash: { at: number; read: Promise<HomeDash | null> } | null = null;

  // Home's Live Now and its calls: one read a minute serves every badge on every page.
  function liveDash(): Promise<HomeDash | null> {
    if (dash && Date.now() - dash.at < LIVE_TTL_MS) return dash.read;
    const read = api.index
      .listItems({ view: 'recent', limit: 1, dash: true })
      .then((page) => page.dash ?? null)
      .catch(() => null);
    dash = { at: Date.now(), read };
    return read;
  }

  watchPermission();

  return {
    /** Which of these item ids someone is in now (a call, or an edit in Live Now's window), for the badges' dots. */
    async linkBadges(arg: { ids: string[] }): Promise<Record<string, true>> {
      const d = await liveDash();
      if (!d) return {};
      const asked = new Set(arg.ids.slice(0, BADGE_IDS_MAX));
      const live: Record<string, true> = {};
      for (const l of d.live)
        if (asked.has(l.item.id) && (l.editor?.name || (l.call?.people ?? 0) > 0))
          live[l.item.id] = true;
      for (const [id, call] of Object.entries(d.calls))
        if (asked.has(id) && call.people > 0) live[id] = true;
      return live;
    },

    /** A hover card's read: the item as the person may see it, its latest change, comments and who is in it. */
    async linkCard(arg: { href: string }): Promise<LinkCard | null> {
      const link = parseItemLink(arg.href);
      if (!link) return null;
      const noun = appNoun(link.app);
      let read;
      try {
        read = await api.index.getItem(link.id);
      } catch (error) {
        const status = statusOf(error);
        if (status === 401) return { state: 'signed_out', link, noun };
        if (status === 403 || status === 404) return { state: 'denied', link, noun };
        throw error;
      }
      const [d, latest, calls] = await Promise.all([
        liveDash(),
        items.latest({ id: link.id }).catch(() => null),
        api.index.itemCalls(link.id).catch(() => null),
      ]);
      const item = itemView(read.item, d ?? undefined);
      if (!item) return { state: 'denied', link, noun };
      const call = calls?.live?.live && calls.live.people > 0 ? calls.live : item.call;
      return {
        state: 'ok',
        link,
        item,
        noun,
        access: read.item.access,
        latest,
        comments: read.item.summary?.comments ?? 0,
        people: call ? call.names : item.editor ? [item.editor] : [],
        inCall: Boolean(call),
      };
    },

    /** Request Access on an item the person cannot open (request-access.md). */
    async linkRequestAccess(arg: { id: string }) {
      await api.index.requestAccess(arg.id);
      return true;
    },

    ...createDue(api),
  };
}
