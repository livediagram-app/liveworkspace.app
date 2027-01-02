// Old visit totals go with a site's daily upkeep, in its real room, when nobody visits it any more
// (docs/specs/040-publishing/site-dashboard.md "What is kept").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayOf, KEEP_DAYS } from '@livesites/api-schema/site-visits';
import { DOC, roomWorld } from '../site-room/automations/test-automation-world';

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 0, 1, 12), toFake: ['Date'] });
  for (const level of ['info', 'debug', 'warn'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const visit = () => ({
  day: dayOf(Date.now()),
  page: '/',
  views: 1,
  visits: 1,
  from: { 'news.example': 1 },
});

async function visited() {
  const w = roomWorld();
  await w.create();
  await w.room.recordVisits(DOC, [visit()]);
  const first = dayOf(Date.now());
  vi.setSystemTime(Date.now() + 10 * DAY);
  await w.room.recordVisits(DOC, [visit()]);
  const days = () =>
    ['visit_pages', 'visit_referrers'].map((t) =>
      w.rows(`SELECT day FROM ${t} ORDER BY day`).map((r) => r['day']),
    );
  return { ...w, days, first, second: dayOf(Date.now()) };
}

describe('visit totals past their 400 days', () => {
  it('are deleted by the daily upkeep with no new visit', async () => {
    const w = await visited();
    vi.setSystemTime(Date.parse(w.first) + (KEEP_DAYS - 1) * DAY);
    await w.alarm();
    expect(w.days()).toEqual([
      [w.first, w.second],
      [w.first, w.second],
    ]);
    vi.setSystemTime(Date.now() + DAY + 1);
    await w.alarm();
    expect(w.days()).toEqual([[w.second], [w.second]]);
    vi.setSystemTime(Date.now() + 11 * DAY);
    await w.alarm();
    expect(w.days()).toEqual([[], []]);
  });

  it('always have an upkeep coming, set again each day', async () => {
    const w = await visited();
    w.room.maintenanceAt = null;
    await w.room.recordVisits(DOC, [visit()]);
    expect(w.room.maintenanceAt).toBe(Date.now() + DAY);
    vi.setSystemTime(Date.now() + DAY);
    await w.alarm();
    expect(w.room.maintenanceAt).toBe(Date.now() + DAY);
  });

  it('that can’t be dropped never stop the rest of the upkeep', async () => {
    const w = await visited();
    vi.spyOn(w.room.visits, 'dropOld').mockImplementation(() => {
      throw new Error('locked');
    });
    vi.setSystemTime(Date.now() + 2 * DAY);
    await expect(w.alarm()).resolves.toBeUndefined();
    expect(w.room.maintenanceAt).toBe(Date.now() + DAY);
  });
});
