// The previews still owed as the design was closed (docs/specs/031-photo/photo-store.md "Previews"): which photo pages
// this person changed whose new preview no save has carried yet, with the previews that are out of date for it. Kept in
// this browser, so the next open makes them; an unreadable or full storage forgets, never fails. Only ids are kept.
import { photosOf, type Tab } from '@livedesign/design';
import {
  readLocalStorageSafe,
  removeLocalStorageSafe,
  safeJson,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';
import { OWED_PREVIEWS_KEY } from './owed-previews-key';

export const OWED_PREVIEWS_MAX = 40;
export const OWED_PREVIEWS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// The out of date previews kept for one page, newest last: an edit made before the last preview was saved adds one.
const STALE_MAX = 4;

export type OwedPreview = {
  design: string;
  tab: string;
  page: string;
  // The previews (null: none) known not to show the page's picture.
  stale: (string | null)[];
  at: number;
};

const isOwed = (v: unknown): v is OwedPreview => {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    [o.design, o.tab, o.page].every((id) => typeof id === 'string') &&
    Array.isArray(o.stale) &&
    o.stale.every((id) => id === null || typeof id === 'string') &&
    typeof o.at === 'number'
  );
};

function readAll(now = Date.now()): OwedPreview[] {
  const raw = readLocalStorageSafe(OWED_PREVIEWS_KEY);
  const parsed = raw ? safeJson(raw) : null;
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isOwed).filter((o) => Math.abs(now - o.at) < OWED_PREVIEWS_MAX_AGE_MS);
}

function writeAll(all: readonly OwedPreview[]): void {
  if (all.length === 0) removeLocalStorageSafe(OWED_PREVIEWS_KEY);
  else writeLocalStorageSafe(OWED_PREVIEWS_KEY, JSON.stringify(all.slice(-OWED_PREVIEWS_MAX)));
}

/** Keeps the ones `keep` says; writes only when that drops any. */
function keepOnly(keep: (o: OwedPreview) => boolean): void {
  if (readLocalStorageSafe(OWED_PREVIEWS_KEY) === null) return;
  const all = readAll();
  const kept = all.filter(keep);
  if (kept.length !== all.length) writeAll(kept);
}

/** The page's picture changed, so `preview` (what it names now) no longer shows it. */
export function rememberOwedPreview(
  design: string,
  tab: string,
  page: string,
  preview: string | undefined,
): void {
  const all = readAll();
  const is = (o: OwedPreview) => o.design === design && o.tab === tab && o.page === page;
  const was = all.find(is)?.stale ?? [];
  const id = preview ?? null;
  const stale = [...was.filter((s) => s !== id), id].slice(-STALE_MAX);
  writeAll([...all.filter((o) => !is(o)), { design, tab, page, stale, at: Date.now() }]);
}

export function forgetOwedPreview(design: string, tab: string, page: string): void {
  keepOnly((o) => o.design !== design || o.tab !== tab || o.page !== page);
}

const outOfDate = (o: OwedPreview, tab: Pick<Tab, 'photos'>): boolean => {
  const photo = photosOf(tab)[o.page];
  return !!photo && o.stale.includes(photo.preview ?? null);
};

/** A save of the tab landed: its pages whose preview is new since (or that are gone) are owed none. */
export function owedPreviewsSaved(design: string, tab: Pick<Tab, 'id' | 'photos'>): void {
  keepOnly((o) => o.design !== design || o.tab !== tab.id || outOfDate(o, tab));
}

/** The pages of the open tab whose preview is still owed. Forgets those of its pages that are gone or have a new
 *  preview (made here and saved, or by someone else), and those of tabs the design no longer has (`tabIds`; null: the
 *  person sees only some of them). */
export function takeOwedPreviews(
  design: string,
  tab: Pick<Tab, 'id' | 'photos'>,
  tabIds: readonly string[] | null,
): string[] {
  keepOnly(
    (o) =>
      o.design !== design ||
      (o.tab === tab.id ? outOfDate(o, tab) : !tabIds || tabIds.includes(o.tab)),
  );
  return readAll()
    .filter((o) => o.design === design && o.tab === tab.id)
    .map((o) => o.page);
}
