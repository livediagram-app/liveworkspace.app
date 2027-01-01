// The editor's reads of connected sources (docs/specs/050-connected-content/connected-content.md "On the canvas"):
// one read per source, kept for the page load and shared by every frame and section that shows it. Refresh reads
// again; a tab that comes back into view after 5 minutes reads its sources again. An article's cover and the pictures in
// its writing (and a docs page's) are fetched with the person's token and drawn from blob addresses. Local to this tab,
// never saved.
import { useEffect, useSyncExternalStore } from 'react';
import {
  isConnected,
  type ConnectedState,
  type SectionSource,
  type Site,
} from '@livesites/design/site';
import {
  CARD_SLOTS,
  type ConnectedContent,
  type SourceRef,
} from '@liveworkspace/connected-content';
import { connectedApi, connectedPictureUrl, ConnectedError } from '@/lib/api/connected';

/** How long a read is fresh when the tab comes back into view. */
export const REVISIT_MS = 5 * 60 * 1000;

/** What a read names (the parts of a link that change what is read, not how it shows). */
export function sourceRef(source: SectionSource): SourceRef & { name: string } {
  switch (source.kind) {
    case 'articles':
      return {
        kind: 'articles',
        itemId: source.itemId,
        ...(source.folder ? { folder: true } : {}),
        name: source.name,
      };
    case 'docs':
      return { kind: 'docs', itemId: source.itemId, name: source.name };
    case 'form':
      return {
        kind: 'form',
        itemId: source.itemId,
        tabId: source.tabId,
        code: source.code,
        name: source.name,
      };
    case 'design':
      return {
        kind: 'design',
        itemId: source.itemId,
        tabId: source.tabId,
        pages: source.pages,
        name: source.name,
      };
    case 'diagram':
      return { kind: 'diagram', itemId: source.itemId, tabs: source.tabs, name: source.name };
    // The whole link: the read holds only what the section draws, so every choice is part of it, as at a publish.
    case 'cards': {
      const { app: _app, ...ref } = source;
      return ref;
    }
    // A deck's notes are read only for Featured, the one Show that draws them.
    case 'deck':
      return {
        kind: 'deck',
        itemId: source.itemId,
        ...(source.show === 'featured' ? { featured: true } : {}),
        name: source.name,
      };
    case 'infographic':
      return { kind: 'infographic', itemId: source.itemId, name: source.name };
  }
}

/** One key per read: two sections showing the same source share it. */
export function sourceKey(source: SectionSource | SourceRef): string {
  switch (source.kind) {
    case 'articles':
      return `articles:${source.itemId}:${source.folder ? 'folder' : 'one'}`;
    case 'docs':
      return `docs:${source.itemId}`;
    case 'form':
      return `form:${source.itemId}:${source.tabId}:${source.code}`;
    case 'design':
      return `design:${source.itemId}:${source.tabId}:${source.pages.join(',')}`;
    case 'diagram':
      return `diagram:${source.itemId}:${source.tabs.join(',')}`;
    case 'cards':
      return `cards:${JSON.stringify([
        source.itemId,
        source.show ?? 'grid',
        source.count ?? 0,
        ...(source.sheet
          ? [
              source.sheet,
              source.groupBy ?? '',
              source.where ?? '',
              source.is ?? '',
              source.sortBy ?? '',
              !!source.reverse,
            ]
          : [
              source.board ?? '',
              source.column ?? '',
              source.type ?? '',
              !!source.hideDone,
              source.sort ?? 'board',
            ]),
        ...CARD_SLOTS.map((slot) => source.slots?.[slot] ?? null),
      ])}`;
    case 'deck': {
      const featured =
        'featured' in source ? source.featured : 'show' in source && source.show === 'featured';
      return `deck:${source.itemId}:${featured ? 'notes' : 'plain'}`;
    }
    case 'infographic':
      return `infographic:${source.itemId}`;
  }
}

type Entry = { state: ConnectedState; at: number; run: number };

const entries = new Map<string, Entry>();
/** Each plan's or sheet's last content, by what it was read from: a Cards section reads again at each choice, and
 *  draws this until the new read lands rather than blinking to a skeleton. */
const lasts = new Map<string, ConnectedContent>();
const lastKey = (source: SectionSource): string | null =>
  source.kind === 'cards' ? `${source.itemId}:${source.sheet ?? ''}` : null;
const landed = (source: SectionSource, content: ConnectedContent) => {
  const key = lastKey(source);
  if (key) lasts.set(key, content);
};

/** What to draw for a source: its read, or while a Cards section's is on its way, the last from the same place. */
export function drawnState(source: SectionSource, state: ConnectedState): ConnectedState {
  const key = state === 'loading' ? lastKey(source) : null;
  return (key && lasts.get(key)) || state;
}

const listeners = new Set<() => void>();
let version = 0;
let owner: string | null = null;

function emit(): void {
  version += 1;
  for (const l of listeners) l();
}

const PICTURE = /^\/api\/images\/([^?]+)\?([dp])=([^&]+)(?:&t=([^&]+))?$/;

/** A picture address of the content (`/api/images/<id>?d=<item>[&t=<tab>]`) as a blob address, fetched once with the
 *  person's token; null when it can't be. */
function pictureFetcher(ownerId: string) {
  const kept = new Map<string, Promise<string | null>>();
  return (address: string): Promise<string | null> => {
    const m = PICTURE.exec(address);
    if (!m) return Promise.resolve(null);
    let got = kept.get(address);
    if (!got) {
      const tab = m[4] ? decodeURIComponent(m[4]) : undefined;
      // `p` names a plan: a card's picture.
      const item = decodeURIComponent(m[3]!);
      got =
        m[2] === 'p'
          ? connectedPictureUrl(ownerId, item, m[1]!, undefined, true)
          : connectedPictureUrl(ownerId, item, m[1]!, tab);
      kept.set(address, got);
    }
    return got;
  };
}

/** A writing's `<img src>` swapped for the blob addresses fetched; a picture that couldn't be is left out. */
async function swapPictures(
  html: string,
  pictures: readonly string[] | undefined,
  fetchPicture: (address: string) => Promise<string | null>,
): Promise<string> {
  if (!pictures?.length) return html;
  let out = html;
  for (const address of pictures) {
    const blob = await fetchPicture(address);
    const attr = `src="${address.replaceAll('&', '&amp;')}"`;
    out = blob ? out.replaceAll(attr, `src="${blob}"`) : out.replaceAll(attr, 'src="" hidden');
  }
  return out;
}

/** An article's cover and writing's pictures, and a docs page's, fetched with the person's token. */
async function withPictures(ownerId: string, content: ConnectedContent): Promise<ConnectedContent> {
  const fetchPicture = pictureFetcher(ownerId);
  if (content.kind === 'docs') {
    const pages = await Promise.all(
      content.pages.map(async (p) => ({
        ...p,
        html: await swapPictures(p.html, p.pictures, fetchPicture),
      })),
    );
    return { ...content, pages };
  }
  if (content.kind === 'cards') {
    const cards = await Promise.all(
      content.cards.map(async (c) => {
        const values = { ...c.values };
        for (const [id, v] of Object.entries(values)) {
          if (typeof v !== 'string' || !PICTURE.test(v)) continue;
          const blob = await fetchPicture(v);
          if (blob) values[id] = blob;
          else delete values[id];
        }
        return { ...c, values };
      }),
    );
    return { ...content, cards };
  }
  if (content.kind !== 'articles') return content;
  const articles = await Promise.all(
    content.articles.map(async (a) => {
      const html = await swapPictures(a.html, a.pictures, fetchPicture);
      if (!a.cover || !PICTURE.test(a.cover.src)) return { ...a, html };
      const src = await fetchPicture(a.cover.src);
      return { ...a, html, cover: src ? { ...a.cover, src } : null };
    }),
  );
  return { ...content, articles };
}

function read(key: string, source: SectionSource): void {
  const ownerId = owner;
  if (!ownerId) return;
  const prev = entries.get(key);
  const run = (prev?.run ?? 0) + 1;
  // A read again keeps what it drew until the new one lands.
  const keep = prev && typeof prev.state === 'object' && 'kind' in prev.state;
  entries.set(key, { state: keep ? prev.state : 'loading', at: Date.now(), run });
  emit();
  void connectedApi
    .read(ownerId, sourceRef(source))
    .then((content) => withPictures(ownerId, content))
    .then(
      (content) => {
        if (entries.get(key)?.run !== run) return;
        entries.set(key, { state: content, at: Date.now(), run });
        landed(source, content);
        emit();
      },
      (err: unknown) => {
        if (entries.get(key)?.run !== run) return;
        const message =
          err instanceof ConnectedError ? err.message : 'Couldn’t read it. Try again.';
        entries.set(key, { state: { error: message }, at: Date.now(), run });
        emit();
      },
    );
}

/** Who reads: the editor's own participant. Changing it forgets every read. */
export function setConnectedOwner(ownerId: string | null): void {
  if (owner === ownerId) return;
  owner = ownerId;
  entries.clear();
  lasts.clear();
  emit();
}

/** Reads a source unless it was read already (or is being read). */
export function ensureConnected(source: SectionSource): void {
  const key = sourceKey(source);
  if (!entries.has(key)) read(key, source);
}

/** Read a source again (Refresh). */
export function refreshConnected(source: SectionSource): void {
  read(sourceKey(source), source);
}

/** The last read of a source, without reading it. */
export function peekConnected(source: SectionSource): ConnectedState | undefined {
  return entries.get(sourceKey(source))?.state;
}

/** Sets a read the sheet already made, so Connect draws at once. */
export function primeConnected(source: SectionSource, content: ConnectedContent): void {
  const key = sourceKey(source);
  entries.set(key, { state: content, at: Date.now(), run: (entries.get(key)?.run ?? 0) + 1 });
  emit();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** What each connected section of the site draws, by section id, starting the reads it lacks. */
export type ConnectedReadsMap = Readonly<Record<string, ConnectedState>>;

export function useConnected(site: Site | null): ConnectedReadsMap {
  const sections = site?.sections;
  // The snapshot is the map itself, made again only when a read lands or the sections change, so React reads the
  // store's own value (a memo keyed on a version alone would be cached away by the compiler).
  const map = useSyncExternalStore(
    subscribe,
    () => readsFor(sections),
    () => readsFor(sections),
  );
  // Reads start after the render that needed them: a read's first emit never lands mid-render.
  useEffect(() => {
    if (!sections) return;
    for (const s of sections) if (isConnected(s)) ensureConnected(s.source);
  }, [sections, map]);
  return map;
}

const EMPTY_READS: ConnectedReadsMap = {};
let readsCache: {
  sections: Site['sections'] | undefined;
  version: number;
  map: ConnectedReadsMap;
} | null = null;

function readsFor(sections: Site['sections'] | undefined): ConnectedReadsMap {
  if (!sections) return EMPTY_READS;
  if (readsCache && readsCache.sections === sections && readsCache.version === version)
    return readsCache.map;
  const map: Record<string, ConnectedState> = {};
  for (const s of sections)
    if (isConnected(s))
      map[s.id] = drawnState(s.source, entries.get(sourceKey(s.source))?.state ?? 'loading');
  readsCache = { sections, version, map };
  return map;
}

/** Reads every source again when the tab comes back into view after REVISIT_MS. */
export function useConnectedRevisit(site: Site | null): void {
  useEffect(() => {
    if (!site) return;
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      for (const s of site.sections) {
        if (!isConnected(s)) continue;
        const e = entries.get(sourceKey(s.source));
        if (e && now - e.at > REVISIT_MS) refreshConnected(s.source);
      }
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [site]);
}

/** Test seam. */
export function resetConnectedForTests(): void {
  entries.clear();
  lasts.clear();
  owner = null;
  emit();
}

/** What one source draws now, reading it when it hasn't been: the sheet's preview and the Design panel's From. */
export function useSourceState(source: SectionSource | null): ConnectedState | null {
  const key = source ? sourceKey(source) : null;
  const state = useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key)?.state ?? null) : null),
    () => null,
  );
  useEffect(() => {
    if (source) ensureConnected(source);
  }, [source, state]);
  return source ? (state ?? 'loading') : null;
}

/** A connected source whose content changed since the last publish: its link, and the sections that show it. */
export type ChangedSource = {
  key: string;
  source: SectionSource;
  sectionIds: string[];
  pageIds: string[];
};

/** The connected sources whose reads differ from the version the live build drew (`PublishStatus.connected`, by
 *  section id), once each, in the site's order: what Changes to Publish adds and the Publish sheet lists. A section the
 *  live build lacks is already a change to the site itself, and a source not read yet is not known to have changed. */
export function changedSources(
  site: Pick<Site, 'sections'> | null,
  live: Readonly<Record<string, string>> | undefined,
): ChangedSource[] {
  if (!site || !live) return [];
  const out = new Map<string, ChangedSource>();
  for (const s of site.sections) {
    if (!isConnected(s) || !(s.id in live)) continue;
    const key = sourceKey(s.source);
    const state = entries.get(key)?.state;
    if (!state || typeof state !== 'object' || !('version' in state)) continue;
    if (state.version === live[s.id]) continue;
    const hit = out.get(key) ?? { key, source: s.source, sectionIds: [], pageIds: [] };
    hit.sectionIds.push(s.id);
    if (!hit.pageIds.includes(s.pageId)) hit.pageIds.push(s.pageId);
    out.set(key, hit);
  }
  return [...out.values()];
}

/** How many connected sources changed since the last publish (changedSources). */
export function connectedChanges(
  site: Pick<Site, 'sections'> | null,
  live: Readonly<Record<string, string>> | undefined,
): number {
  return changedSources(site, live).length;
}

let changedCache: {
  sections: Site['sections'] | undefined;
  live: Readonly<Record<string, string>> | undefined;
  version: number;
  list: ChangedSource[];
} | null = null;

/** changedSources, redrawn as reads land; the same list while nothing it reads changed. */
export function useChangedSources(
  site: Pick<Site, 'sections'> | null,
  live: Readonly<Record<string, string>> | undefined,
): readonly ChangedSource[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      const sections = site?.sections;
      if (
        changedCache &&
        changedCache.sections === sections &&
        changedCache.live === live &&
        changedCache.version === version
      )
        return changedCache.list;
      const list = changedSources(site, live);
      const same =
        changedCache &&
        changedCache.list.length === list.length &&
        changedCache.list.every(
          (c, i) => c.key === list[i]!.key && c.sectionIds.join() === list[i]!.sectionIds.join(),
        );
      changedCache = { sections, live, version, list: same ? changedCache!.list : list };
      return changedCache.list;
    },
    () => NO_CHANGES,
  );
}

const NO_CHANGES: readonly ChangedSource[] = [];

/** connectedChanges, redrawn as reads land. */
export function useConnectedChanges(
  site: Pick<Site, 'sections'> | null,
  live: Readonly<Record<string, string>> | undefined,
): number {
  return useChangedSources(site, live).length;
}
