// A reader's clock (docs/specs/012-collaboration/reader-insights.md "What is recorded"; blueprint RI13): which pages an
// open counted and how long each was on screen. Pure: the caller says what is on screen and when, so the 2 seconds,
// the 5 minute cap and the batching are tested with a fake clock. Nothing here reads the DOM, the network or a timer.
import {
  READER_FLUSH_MS,
  READER_PAGE_CAP_MS,
  READER_PAGE_MIN_MS,
  type ReaderViewWrite,
} from '@livedocuments/api-schema';

/** A page on screen: its tab, its id, and whether it is the tab's last (reaching it is reaching the end). */
export type ShownPage = { tab: string; page: string; last: boolean };

type Entry = { tab: string; page: string; ms: number; counted: boolean };
type Stretch = { key: string; since: number; folded: number; last: boolean };

const keyOf = (p: { tab: string; page: string }) => `${p.tab}\u0000${p.page}`;

export class ReaderClock {
  private readonly entries = new Map<string, Entry>();
  private stretch: Stretch | null = null;
  private ended = false;
  private changed = false;
  private sentAt: number | null = null;
  /** Whether any page has counted: until one does there is no open, and nothing is sent. */
  opened = false;

  /** The page now on screen, or null for none (between pages, a hidden tab, the reader gone). */
  show(page: ShownPage | null, now: number): void {
    this.tick(now);
    if (page && this.stretch?.key === keyOf(page)) return;
    if (!page) {
      this.stretch = null;
      return;
    }
    const key = keyOf(page);
    if (!this.entries.has(key))
      this.entries.set(key, { tab: page.tab, page: page.page, ms: 0, counted: false });
    this.stretch = { key, since: now, folded: 0, last: page.last };
  }

  /** Folds the running stretch in. A page counts once its stretch reaches 2 seconds; a counted page's time grows to
   *  the cap. True when this made the open (its first count). */
  tick(now: number): boolean {
    const s = this.stretch;
    if (!s) return false;
    const entry = this.entries.get(s.key)!;
    const run = Math.max(0, now - s.since);
    let opening = false;
    if (!entry.counted && run >= READER_PAGE_MIN_MS) {
      entry.counted = true;
      this.changed = true;
      if (s.last) this.ended = true;
      if (!this.opened) opening = this.opened = true;
    }
    if (entry.counted) {
      const add = run - s.folded;
      s.folded = run;
      const next = Math.min(READER_PAGE_CAP_MS, entry.ms + add);
      if (next !== entry.ms) {
        entry.ms = next;
        this.changed = true;
      }
    }
    return opening;
  }

  /** How long until the page on screen would count, or null when nothing is waiting to count. */
  untilCount(now: number): number | null {
    const s = this.stretch;
    if (!s || this.entries.get(s.key)!.counted) return null;
    return Math.max(0, s.since + READER_PAGE_MIN_MS - now);
  }

  /** Whether a write is due: the open made and something changed, at most every 30 seconds (`force` for the first
   *  count and the page going). */
  due(now: number, force = false): boolean {
    if (!this.opened || !this.changed) return false;
    return force || this.sentAt === null || now - this.sentAt >= READER_FLUSH_MS;
  }

  /** The open's numbers so far, marked sent. A private reader sends no pages. */
  take(view: string, now: number, privateReader: boolean): ReaderViewWrite {
    this.tick(now);
    this.changed = false;
    this.sentAt = now;
    const pages = privateReader
      ? []
      : [...this.entries.values()]
          .filter((e) => e.counted)
          .map((e) => ({ tab: e.tab, page: e.page, ms: Math.round(e.ms) }));
    return { view, pages, ended: this.ended, ...(privateReader ? { private: true } : {}) };
  }
}

/** The browser's privacy signals (Global Privacy Control, Do Not Track): either makes the reader private. */
export function browserAsksPrivacy(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  const gpc = (nav as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
  return gpc === true || nav.doNotTrack === '1';
}
