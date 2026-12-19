// Reader Insights over the wire (docs/specs/012-collaboration/reader-insights.md; blueprint reader-insights.md RI5 to
// RI8): what a reader's editor sends of an open, and what the owner and Editors read back. The constants are the
// spec's, shared by the editor's recorder and the api's store so both hold one number.

/** A page counts once it has been on screen this long in one stretch (Thomas's decision). Safe range 1,000..5,000. */
export const READER_PAGE_MIN_MS = 2_000;
/** Each page's time in one open stops here, so an idle tab doesn't skew it. Safe range 60,000..900,000. */
export const READER_PAGE_CAP_MS = 5 * 60_000;
/** An open's changes are written at most this often while the tab shows. Safe range 10,000..120,000. */
export const READER_FLUSH_MS = 30_000;
/** How long the reading view rests before the page under its middle is the page on screen. Safe range 100..500. */
export const READER_SETTLE_MS = 250;
/** How long an open recorded with the longer history (Pro, or Pro off) is kept (Thomas's decision). Safe range 30..365. */
export const READER_VIEWS_KEEP_DAYS = 180;
export const READER_VIEWS_KEEP_MS = READER_VIEWS_KEEP_DAYS * 24 * 60 * 60 * 1000;
/** What every plan reads, and how long an open recorded on Free is kept (Thomas, 2026-12-19, Work Tracker 1971). */
export const READER_FREE_DAYS = 7;
export const READER_FREE_MS = READER_FREE_DAYS * 24 * 60 * 60 * 1000;
/** The most pages one open records. Safe range 100..2,000. */
export const READER_VIEW_PAGES_MAX = 500;
/** The most opens one document keeps in its 180 days; past it the oldest goes. Safe range 1,000..100,000. */
export const READER_VIEWS_MAX = 20_000;
/** The most named people the panel lists. Safe range 20..500. */
export const READER_PEOPLE_MAX = 100;
/** The longest tab, page or open id taken. */
export const READER_ID_MAX = 64;

/** The panel's ranges: the last 7 days, the last 30, or all that is kept (180 days). */
export const READER_RANGES = ['7d', '30d', 'all'] as const;
export type ReaderRange = (typeof READER_RANGES)[number];

export function isReaderRange(value: unknown): value is ReaderRange {
  return typeof value === 'string' && (READER_RANGES as readonly string[]).includes(value);
}

/** The ranges every plan reads; the others are the longer history, Pro's. */
export const READER_FREE_RANGES: readonly ReaderRange[] = ['7d'];

/** Whether a plan with (`longer`) or without the longer history may read `range`. */
export function readerRangeAllowed(range: ReaderRange, longer: boolean): boolean {
  return longer || READER_FREE_RANGES.includes(range);
}

/** The range read when none is asked for: 30 days with the longer history, else the last 7. */
export function readerDefaultRange(longer: boolean): ReaderRange {
  return longer ? '30d' : '7d';
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** How far back a range reaches, in milliseconds. */
export function readerRangeMs(range: ReaderRange): number {
  return range === '7d' ? READER_FREE_MS : range === '30d' ? 30 * DAY_MS : READER_VIEWS_KEEP_MS;
}

/** One page's time in an open, cumulative. */
export type ReaderPageTime = {
  tab: string;
  page: string;
  /** Milliseconds on screen in this open, at most READER_PAGE_CAP_MS. */
  ms: number;
};

/** POST /api/documents/{id}/reader-views: one open's numbers so far, sent again whole each time. */
export type ReaderViewWrite = {
  /** The open's own id: `rv_` and 16 to 32 lower-case hex characters, made by the reader's editor. */
  view: string;
  /** The pages this open counted. Empty from a private reader. */
  pages: ReaderPageTime[];
  /** Whether it counted the last page of a tab it read. */
  ended: boolean;
  /** The browser sent Global Privacy Control or Do Not Track. */
  private?: boolean;
};

/** GET /api/documents/{id}/reader-views: whether this caller's views are being kept now. */
export type ReaderViewStatus = { recording: boolean };

/** One page of the asked-for tab, as the panel draws it. */
export type ReaderPageInsight = {
  page: string;
  /** Opens that counted it. */
  reached: number;
  /** The average time on it over the opens that counted it, private readers not among them; milliseconds. */
  avgMs: number;
};

/** One named reader over the range. */
export type ReaderPerson = {
  id: string;
  name: string;
  color: string;
  picture: string | null;
  /** Epoch milliseconds. */
  lastOpenedAt: number;
  opens: number;
  /** The asked-for tab's page ids they counted. */
  pages: string[];
  /** Their time over the range, every tab; milliseconds. */
  ms: number;
};

/** GET /api/documents/{id}/reader-insights?range=&tab=: the panel's numbers. */
export type ReaderInsightsResponse = {
  /** The switch. */
  on: boolean;
  /** Whether the owner's plan has the longer history, 30 days and all time (Pro's; always with Pro off). Without it
   *  only the last 7 days are read. */
  longer: boolean;
  /** The owner's scope, with Pro on, for the offer. */
  owner?: string;
  /** The range read: the one asked for, or the plan's first (`readerDefaultRange`) when none was. */
  range: ReaderRange;
  totals: {
    opens: number;
    people: number;
    /** Opens that reached the end. */
    ended: number;
  };
  /** The asked-for tab's pages that any open counted. */
  pages: ReaderPageInsight[];
  /** Opens that counted any page of the asked-for tab, private readers not among them. */
  tabOpens: number;
  readers: ReaderPerson[];
  /** Opens not from a named reader (link, anonymous and private). */
  others: number;
  /** Every open the plan can see (all that is kept with the longer history, else the last 7 days), whatever the range:
   *  none means nobody has read it yet. */
  kept: number;
};

/** 403 from GET /api/documents/{id}/reader-insights: a range past the last 7 days on a plan without the longer history. */
export type ReaderRangeRefusal = {
  error: 'range_needs_pro';
  message: string;
  limit: 'readerInsights';
};

/** PUT /api/documents/{id}/reader-insights. */
export type ReaderInsightsSwitch = { on: boolean };

const VIEW_ID = /^rv_[0-9a-f]{16,32}$/;

/** A new open's id. */
export function readerViewId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `rv_${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const isId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= READER_ID_MAX;

/** The write as sent, checked, or null for one the api refuses (400). Times are clamped to the cap. */
export function parseReaderViewWrite(body: unknown): ReaderViewWrite | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.view !== 'string' || !VIEW_ID.test(b.view)) return null;
  if (typeof b.ended !== 'boolean') return null;
  if (b.private !== undefined && typeof b.private !== 'boolean') return null;
  if (!Array.isArray(b.pages) || b.pages.length > READER_VIEW_PAGES_MAX) return null;
  const pages: ReaderPageTime[] = [];
  for (const p of b.pages) {
    if (typeof p !== 'object' || p === null) return null;
    const { tab, page, ms } = p as Record<string, unknown>;
    if (!isId(tab) || !isId(page)) return null;
    if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < 0) return null;
    pages.push({ tab, page, ms: Math.min(ms, READER_PAGE_CAP_MS) });
  }
  return { view: b.view, pages, ended: b.ended, ...(b.private ? { private: true } : {}) };
}
