// Connected sections in the site model (docs/specs/050-connected-content/blueprints/model-and-render.md "The link"):
// which kinds are connected, a link read defensively, and where a connected section's own pages go.
import { showsRows } from '@liveworkspace/connected-content/cards-slots';
import { isRecord } from './is-record';
import { COLLECTION_SEGMENT, HOME_ROUTE, isCollectionRoute } from './routes';
import {
  ARTICLES_SHOWS,
  CARD_SLOTS,
  CARDS_SHOWS,
  CARDS_SORTS,
  DECK_SHOWS,
  DESIGN_SHOWS,
  DIAGRAM_SHOWS,
  INFOGRAPHIC_SHOWS,
  type CardSlot,
  DOCS_SHOWS,
  FORM_SHOWS,
  type SectionKind,
  type SectionSource,
  type Site,
  type SiteSection,
} from './types';

/** The connected kinds, each with the app it reads. */
export const CONNECTED_KINDS = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  form: 'liveplanner',
  design: 'livedesign',
  diagram: 'livediagram',
  cards: 'liveplanner',
  deck: 'livedocuments',
  infographic: 'livedocuments',
} as const satisfies Partial<Record<SectionKind, string>>;
export type ConnectedSectionKind = keyof typeof CONNECTED_KINDS;

export const isConnectedKind = (kind: string): kind is ConnectedSectionKind =>
  Object.hasOwn(CONNECTED_KINDS, kind);

/** A connected section: one of the kinds, with its link. */
export type ConnectedSection = SiteSection & { source: SectionSource };
export const isConnected = (s: SiteSection): s is ConnectedSection =>
  !!s.source && s.source.kind === s.kind;

const ITEM_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
/** liveplanner's form code (`FORM_CODE_PATTERN`): 22 base-62 characters. */
const FORM_CODE = /^[A-Za-z0-9]{22}$/;
const PAGE_ID = /^[A-Za-z0-9_-]{1,100}$/;

const name80 = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

/** A section's link, kept only on a section of the matching kind and only when every part is in bounds. */
export function parseSource(kind: SectionKind, v: unknown): SectionSource | undefined {
  if (!isRecord(v) || v.kind !== kind || !isConnectedKind(kind)) return undefined;
  if (v.app !== CONNECTED_KINDS[kind]) return undefined;
  if (typeof v.itemId !== 'string' || !ITEM_ID.test(v.itemId)) return undefined;
  const name = name80(v.name);
  switch (kind) {
    case 'articles': {
      const count = typeof v.count === 'number' && Number.isInteger(v.count) ? v.count : 3;
      return {
        kind,
        app: 'livedocuments',
        itemId: v.itemId,
        name,
        ...(v.folder === true ? { folder: true as const } : {}),
        show: oneOf(ARTICLES_SHOWS, v.show, 'latest'),
        count: Math.max(0, Math.min(60, count)),
        ...(typeof v.postPageId === 'string' && PAGE_ID.test(v.postPageId)
          ? { postPageId: v.postPageId }
          : {}),
      };
    }
    case 'docs':
      return {
        kind,
        app: 'liveknowledge',
        itemId: v.itemId,
        name,
        ...(typeof v.startTab === 'string' && ITEM_ID.test(v.startTab)
          ? { startTab: v.startTab }
          : {}),
        ...(DOCS_SHOWS.includes(v.show as never)
          ? { show: v.show as (typeof DOCS_SHOWS)[number] }
          : {}),
      };
    case 'form': {
      if (typeof v.tabId !== 'string' || !ITEM_ID.test(v.tabId)) return undefined;
      if (typeof v.code !== 'string' || !FORM_CODE.test(v.code)) return undefined;
      const submit = name80(v.submit).slice(0, 40);
      return {
        kind,
        app: 'liveplanner',
        itemId: v.itemId,
        name,
        tabId: v.tabId,
        code: v.code,
        ...(submit ? { submit } : {}),
        ...(FORM_SHOWS.includes(v.show as never)
          ? { show: v.show as (typeof FORM_SHOWS)[number] }
          : {}),
      };
    }
    case 'design': {
      if (typeof v.tabId !== 'string' || !ITEM_ID.test(v.tabId)) return undefined;
      const pages = Array.isArray(v.pages)
        ? [...new Set(v.pages.filter((p): p is string => typeof p === 'string' && ITEM_ID.test(p)))]
        : [];
      if (pages.length > 12) return undefined;
      return {
        kind,
        app: 'livedesign',
        itemId: v.itemId,
        name,
        tabId: v.tabId,
        pages,
        show: oneOf(DESIGN_SHOWS, v.show, 'gallery'),
      };
    }
    case 'diagram': {
      const tabs = Array.isArray(v.tabs)
        ? [...new Set(v.tabs.filter((p): p is string => typeof p === 'string' && ITEM_ID.test(p)))]
        : [];
      if (tabs.length < 1 || tabs.length > 12) return undefined;
      return {
        kind,
        app: 'livediagram',
        itemId: v.itemId,
        name,
        tabs,
        show: oneOf(DIAGRAM_SHOWS, v.show, 'full'),
      };
    }
    case 'cards': {
      const id = (x: unknown) => (typeof x === 'string' && ITEM_ID.test(x) ? x : undefined);
      const count = typeof v.count === 'number' && Number.isInteger(v.count) ? v.count : 12;
      const slots: Partial<Record<CardSlot, string>> = {};
      if (isRecord(v.slots))
        for (const slot of CARD_SLOTS) {
          const f = v.slots[slot];
          if (f === '' || id(f)) slots[slot] = f as string;
        }
      const board = id(v.board);
      const column =
        typeof v.column === 'string' && v.column.length <= 100 && v.column ? v.column : undefined;
      const type = id(v.type);
      // A sheet's rows: its own settings, and none of a board's.
      const sheet = id(v.sheet);
      const show = oneOf(CARDS_SHOWS, v.show, 'grid');
      if (sheet) {
        const groupBy = id(v.groupBy);
        const is = typeof v.is === 'string' ? v.is.trim().slice(0, 100) : '';
        const where = is ? id(v.where) : undefined;
        const sortBy = id(v.sortBy);
        return {
          kind,
          app: 'liveplanner',
          itemId: v.itemId,
          name,
          sheet,
          ...(groupBy ? { groupBy } : {}),
          ...(where ? { where, is } : {}),
          ...(sortBy ? { sortBy, ...(v.reverse === true ? { reverse: true as const } : {}) } : {}),
          sort: 'board',
          count: Math.max(0, Math.min(100, count)),
          ...(Object.keys(slots).length ? { slots } : {}),
          // A row is never done, so a sheet has no Reminders.
          show: showsRows(show) ? show : 'list',
        };
      }
      return {
        kind,
        app: 'liveplanner',
        itemId: v.itemId,
        name,
        ...(board ? { board } : {}),
        ...(column ? { column } : {}),
        ...(type ? { type } : {}),
        ...(v.hideDone === true ? { hideDone: true as const } : {}),
        sort: oneOf(CARDS_SORTS, v.sort, 'board'),
        count: Math.max(0, Math.min(100, count)),
        ...(Object.keys(slots).length ? { slots } : {}),
        show,
      };
    }
    case 'deck':
      return {
        kind,
        app: 'livedocuments',
        itemId: v.itemId,
        name,
        ...(typeof v.slide === 'string' && ITEM_ID.test(v.slide) ? { slide: v.slide } : {}),
        show: oneOf(DECK_SHOWS, v.show, 'slideshow'),
      };
    case 'infographic':
      return {
        kind,
        app: 'livedocuments',
        itemId: v.itemId,
        name,
        show: oneOf(INFOGRAPHIC_SHOWS, v.show, 'full'),
      };
  }
}

/** The route a collection page's items go under: `/journal/[slug]` is `/journal`. */
export const collectionBase = (route: string) =>
  isCollectionRoute(route) ? route.slice(0, -COLLECTION_SEGMENT.length - 1) || HOME_ROUTE : route;

/** Where an Articles section's posts go (`/journal`), or null when it makes no posts. */
export function postsBase(site: Pick<Site, 'pages'>, section: SiteSection): string | null {
  const s = section.source;
  if (s?.kind !== 'articles' || !s.postPageId) return null;
  const page = site.pages.find((p) => p.id === s.postPageId);
  return page && isCollectionRoute(page.route) ? collectionBase(page.route) : null;
}

/** Where a Docs section's pages go: its page's route, or `/docs` when it is on the home page. */
export function docsBase(site: Pick<Site, 'pages'>, section: SiteSection): string {
  const page = site.pages.find((p) => p.id === section.pageId);
  return !page || page.route === HOME_ROUTE ? '/docs' : page.route;
}

/** The Articles section whose posts a collection page holds, if any. */
export function articlesForPostPage(
  site: Pick<Site, 'sections'>,
  pageId: string,
): ConnectedSection | undefined {
  return site.sections.find(
    (s): s is ConnectedSection =>
      isConnected(s) && s.source.kind === 'articles' && s.source.postPageId === pageId,
  );
}
