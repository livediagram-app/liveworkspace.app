import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDailyReturn } from './daily-return';

const KEY = 'liveplanner:v2:last-active-day';
const DAY = 86_400_000;
const MON = Date.UTC(2026, 9, 26, 9);

// The site's cookie choice (telemetry.md "Consent first"): Accept unless a test says otherwise, and the page's state as
// the boot script marked it (`off` where the person's events are off).
function stubStorage(consent: string | null = 'lw_consent=1', state: string | null = null) {
  const map = new Map<string, string>();
  vi.stubGlobal('document', {
    cookie: consent ?? '',
    documentElement: { getAttribute: (k: string) => (k === 'data-lw-consent' ? state : null) },
  });
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    },
  });
  return map;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createDailyReturn', () => {
  it('seeds the first day without a report, then reports once on each later UTC day', () => {
    stubStorage();
    let now = MON;
    const report = vi.fn();
    const open = createDailyReturn({ storageKey: KEY, report, now: () => now });
    open(false);
    open(false);
    expect(report).not.toHaveBeenCalled();
    now = MON + DAY;
    open(true);
    open(false);
    expect(report.mock.calls).toEqual([[true]]);
    now = MON + 3 * DAY;
    open(false);
    expect(report.mock.calls).toEqual([[true], [false]]);
  });

  it('counts once a day across every gate sharing the key (the editor and the Explorer)', () => {
    const map = stubStorage();
    map.set(KEY, '2026-10-25');
    const editor = vi.fn();
    const explorer = vi.fn();
    createDailyReturn({ storageKey: KEY, report: explorer, now: () => MON })(false);
    createDailyReturn({ storageKey: KEY, report: editor, now: () => MON })(false);
    expect(explorer).toHaveBeenCalledTimes(1);
    expect(editor).not.toHaveBeenCalled();
  });

  it('keeps each app to its own key: a return to one app is not a return to another', () => {
    const map = stubStorage();
    map.set('livedocuments:v2:last-active-day', '2026-10-25');
    const report = vi.fn();
    createDailyReturn({ storageKey: KEY, report, now: () => MON })(false);
    expect(report).not.toHaveBeenCalled();
    expect(map.get(KEY)).toBe('2026-10-26');
  });

  it('rolls at midnight UTC', () => {
    const map = stubStorage();
    map.set(KEY, '2026-10-25');
    const report = vi.fn();
    createDailyReturn({ storageKey: KEY, report, now: () => Date.UTC(2026, 9, 25, 23, 59) })(false);
    expect(report).not.toHaveBeenCalled();
    createDailyReturn({ storageKey: KEY, report, now: () => Date.UTC(2026, 9, 26, 0, 0) })(false);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('reports nothing where storage is missing or throws', () => {
    const report = vi.fn();
    createDailyReturn({ storageKey: KEY, report })(false);
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    });
    createDailyReturn({ storageKey: KEY, report })(false);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => '2026-01-01',
        setItem: () => {
          throw new Error('quota');
        },
      },
    });
    createDailyReturn({ storageKey: KEY, report })(false);
    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ['before the cookie choice is made', null],
    ['after Decline', 'other=1; lw_consent=0'],
  ])('reads, writes and reports nothing %s', (_when, consent) => {
    const map = stubStorage(consent);
    map.set(KEY, '2026-10-25');
    const report = vi.fn();
    createDailyReturn({ storageKey: KEY, report, now: () => MON })(true);
    expect(report).not.toHaveBeenCalled();
    expect(map.get(KEY)).toBe('2026-10-25');
    const fresh = stubStorage(consent);
    createDailyReturn({ storageKey: KEY, report, now: () => MON })(true);
    expect(fresh.has(KEY)).toBe(false);
  });

  it('keeps the stamp once accepted, read from the cookie among others', () => {
    const map = stubStorage('a=b; lw_consent=1; c=d');
    createDailyReturn({ storageKey: KEY, report: vi.fn(), now: () => MON })(false);
    expect(map.get(KEY)).toBe('2026-10-26');
  });

  it('keeps no stamp while the person has events off, even after an earlier Accept', () => {
    const map = stubStorage('lw_consent=1', 'off');
    map.set(KEY, '2026-10-25');
    const report = vi.fn();
    createDailyReturn({ storageKey: KEY, report, now: () => MON })(true);
    expect(report).not.toHaveBeenCalled();
    expect(map.get(KEY)).toBe('2026-10-25');
  });

  it('takes a consent check of its own', () => {
    const map = stubStorage(null);
    createDailyReturn({ storageKey: KEY, report: vi.fn(), now: () => MON, consented: () => true })(
      false,
    );
    expect(map.get(KEY)).toBe('2026-10-26');
  });
});
