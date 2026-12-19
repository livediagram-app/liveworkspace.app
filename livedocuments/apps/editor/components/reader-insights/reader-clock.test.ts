// A reader's clock (docs/specs/012-collaboration/reader-insights.md "What is recorded"; blueprint RI13): a page counts
// at 2 seconds on screen, its time caps at 5 minutes, writes come at most every 30 seconds, and a private reader
// (Global Privacy Control, Do Not Track) sends no pages.
import { describe, expect, it } from 'vitest';
import { READER_FLUSH_MS, READER_PAGE_CAP_MS, READER_PAGE_MIN_MS } from '@livedocuments/api-schema';
import { browserAsksPrivacy, ReaderClock } from './reader-clock';

const page = (id: string, last = false) => ({ tab: 't1', page: id, last });

describe('ReaderClock', () => {
  it('counts nothing under 2 seconds, and no open is made', () => {
    const clock = new ReaderClock();
    clock.show(page('p1'), 0);
    expect(clock.untilCount(500)).toBe(READER_PAGE_MIN_MS - 500);
    clock.show(page('p2'), READER_PAGE_MIN_MS - 1);
    clock.show(null, READER_PAGE_MIN_MS * 1.5);
    expect(clock.opened).toBe(false);
    expect(clock.due(10_000, true)).toBe(false);
    expect(clock.take('rv_1', 10_000, false).pages).toEqual([]);
  });

  it('makes the open at the first page that stays 2 seconds, and times it from when it showed', () => {
    const clock = new ReaderClock();
    clock.show(page('p1'), 0);
    expect(clock.tick(READER_PAGE_MIN_MS - 1)).toBe(false);
    expect(clock.tick(READER_PAGE_MIN_MS)).toBe(true);
    expect(clock.tick(READER_PAGE_MIN_MS + 10)).toBe(false);
    expect(clock.untilCount(READER_PAGE_MIN_MS + 10)).toBeNull();
    expect(clock.due(READER_PAGE_MIN_MS, true)).toBe(true);
    const write = clock.take('rv_1', 5000, false);
    expect(write).toEqual({
      view: 'rv_1',
      pages: [{ tab: 't1', page: 'p1', ms: 5000 }],
      ended: false,
    });
  });

  it('caps a page at 5 minutes, however long the tab sits open', () => {
    const clock = new ReaderClock();
    clock.show(page('p1'), 0);
    clock.tick(READER_PAGE_MIN_MS);
    expect(clock.take('rv_1', 60 * 60_000, false).pages[0]!.ms).toBe(READER_PAGE_CAP_MS);
  });

  it('adds a page seen twice, and marks the end when the last page counts', () => {
    const clock = new ReaderClock();
    clock.show(page('p1'), 0);
    clock.show(page('p2', true), 3000);
    clock.show(page('p1'), 4000);
    expect(clock.take('rv_1', 7000, false)).toEqual({
      view: 'rv_1',
      pages: [{ tab: 't1', page: 'p1', ms: 6000 }],
      ended: false,
    });
    clock.show(page('p2', true), 7000);
    clock.show(null, 9500);
    const write = clock.take('rv_1', 9500, false);
    expect(write.ended).toBe(true);
    expect(write.pages).toEqual([
      { tab: 't1', page: 'p1', ms: 6000 },
      { tab: 't1', page: 'p2', ms: 2500 },
    ]);
  });

  it('sends at most every 30 seconds, only when something changed, unless forced', () => {
    const clock = new ReaderClock();
    clock.show(page('p1'), 0);
    clock.tick(READER_PAGE_MIN_MS);
    clock.take('rv_1', READER_PAGE_MIN_MS, false);
    clock.tick(10_000);
    expect(clock.due(10_000)).toBe(false);
    expect(clock.due(10_000, true)).toBe(true);
    expect(clock.due(READER_PAGE_MIN_MS + READER_FLUSH_MS)).toBe(true);
    clock.show(null, 20_000);
    clock.take('rv_1', 20_000, false);
    expect(clock.due(20_000 + READER_FLUSH_MS * 2)).toBe(false);
  });

  it('keeps a private reader to the open and the end: no pages, no times', () => {
    const clock = new ReaderClock();
    clock.show(page('p1', true), 0);
    clock.tick(READER_PAGE_MIN_MS);
    expect(clock.take('rv_1', 9000, true)).toEqual({
      view: 'rv_1',
      pages: [],
      ended: true,
      private: true,
    });
  });
});

describe('browserAsksPrivacy', () => {
  const nav = (gpc: unknown, dnt: string | null) =>
    ({ globalPrivacyControl: gpc, doNotTrack: dnt }) as unknown as Navigator;
  it('is private under Global Privacy Control or Do Not Track, and not otherwise', () => {
    expect(browserAsksPrivacy(nav(true, null))).toBe(true);
    expect(browserAsksPrivacy(nav(undefined, '1'))).toBe(true);
    expect(browserAsksPrivacy(nav(false, '0'))).toBe(false);
    expect(browserAsksPrivacy(nav(undefined, null))).toBe(false);
  });
});
