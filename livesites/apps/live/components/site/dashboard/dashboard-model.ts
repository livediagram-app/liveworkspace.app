// What the dashboard says of a site's numbers and changes (docs/specs/040-publishing/site-dashboard.md "What it shows, in
// order", "Comparing"), pure so each sentence and sum is tested on its own.
import type { PublishChange, PublishStatus, ThemePart } from '@livesites/api-schema/publish';
import {
  dayPlus,
  OTHER_WEBSITES,
  type DayVisits,
  type PageVisits,
  type ReferrerVisits,
  type SiteVisits,
} from '@livesites/api-schema/site-visits';
import { isCollectionRoute, type Site, type SitePage } from '@livesites/design/site';
import { changesWords, type Tone } from '@/components/publish/publish-words';

const NUMBER = new Intl.NumberFormat('en-GB');
/** "12,480". */
export const numberWords = (n: number): string => NUMBER.format(n);

/** "1 visit", "1,204 visits". */
export const countWords = (n: number, one: string, many = `${one}s`): string =>
  `${numberWords(n)} ${n === 1 ? one : many}`;

// --- Visits --------------------------------------------------------------------------------------------------------

export type Span = {
  visits: number;
  views: number;
  /** The change on the days before, as a whole per cent, or null while there is too little to compare with. */
  change: number | null;
};

/** The last `days` days, ending today, against the same number before them. */
export function spanOf(visits: SiteVisits, days: 7 | 30): Span {
  const from = dayPlus(visits.today, 1 - days);
  const before = dayPlus(from, -days);
  const now = { visits: 0, views: 0 };
  let was = 0;
  for (const d of visits.days) {
    if (d.day >= from) {
      now.visits += d.visits;
      now.views += d.views;
    } else if (d.day >= before) was += d.visits;
  }
  const counted = visits.since !== null && visits.since <= before;
  return {
    ...now,
    change: counted && was > 0 ? Math.round(((now.visits - was) / was) * 100) : null,
  };
}

/** "+18% on the 7 before", "Same as the 30 before". */
export function changeOnWords(change: number, days: number): string {
  if (change === 0) return `Same as the ${days} before`;
  return `${change > 0 ? '+' : '−'}${numberWords(Math.abs(change))}% on the ${days} before`;
}

/** The last 30 days, each one there, a day with nothing counted as none. */
export function last30(visits: SiteVisits): DayVisits[] {
  const by = new Map(visits.days.map((d) => [d.day, d]));
  return Array.from({ length: 30 }, (_, i) => {
    const day = dayPlus(visits.today, i - 29);
    return by.get(day) ?? { day, views: 0, visits: 0 };
  });
}

const DAY_WORDS = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const YEAR_WORDS = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
/** "12 October", with its year when it isn't `today`'s. */
export function dayWords(day: string, today = day): string {
  const words = day.slice(0, 4) === today.slice(0, 4) ? DAY_WORDS : YEAR_WORDS;
  return words.format(new Date(`${day}T00:00:00Z`));
}

export const ONLY_A_VIEW =
  'A visit is one arrival at the site; a view is one page opened. No cookies, and nothing about a visitor is kept.';
export const sinceWords = (visits: Pick<SiteVisits, 'since' | 'today'>): string =>
  visits.since
    ? `Counted since ${dayWords(visits.since, visits.today)}. ${ONLY_A_VIEW}`
    : ONLY_A_VIEW;

// --- Came From ----------------------------------------------------------------------------------------------------

export type Source = { key: string; name: string; visits: number; share: number };

/** Where visits came from, most first: each website, the rest together, and what named nothing. `shown` rows at most. */
export function sourcesOf(from: readonly ReferrerVisits[], visits: number, shown = 6): Source[] {
  if (visits <= 0) return [];
  const named = from.reduce((n, r) => n + r.visits, 0);
  const rows = from
    .filter((r) => r.name !== OTHER_WEBSITES)
    .map((r) => ({ key: r.name, name: r.name, visits: r.visits }));
  const unknown = visits - named;
  if (unknown > 0) rows.push({ key: ' unknown', name: 'Typed In or Unknown', visits: unknown });
  rows.sort((a, b) => b.visits - a.visits);
  const others = from.filter((r) => r.name === OTHER_WEBSITES).reduce((n, r) => n + r.visits, 0);
  // The last row is Other Websites once there is more than fits.
  const keep = others > 0 || rows.length > shown ? shown - 1 : shown;
  const top = rows.slice(0, keep);
  const rest = others + rows.slice(keep).reduce((n, r) => n + r.visits, 0);
  if (rest > 0) top.push({ key: ' others', name: 'Other Websites', visits: rest });
  return top.map((r) => ({ ...r, share: r.visits / visits }));
}

/** "42%", "<1%". */
export const shareWords = (share: number): string =>
  share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`;

// --- Pages --------------------------------------------------------------------------------------------------------

export type PageRow = Omit<PageVisits, 'page' | 'from'> & {
  page: SitePage;
  from: ReferrerVisits[];
};

const NONE = { views7: 0, views30: 0, visits7: 0, visits30: 0 };

function addUp(list: readonly PageVisits[]): Omit<PageRow, 'page'> {
  const sum = { ...NONE };
  const from = new Map<string, number>();
  for (const p of list) {
    for (const k of Object.keys(sum) as (keyof typeof NONE)[]) sum[k] += p[k];
    for (const r of p.from) from.set(r.name, (from.get(r.name) ?? 0) + r.visits);
  }
  return {
    ...sum,
    from: [...from].map(([name, visits]) => ({ name, visits })).sort((a, b) => b.visits - a.visits),
  };
}

/** Every page of the site with its numbers, most viewed first, then in the site's order; a collection's page holds all of
 *  its posts'. `elsewhere`: views of addresses the site no longer has. */
export function pageRows(
  site: Pick<Site, 'pages'>,
  visits: SiteVisits | null,
): { rows: PageRow[]; elsewhere: number } {
  const counted = new Map((visits?.pages ?? []).map((p) => [p.page, p]));
  const take = (address: string) => {
    const hit = counted.get(address);
    counted.delete(address);
    return hit ? [hit] : [];
  };
  const own = new Map<string, PageVisits[]>();
  for (const p of site.pages) if (!isCollectionRoute(p.route)) own.set(p.id, take(p.route));
  for (const p of site.pages) {
    if (!isCollectionRoute(p.route)) continue;
    const base = p.route.slice(0, p.route.indexOf('/[slug]') + 1);
    const posts = [...counted.keys()].filter((a) => a.length > base.length && a.startsWith(base));
    own.set(p.id, posts.flatMap(take));
  }
  return {
    rows: site.pages
      .map((page) => ({ page, ...addUp(own.get(page.id) ?? []) }))
      .sort((a, b) => b.views30 - a.views30),
    elsewhere: [...counted.values()].reduce((n, p) => n + p.views30, 0),
  };
}

// --- The live site ------------------------------------------------------------------------------------------------

/** The live card's large line. */
export function headline(status: PublishStatus, siteName: string, running: boolean): string {
  if (running) return 'Going live now';
  switch (status.state) {
    case 'never':
      return `Put ${siteName.trim() || 'your site'} on the web`;
    case 'unpublished':
      return 'Your site is off the web';
    case 'suspended':
      return 'Your site is on hold';
    case 'taken-down':
      return 'Your site was taken down';
    case 'live': {
      const n = status.changes ?? 0;
      if (n === 0) return 'Your site is live and up to date';
      return `${changesWords(n)} ${n === 1 ? 'is' : 'are'} waiting`;
    }
  }
}

/** The Publishing link's tag. */
export function publishingTag(status: PublishStatus | null): { words: string; tone: Tone } | null {
  if (!status) return null;
  if (status.state === 'live') {
    const n = status.changes ?? 0;
    return n > 0
      ? { words: `${n} ${n === 1 ? 'Change' : 'Changes'}`, tone: 'pending' }
      : { words: 'Live', tone: 'live' };
  }
  if (status.state === 'suspended') return { words: 'On Hold', tone: 'warning' };
  if (status.state === 'taken-down') return { words: 'Taken Down', tone: 'error' };
  return { words: 'Not Live', tone: 'idle' };
}

const THEME_WORDS: Record<ThemePart, string> = {
  colours: 'Colours',
  type: 'Fonts',
  shape: 'Shapes',
  motion: 'Motion',
};

function list(words: readonly string[]): string {
  return words.length < 2
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)!}`;
}

export type ChangeRow = {
  key: string;
  name: string;
  what: string;
  /** What it is pictured by: a page, the Theme's colours, or a glyph. */
  picture: { kind: 'page'; pageId: string } | { kind: 'theme' } | { kind: 'glyph' };
};

/** What Has Changed's rows: each change, then each connected section whose source changed (`sources`, by name). */
export function changeRows(
  changed: readonly PublishChange[],
  sources: readonly { key: string; name: string }[] = [],
): ChangeRow[] {
  const rows = changed.map((c): ChangeRow => {
    if (c.kind === 'page')
      return {
        key: `page:${c.pageId}`,
        name: c.title ?? 'A page',
        what: { added: 'New page', edited: 'Page edited', removed: 'Page removed' }[c.change],
        picture: c.change === 'removed' ? { kind: 'glyph' } : { kind: 'page', pageId: c.pageId },
      };
    if (c.kind === 'theme') {
      const words = list(
        c.parts.map((p, i) => (i ? THEME_WORDS[p].toLowerCase() : THEME_WORDS[p])),
      );
      return {
        key: 'theme',
        name: 'Theme',
        what: `${words || 'Look'} changed`,
        picture: { kind: 'theme' },
      };
    }
    const [name, what] = {
      header: ['Header', 'On every page'],
      footer: ['Footer', 'On every page'],
      settings: ['Settings', 'Name, pictures or page order'],
      badge: ['Built with livesites', 'Shown or hidden'],
    }[c.kind] as [string, string];
    return { key: c.kind, name, what, picture: { kind: 'glyph' } };
  });
  return [
    ...rows,
    ...sources.map((s) => ({
      key: `source:${s.key}`,
      name: s.name,
      what: 'Connected content changed',
      picture: { kind: 'glyph' as const },
    })),
  ];
}

/** The pages with something changed, for their Edited tag. */
export const editedPages = (changed: readonly PublishChange[]): ReadonlySet<string> =>
  new Set(changed.flatMap((c) => (c.kind === 'page' && c.change !== 'removed' ? [c.pageId] : [])));
