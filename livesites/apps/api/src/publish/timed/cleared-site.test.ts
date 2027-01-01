// A site whose published files were deleted after 30 days, in its real room (docs/specs/040-publishing/publishing.md
// "Unpublish"): what its timed changes and rules make of it, what the editor still has, and publishing it again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOC, roomWorld } from '../../site-room/automations/test-automation-world';
import { TAKEN_OFFLINE } from '../rule-publish';
import { closed, DAY, timedWorld, type Outside } from './timed-world';

vi.mock('../../accounts/notify', async (original) => ({
  ...(await original<typeof import('../../accounts/notify')>()),
  notifyRecipients: async (_env: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, `${id}@example.com`])),
}));

let outside: Outside;
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z'), toFake: ['Date'] });
  outside = { author: 200, mail: [], fail: null };
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const UP = '2026-12-17T09:00:00Z';
const files = (s: { objects: Map<string, unknown> }) =>
  [...s.objects.keys()].filter((k) => k.startsWith(`sites/${DOC}/`));

describe('a site whose published files have gone', () => {
  it('opens in the editor as it was, and publishes again with what its rule has up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed({ until: { on: '2027-03-01', at: '07:00' } }));
    await s.at(UP);
    expect(await s.page()).toContain('closed for Christmas');
    expect((await s.publish('POST', '/unpublish')).status).toBe(200);
    const tabs = s.rows('SELECT * FROM tabs');
    vi.setSystemTime(Date.now() + 30 * DAY);
    const opened = s.connect('edit');
    expect(await s.room.clearPublished(DOC)).toBe('cleared');
    expect(files(s)).toEqual([]);
    // An open panel reads the status again, so it offers no Roll Back to what has gone.
    expect(JSON.stringify(opened.sent)).toContain('publish-changed');
    expect((await s.status()).history.every((b) => !b.kept)).toBe(true);
    // The editor's own read of the site, and its content, unchanged.
    expect((await s.send('GET', `/api/sites/${DOC}`)).status).toBe(200);
    expect((await s.send('GET', `/api/sites/${DOC}/tabs/t1`)).status).toBe(200);
    expect(s.rows('SELECT * FROM tabs')).toEqual(tabs);
    await s.at(Date.now() + 1000);
    expect(files(s)).toEqual([]);
    await s.go();
    expect(await s.page()).toContain('closed for Christmas');
  });

  it('is not put back by a timed change that comes due, which waits for a publish', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed({ on: '2027-01-20', until: { on: '2027-03-01', at: '07:00' } }));
    await s.publish('POST', '/unpublish');
    vi.setSystemTime(Date.now() + 30 * DAY);
    expect(await s.room.clearPublished(DOC)).toBe('cleared');
    await s.at('2027-01-20T09:00:00Z');
    expect((await s.registry.api.site(DOC))?.state).toBe('unpublished');
    expect(files(s)).toEqual([]);
    await s.go();
    await s.at(Date.now() + 2000);
    expect(await s.page()).toContain('closed for Christmas');
  });

  it('is not put back by a rule’s Publish Site, which says it was unpublished by hand', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule({
      name: 'Every Friday',
      trigger: { kind: 'on_date', on: '2027-01-20', at: '09:00' } as never,
      steps: [{ kind: 'publish_site' }] as never,
    });
    expect(made.id).toBeTruthy();
    await s.publish('POST', '/unpublish');
    vi.setSystemTime(Date.now() + 30 * DAY);
    await s.room.clearPublished(DOC);
    await s.at('2027-01-20T09:00:00Z');
    expect(JSON.stringify(s.runs())).toContain(TAKEN_OFFLINE);
    expect((await s.registry.api.site(DOC))?.state).toBe('unpublished');
    expect(files(s)).toEqual([]);
  });

  it('a timed change going up as the daily run comes is left to finish', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    const rule = s.room.automations.store.get(made.id)!;
    const parts = [{ kind: 'notice' as const, notice: { words: 'We’re closed' } }];
    const [up, clear] = await Promise.all([
      s.room.timed.put(rule, { moment: Date.now(), parts }),
      s.room.clearPublished(DOC),
    ]);
    expect(up.ok).toBe(true);
    expect(clear).not.toBe('cleared');
    expect(await s.page()).toContain('We’re closed');
  });

  it('asked of a room with nothing stored, makes nothing there', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.publish('POST', '/unpublish');
    vi.setSystemTime(Date.now() + 30 * DAY);
    // The same site's room as a purge leaves it: no tables of its own.
    const { SITES_BUCKET, SITES_KV, SITE_REGISTRY } = s.env;
    const empty = roomWorld({ SITES_BUCKET, SITES_KV, SITE_REGISTRY });
    expect(await empty.room.clearPublished(DOC)).toBe('cleared');
    expect(files(s)).toEqual([]);
    expect(empty.rows("SELECT name FROM sqlite_master WHERE type = 'table'")).toEqual([]);
  });
});
