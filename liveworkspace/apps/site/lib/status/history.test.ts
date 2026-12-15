import type { StatusHistory } from '@liveworkspace/status';
import { describe, expect, it } from 'vitest';
import {
  dayView,
  formatDay,
  formatDuration,
  formatUptime,
  hasRuns,
  incidentsByService,
  loadHistory,
  speedDetail,
  speedHint,
  stripSummary,
  uptimeLabel,
  windowSpeed,
  windowUptime,
  windowWords,
} from './history';

// liveworkspace/docs/specs/010-site/site.md "Status": what the page makes of the stored history.

const AT = Date.parse('2026-10-25T09:07:00Z');
const H = 3_600_000;

function sampleHistory(): StatusHistory {
  return {
    v: 1,
    at: AT,
    from: '2026-10-21',
    days: 5,
    latest: { 'livediagram:api': ['u', 200, 120] },
    services: {
      'livediagram:api': { p: 99.17, w: 'ud-uu', u: [[1, 958]] },
    },
    incidents: [
      [
        'livediagram:api',
        Date.parse('2026-10-22T03:07:00Z'),
        Date.parse('2026-10-22T04:07:00Z'),
        'd',
        1,
        'timeout',
      ],
    ],
  };
}

const respond =
  (body: unknown, type = 'application/json'): typeof fetch =>
  async () =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      headers: { 'Content-Type': type },
    });

// The strip's words name the day in the reader's locale ("22 October", "October 22").
const LONG_22_OCT = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
}).format(Date.UTC(2026, 9, 22));

describe('loadHistory', () => {
  it('reads the history from this origin, in one request', async () => {
    const seen: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      seen.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      return new Response(JSON.stringify(sampleHistory()), {
        headers: { 'Content-Type': 'application/json' },
      });
    };
    expect(await loadHistory(fetchImpl)).toEqual(sampleHistory());
    expect(seen).toEqual(['/api/status/history']);
  });

  it('is null without a Worker behind the path, on a failure, or for the wrong shape', async () => {
    expect(await loadHistory(respond('<!doctype html>', 'text/html'))).toBeNull();
    expect(await loadHistory(respond({}))).toBeNull();
    const offline: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    expect(await loadHistory(offline)).toBeNull();
    expect(hasRuns({ ...sampleHistory(), at: null })).toBe(false);
    expect(hasRuns(sampleHistory())).toBe(true);
  });
});

describe('a day of the strip', () => {
  const h = sampleHistory();
  const incidents = incidentsByService(h).get('livediagram:api')!;

  it('gives the date, uptime, worst state and the incidents that touched it', () => {
    expect(dayView(h, 'livediagram:api', 1, incidents)).toEqual({
      day: '2026-10-22',
      uptime: 95.8,
      worst: 'down',
      incidents,
    });
    expect(dayView(h, 'livediagram:api', 2, incidents)).toMatchObject({
      uptime: null,
      worst: null,
      incidents: [],
    });
  });

  it('counts an ongoing incident on every day since it began', () => {
    const open = {
      ...h,
      incidents: [['livediagram:api', AT - 30 * H, null, 's', 30, null]],
    } as StatusHistory;
    const list = incidentsByService(open).get('livediagram:api')!;
    expect(dayView(open, 'livediagram:api', 3, list).incidents).toHaveLength(1);
    expect(dayView(open, 'livediagram:api', 4, list).incidents).toHaveLength(1);
    expect(dayView(open, 'livediagram:api', 1, list).incidents).toHaveLength(0);
  });

  it('says the strip in words', () => {
    expect(stripSummary(h, 'livediagram:api')).toBe(
      `99.17% up over 5 days; 1 day with incidents, the last on ${LONG_22_OCT}.`,
    );
    expect(stripSummary(h, 'nope')).toBe('No checks stored for the last 5 days yet.');
  });

  it('never calls a slow day an incident in the strip’s words', () => {
    const slow = {
      ...h,
      services: { 'livediagram:api': { p: 100, w: 'us-uu', u: [] } },
      incidents: [],
    } as StatusHistory;
    expect(stripSummary(slow, 'livediagram:api')).toBe(
      '100% up over 5 days; every day with checks fully up.',
    );
    const both = {
      ...h,
      services: { 'livediagram:api': { p: 99.17, w: 'ud-us', u: [[1, 958]] } },
    } as StatusHistory;
    expect(stripSummary(both, 'livediagram:api')).toBe(
      `99.17% up over 5 days; 1 day with incidents, the last on ${LONG_22_OCT}.`,
    );
  });
});

describe('formatting', () => {
  it('writes days, uptimes and durations briefly', () => {
    // The UTC day, in the reader's locale ("Sun 25 Oct", "Sun, Oct 25").
    expect(formatDay('2026-10-25')).toBe(
      new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(Date.UTC(2026, 9, 25)),
    );
    expect(formatDay('2026-10-25')).toMatch(/25/);
    expect(formatUptime(100)).toBe('100%');
    expect(formatUptime(99.9812)).toBe('99.98%');
    expect(formatDuration(45 * 60_000)).toBe('45 min');
    expect(formatDuration(2 * H + 5 * 60_000)).toBe('2 h 5 min');
    expect(formatDuration(76 * H)).toBe('3 d 4 h');
  });
});

describe('the uptime figures', () => {
  it('names a figure with its window, in Title Case', () => {
    expect(uptimeLabel(99.95, 90)).toBe('99.95% Uptime, Last 90 Days');
    expect(uptimeLabel(99.5, 30)).toBe('99.5% Uptime, Last 30 Days');
    expect(uptimeLabel(100, 90)).toBe('100% Uptime, Last 90 Days');
    expect(windowWords(1)).toBe('Last Day');
  });

  it('reads a group’s uptime and the page’s, and nothing when the answer has none', () => {
    const h: StatusHistory = {
      ...sampleHistory(),
      uptime: { all: 99.9, groups: { livediagram: 99.17, liveplanner: null } },
    };
    expect(windowUptime(h, 'livediagram')).toBe(99.17);
    expect(windowUptime(h, 'all')).toBe(99.9);
    // No checks in the window, a group the answer doesn't know, an answer stored before uptime, no history: no figure.
    expect(windowUptime(h, 'liveplanner')).toBeNull();
    expect(windowUptime(h, 'livedesign')).toBeNull();
    expect(windowUptime(sampleHistory(), 'livediagram')).toBeNull();
    expect(windowUptime(null, 'all')).toBeNull();
  });
});

// liveworkspace/docs/specs/009-status/status.md "Performance": the words of a badge's card and the page tile's hint.
describe('speed', () => {
  const withSpeed = (services: Record<string, [number | null, number | null]>): StatusHistory => ({
    ...sampleHistory(),
    speed: { recent: 3, usual: 28, services },
  });
  const nameOf = (id: string) => `[${id}]`;
  const ids = ['a:x', 'a:y', 'a:z'];

  it('gives the typical answer and its windows when normal, saying how many were judged', () => {
    const h = withSpeed({ 'a:x': [100, 90], 'a:y': [1200, 1150], 'a:z': [null, 100] });
    const r = windowSpeed(h, 'a', ids);
    expect(r.level).toBe('normal');
    expect(speedDetail(r, h, nameOf)).toBe(
      'Typical answer 650 ms over the last 3 days, against a usual 620 ms over the 28 days before. All 2 services judged are at their usual speed; 1 more has too few checks yet.',
    );
    expect(speedHint(r, h)).toBe('650 ms typical, last 3 days');
    const one = withSpeed({ 'a:x': [100, 90] });
    expect(speedDetail(windowSpeed(one, 'a', ids), one, nameOf)).toBe(
      'Typical answer 100 ms over the last 3 days, against a usual 90 ms over the 28 days before. The one service judged is at its usual speed.',
    );
  });

  it('names the service furthest from its usual speed when slower', () => {
    const h = withSpeed({ 'a:x': [100, 90], 'a:y': [12_000, 1000] });
    const r = windowSpeed(h, 'a', ids);
    expect(r.level).toBe('very');
    expect(speedDetail(r, h, nameOf)).toBe(
      'Furthest from its usual speed: [a:y], 12 s over the last 3 days, against a usual 1.0 s over the 28 days before. 1 of 2 services slower than usual.',
    );
    expect(speedHint(r, h)).toBe('1 of 2 slower than usual');
  });

  it('says what it takes to judge when nothing can be, with or without the field', () => {
    for (const h of [withSpeed({ 'a:x': [null, null] }), sampleHistory(), null]) {
      const r = windowSpeed(h, 'a', ids);
      expect(r.level).toBeNull();
      expect(speedDetail(r, h, nameOf)).toBe(
        'Too few checks to judge the speed yet: it takes 24 answered checks over the last 3 days, and 7 days with answers in the 28 days before, to compare them.',
      );
      expect(speedHint(r, h)).toBe('too few checks yet');
    }
  });

  it('names a one-day window in the singular', () => {
    const h: StatusHistory = {
      ...sampleHistory(),
      speed: { recent: 1, usual: 1, services: { 'a:x': [100, 100] } },
    };
    expect(speedHint(windowSpeed(h, 'a', ids), h)).toBe('100 ms typical, last day');
  });
});
