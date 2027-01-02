// The daily run over every site (docs/specs/040-publishing/blueprints/publish-api.md "The daily run"): what is due, in
// what order, how many, what one failing site does to the rest, and what a registry from before it does.
import { cpuBudgetMs, cpuMsOf, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { FILES_SWEEP_A_DAY, FILES_SWEEP_AT_ONCE } from './constants';
import { sweepPublishedFiles } from './files-sweep';
import { DAY, moderationWorld } from './moderation-world';
import { deletePrefix } from './publish-service';
import { RegistryCore } from './registry-core';
import { memoryBucket, memoryKv, nodeRegistrySql, registryApiOf, testRegistry } from './testing';
import type { Env } from '../types';

const START = 1_800_000_000_000;
/** CPU budgets over 1,000 sites: finding a day's sites, and clearing them. */
const LISTING_MS = 10;
const DAY_OF_SWEEP_MS = 1_000;

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** `count` sites, each unpublished a minute after the one before. */
async function many(count: number) {
  let t = START;
  const reg = testRegistry(() => t);
  for (let i = 0; i < count; i += 1) {
    await reg.core.goLive({ siteId: `s${i}`, owner: 'a', buildId: 'b', name: `site-${i}` });
    await reg.core.unpublish(`s${i}`);
    t += 60_000;
  }
  const clear = async (siteId: string) => {
    if (!(await reg.core.claimFiles(siteId))) return 'kept' as const;
    reg.core.filesDeleted(siteId);
    return 'cleared' as const;
  };
  return { ...reg, clear, go: (ms: number) => void (t += ms) };
}

describe('the daily deletion of published files', () => {
  it('takes the oldest first, so many a day, and carries on the next', async () => {
    const w = await many(5);
    w.go(30 * DAY);
    const seen: string[] = [];
    const clear = async (id: string) => (seen.push(id), w.clear(id));
    expect(await sweepPublishedFiles(w.api, clear, 2)).toEqual({ cleared: 2, left: 0, failed: 0 });
    expect(seen).toEqual(['s0', 's1']);
    await sweepPublishedFiles(w.api, clear, 2);
    await sweepPublishedFiles(w.api, clear, 2);
    expect(seen).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expect(await sweepPublishedFiles(w.api, clear, 2)).toEqual({ cleared: 0, left: 0, failed: 0 });
  });

  it('goes on past a site that fails, and puts it behind the others', async () => {
    const w = await many(4);
    w.go(30 * DAY);
    const clear = async (id: string) => {
      if (id === 's0') throw new Error('its page /private is stuck');
      return w.clear(id);
    };
    expect(await sweepPublishedFiles(w.api, clear, 2)).toEqual({ cleared: 1, left: 0, failed: 1 });
    expect(w.core.filesDue(10)).toEqual(['s2', 's3', 's0']);
    // Its id only.
    expect(vi.mocked(console.warn).mock.calls).toEqual([
      ['[publish] published files not deleted', { siteId: 's0' }],
    ]);
    const mute = { ...w.api, filesLater: () => Promise.reject(new Error('down')) };
    expect(await sweepPublishedFiles(mute, clear, 9)).toMatchObject({ cleared: 2, failed: 1 });
  });

  it('finds a live, held or taken-down site never due, and one published since left alone', async () => {
    const w = await many(4);
    await w.core.goLive({ siteId: 's0', owner: 'a', buildId: 'b2' });
    await w.core.moderate('s1', 'hold', null, 'moderator');
    await w.core.moderate('s2', 'take-down', null, 'moderator');
    w.go(40 * DAY);
    const due = w.core.filesDue(10);
    expect(due).toEqual(['s3']);
    await w.core.goLive({ siteId: 's3', owner: 'a', buildId: 'b2' });
    expect(await sweepPublishedFiles({ ...w.api, filesDue: async () => due }, w.clear)).toEqual({
      cleared: 0,
      left: 1,
      failed: 0,
    });
    expect(w.core.site('s3')?.buildId).toBe('b2');
  });

  it('gives a site unpublished before this its 30 days from now', async () => {
    const sql = nodeRegistrySql();
    sql.script(
      `CREATE TABLE sites (site_id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL, build_id TEXT, name TEXT,
         primary_host TEXT, free INTEGER NOT NULL DEFAULT 1, show_badge INTEGER NOT NULL DEFAULT 1, frame_origins TEXT,
         version INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, unpublished_at INTEGER,
         trashed_live INTEGER NOT NULL DEFAULT 0);`,
    );
    const add = (id: string, state: string, at: number | null) =>
      sql.run(
        "INSERT INTO sites (site_id, owner, state, build_id, updated_at, unpublished_at) VALUES (?, 'a', ?, 'b', 1, ?)",
        id,
        state,
        at,
      );
    add('old', 'unpublished', START - 300 * DAY);
    add('recent', 'unpublished', START - DAY);
    add('live', 'live', null);
    let t = START;
    const open = () => new RegistryCore(sql, memoryKv().kv, 'livesites.app', () => t);
    expect(open().filesDue(10)).toEqual([]);
    // Opened again, as after any deploy, the days already waited still count.
    t += 29 * DAY;
    expect(open().filesDue(10)).toEqual([]);
    expect(await open().claimFiles('old')).toBe(false);
    t += DAY;
    expect(open().filesDue(10)).toEqual(['old', 'recent']);
    // One unpublished from here on has its own 30 days, and no others.
    await open().goLive({ siteId: 'live', owner: 'a', buildId: 'b', name: 'later' });
    await open().unpublish('live');
    t += 30 * DAY;
    expect(open().filesDue(10)).toContain('live');
  });

  it('clears 1,000 sites in five days of it, reading each day only what it takes', async () => {
    const w = await many(1000);
    w.go(30 * DAY);
    const { bucket, objects } = memoryBucket();
    for (let i = 0; i < 1000; i += 1)
      for (let f = 0; f < 20; f += 1)
        objects.set(`sites/s${i}/b/${f}.html`, { body: new Uint8Array(1) });
    let calls = 0;
    const api = Object.fromEntries(
      Object.entries(registryApiOf(w.core)).map(([name, fn]) => [
        name,
        (...args: never[]) => {
          calls += 1;
          return (fn as (...a: never[]) => Promise<unknown>)(...args);
        },
      ]),
    ) as typeof w.api;
    let now = 0;
    let most = 0;
    const days: number[] = [];
    const listing: number[] = [];
    const clear = async (id: string) => {
      most = Math.max(most, (now += 1));
      try {
        if (!(await api.claimFiles(id))) return 'kept';
        await deletePrefix(bucket, `sites/${id}/`);
        await api.filesDeleted(id);
        return 'cleared';
      } finally {
        now -= 1;
      }
    };
    while (w.core.filesDue(1).length > 0) {
      listing.push(cpuMsOf(() => void w.core.filesDue(FILES_SWEEP_A_DAY)));
      calls = 0;
      let done: unknown;
      days.push(
        await cpuMsOfAsync(async () => {
          done = await sweepPublishedFiles(api, clear);
        }),
      );
      expect(done).toEqual({ cleared: FILES_SWEEP_A_DAY, left: 0, failed: 0 });
      // One list, then a claim and an end for each.
      expect(calls).toBe(1 + 2 * FILES_SWEEP_A_DAY);
    }
    expect(days).toHaveLength(1000 / FILES_SWEEP_A_DAY);
    expect(most).toBe(FILES_SWEEP_AT_ONCE);
    expect(objects.size).toBe(0);
    // Listing is one indexed read; a day is mostly this bucket's own scan of every key for each site.
    expect(Math.max(...listing)).toBeLessThan(cpuBudgetMs(LISTING_MS));
    expect(Math.max(...days)).toBeLessThan(cpuBudgetMs(DAY_OF_SWEEP_MS));
    // What the PR quotes: RECORD_SWEEP=1 prints it.
    if ((globalThis as { process?: { env: Record<string, string> } }).process?.env.RECORD_SWEEP)
      process.stdout.write(
        `listing ${Math.max(...listing).toFixed(1)} ms at most; a day ${Math.max(...days).toFixed(0)} ms at most\n`,
      );
  });
});

describe('the daily run', () => {
  const daily = async (env: Env) => {
    const after: Promise<unknown>[] = [];
    await worker.scheduled?.({} as ScheduledController, env, {
      waitUntil: (p: Promise<unknown>) => void after.push(p),
    } as ExecutionContext);
    await Promise.all(after);
  };

  it('deletes reports older than 90 days with no new one, and keeps the rest', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.report('spam');
    w.go(DAY);
    await w.report('copyright');
    w.go(89.5 * DAY);
    await daily(w.env);
    expect(w.core.reportsSince(0).map((r) => r.reason)).toEqual(['copyright']);
    w.go(DAY);
    await daily(w.env);
    expect(w.core.reportsSince(0)).toEqual([]);
    await daily(w.env);
  });

  it('sends what is owed, asks Cloudflare again and deletes files, each whatever the others do', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    await w.publish('s2', 'long-gone');
    await w.core.unpublish('s2');
    w.outside.cloudflare = 0;
    w.outside.mailFails = true;
    await w.moderate({ action: 'take-down' });
    w.go(30 * DAY);
    w.outside.cloudflare = 200;
    w.outside.mailFails = false;
    const cleared: string[] = [];
    const registry = {
      ...w.api,
      dropOldReports: () => Promise.reject(new Error('down')),
    };
    await daily({
      ...w.env,
      SITE_REGISTRY: { idFromName: () => 'r', get: () => registry },
      SITE_ROOM: {
        idFromName: (id: string) => id,
        get: (id: string) => ({
          outline: async () => ({ meta: { ownerId: 'user_o', name: 'Harbour' } }),
          clearPublished: async () => (cleared.push(id), 'cleared'),
        }),
      },
    } as unknown as Env);
    expect(w.deleted).toEqual(['cf1']);
    expect(w.mail.map((m) => m.subject)).toEqual(['Harbour was taken down']);
    // The taken-down site is not one of them.
    expect(cleared).toEqual(['s2']);
  });

  it('does nothing where the api doesn’t publish', async () => {
    await expect(daily({} as Env)).resolves.toBeUndefined();
  });
});
