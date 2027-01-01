// The site dashboard's wire shapes, and what the host and the api share of counting a visit
// (docs/specs/040-publishing/site-dashboard.md, blueprint site-dashboard.md). Types and small pure functions only, so the
// host can import this alone (`@livesites/api-schema/site-visits`).

/** How long a day's totals are kept (site-dashboard.md "What is kept"). */
export const KEEP_DAYS = 400;
/** Days of totals the dashboard reads: 30 shown, and the 30 before to compare with. */
export const DAYS_READ = 60;
/** A referring website's name is a host, at most this long. */
export const REFERRER_NAME_MAX = 253;
/** A `Referer` longer than this is not read. */
export const REFERRER_READ_MAX = 4096;
/** A page's address is kept to this many characters. */
export const PAGE_MAX = 200;
/** The name visits past a day's limit of different websites are kept under. */
export const OTHER_WEBSITES = '';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A moment's day, `YYYY-MM-DD`, UTC. */
export const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);

/** The mark an editor's look at its own published site carries, so the host counts none of it, the pages pressed on to
 *  either (site-dashboard.md "What is counted"). Its value is the day, so a shared copy of the address is counted again
 *  from the day after next. It says nothing of who looks. */
export const LOOK_PARAM = 'ls-look';

/** The site's address as the editor opens it. */
export function lookUrl(url: string, now: number = Date.now()): string {
  const marked = new URL(url);
  marked.searchParams.set(LOOK_PARAM, dayOf(now));
  return marked.toString();
}

/** The mark a request's address carries, when it still holds: today's or yesterday's. */
export function lookMarkOf(url: URL, now: number = Date.now()): string | null {
  const day = url.searchParams.get(LOOK_PARAM);
  return day === dayOf(now) || day === dayOf(now - DAY_MS) ? day : null;
}

/** The day `days` after `day` (before it when negative). */
export const dayPlus = (day: string, days: number): string =>
  dayOf(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS);

/** Whether a value is a day this module made. */
export function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || v.length !== 10) return false;
  const at = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(at) && dayOf(at) === v;
}

const LABEL_CHARS = new Set('abcdefghijklmnopqrstuvwxyz0123456789-_');

/** Whether a lower-case host reads as a website's name: dotted labels, and its last one not a number (an IPv4 address,
 *  which `URL` writes as four numbers). Read left to right, one pass. */
export function isWebsiteName(host: string): boolean {
  if (host.length > REFERRER_NAME_MAX) return false;
  const labels = host.split('.');
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) return false;
    for (const ch of label) if (!LABEL_CHARS.has(ch)) return false;
  }
  return !/^[0-9]+$/.test(labels.at(-1)!);
}

/** The referring website's name from a `Referer`: its host in lower case without `www.`, never its path, query, port or
 *  user name. Null for an IP address, an app's address, or anything that is not a website's. */
export function referrerName(referer: string): string | null {
  if (referer.length > REFERRER_READ_MAX) return null;
  let url: URL;
  try {
    url = new URL(referer);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  let host = url.hostname.toLowerCase();
  if (host.endsWith('.')) host = host.slice(0, -1);
  if (host.startsWith('www.') && host.indexOf('.', 4) !== -1) host = host.slice(4);
  return isWebsiteName(host) ? host : null;
}

// --- The host to the api -------------------------------------------------------------------------------------------

/** One page's totals over a batch. */
export type PageCount = {
  day: string;
  page: string;
  views: number;
  visits: number;
  /** Visits by referring website's name; the rest of `visits` were typed in or unknown. */
  from: Record<string, number>;
};

/** One site's totals over a batch. */
export type VisitBatch = { siteId: string; pages: PageCount[] };

/** The host's `COUNTS` binding: the api's named entrypoint `SiteCounts`. */
export type SiteCountsRpc = { record(batches: VisitBatch[]): Promise<void> };

// --- The api to the editor -----------------------------------------------------------------------------------------

export type DayVisits = { day: string; views: number; visits: number };

/** A referring website and its visits over the last 30 days; `OTHER_WEBSITES` for the rest together. */
export type ReferrerVisits = { name: string; visits: number };

export type PageVisits = {
  /** The page's address on the site, as it was opened. */
  page: string;
  views7: number;
  views30: number;
  visits7: number;
  visits30: number;
  from: ReferrerVisits[];
};

export type SiteVisits = {
  /** The day the last 7 and 30 days end with. */
  today: string;
  /** The first day anything was counted, or null. */
  since: string | null;
  /** The days with something counted, of the last 60, oldest first. */
  days: DayVisits[];
  /** The last 30 days' pages, most viewed first. */
  pages: PageVisits[];
  /** The last 30 days' referring websites, most visits first. */
  from: ReferrerVisits[];
};

/** A form on the site and what has come in through it. */
export type FormAnswers = {
  sectionId: string;
  /** Where its answers are kept: a liveplanner form, a plan's cards, or the owner's email. */
  kind: 'form' | 'plan' | 'email';
  /** The form's or the plan's name; '' when it has none. */
  name: string;
  route: string;
  /** How many it holds (a form), or has sent on (a Contact form). */
  total: number;
  /** How many this person has not seen. */
  unseen: number;
  /** The plan they are in, and the Form tab for a form. */
  planId?: string;
  tabId?: string;
};
export type SiteAnswers = { forms: FormAnswers[] };

/** A link to another website that is gone. */
export type DeadLink = { url: string; why: 'not_found' | 'no_site' };
export type DeadLinks = { links: DeadLink[]; checkedAt: number | null };
