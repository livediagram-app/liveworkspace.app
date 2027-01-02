// The published files of a site unpublished for 30 days (docs/specs/040-publishing/publishing.md "Unpublish"), against
// every way a site is put back: by a publish, Roll Back or the Trash, before, during and after. The editor's own copy of
// the site is never touched.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import { sqliteD1 } from '../test-sqlite-d1';
import type { SiteEnv } from '../types';
import { clearPublished } from './clear-published';
import {
  publishSite,
  rollBack,
  savedSite,
  siteProblems,
  type PublishContext,
} from './publish-service';
import { publishStatus } from './publish-status';
import { inTurn, runPublish, type PublishingRule } from './run-publish';
import { fontsFetch, memoryBucket, pngHeader, testRegistry } from './testing';

const DAY = 24 * 60 * 60 * 1000;
const WHO = { by: 'user_o', byName: 'Ada' };

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

function world() {
  let t = 1_800_000_000_000;
  const now = () => t;
  const { env, sql } = sqliteD1();
  sql.exec(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id) VALUES ('site-1', 1, 1, 'Bakery', 'user_o')`,
  );
  sql
    .prepare('INSERT INTO tabs (id, name, data, updated_at) VALUES (?, ?, ?, 1)')
    .run(
      't1',
      'Site',
      JSON.stringify({ id: 't1', name: 'Site', elements: [], site: bakerySite() }),
    );
  sql.exec(
    "INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES ('site-1', 't1', 0, 1)",
  );
  const { bucket, objects } = memoryBucket();
  // Another site's files, and the fonts every site shares.
  objects.set('sites/site-10/b_x/index.html', { body: new Uint8Array(1) });
  const registry = testRegistry(now);
  const read: string[] = [];
  const pc: PublishContext = {
    db: env.SITE_DB,
    bucket,
    registry: registry.api,
    siteId: 'site-1',
    sitesDomain: 'livesites.app',
    appOrigin: 'https://www.livesites.app',
    owner: 'user_o',
    pro: null,
    now,
    fetch: fontsFetch().fetch,
    pictures: {
      media: async (id) => {
        read.push(id);
        return { owner: 'user_o', bytes: pngHeader(id === 'img-hero' ? 2400 : 900, 900) };
      },
      owners: new Set(['user_o']),
      placed: new Set(),
    },
    ownOrigins: ['https://www.livesites.app'],
  };
  const mine = () => [...objects.keys()].filter((k) => k.startsWith('sites/site-1/')).sort();
  const publish = (name?: string) =>
    publishSite(pc, { ...WHO, ...(name ? { name } : {}) }, () => {});
  const press = (name?: string) =>
    runPublish({} as SiteEnv, pc, { ...WHO, ...(name ? { name } : {}) }, () => {});
  const clear = () => clearPublished('site-1', { registry: registry.api, bucket, db: env.SITE_DB });
  const status = () =>
    publishStatus(pc, {
      can: { publish: true, manage: true, signedIn: true },
      customDomainsAvailable: false,
      siteName: 'Bakery',
    });
  /** Every file the live build's pages name is there: its pages, styles and pictures. */
  const whole = () => {
    const { buildId } = registry.core.site('site-1')!;
    const at = `sites/site-1/${buildId}/`;
    expect(objects.has(`${at}index.html`)).toBe(true);
    expect(objects.has(`${at}menu/index.html`)).toBe(true);
    expect(objects.has(`${at}_host/published.json`)).toBe(true);
    const pages = [...objects].filter(([k]) => k.startsWith(at) && k.endsWith('.html'));
    const shas = new Set(
      pages.flatMap(([, o]) =>
        [
          ...new TextDecoder()
            .decode(o.body)
            .matchAll(/_media\/([0-9a-f]{64})|\b([0-9a-f]{64})\b/g),
        ].map((m) => m[1] ?? m[2]!),
      ),
    );
    const pictures = [...shas].filter((sha) => !objects.has(`fonts/${sha}.woff2`));
    expect(pictures.length).toBeGreaterThan(0);
    for (const sha of pictures) expect(objects.has(`sites/site-1/media/${sha}`), sha).toBe(true);
  };
  /** The next delete waits here, as a slow bucket's would. */
  const hold = () => {
    let open = () => {};
    const gate = new Promise<void>((done) => (open = done));
    let reached = () => {};
    const begun = new Promise<void>((done) => (reached = done));
    const real = bucket.delete.bind(bucket);
    bucket.delete = async (keys) => {
      reached();
      await gate;
      return real(keys);
    };
    return { begun, open: () => open() };
  };
  return {
    ...{ pc, env, sql, bucket, objects, registry, read, mine, publish, press, clear, status },
    ...{ whole, hold, go: (ms: number) => void (t += ms) },
  };
}

async function unpublished(days = 30) {
  const w = world();
  const first = await w.publish('harbour');
  w.go(1000);
  const second = await w.publish();
  await w.registry.core.unpublish('site-1');
  w.go(days * DAY);
  return { ...w, first, second };
}

describe('a site unpublished for 30 days', () => {
  it('loses every published file, and nothing else', async () => {
    const w = await unpublished();
    expect(w.mine().length).toBeGreaterThan(10);
    const fonts = [...w.objects.keys()].filter((k) => k.startsWith('fonts/'));
    const tabs = w.sql.prepare('SELECT * FROM tabs').all();
    expect(await w.clear()).toBe('cleared');
    expect(w.mine()).toEqual([]);
    expect([...w.objects.keys()].sort()).toEqual([...fonts, 'sites/site-10/b_x/index.html'].sort());
    // The editor's own: the site and the pictures it names, as they were.
    expect(w.sql.prepare('SELECT * FROM tabs').all()).toEqual(tabs);
    expect(JSON.stringify(await savedSite(w.env.SITE_DB, 'site-1'))).toContain('img-hero');
    expect(w.registry.kv.read('site:site-1')).toMatchObject({
      state: 'unpublished',
      buildId: null,
    });
  });

  it('keeps them until its 30 days are up', async () => {
    const w = await unpublished(29.9);
    const before = w.mine();
    expect(await w.clear()).toBe('kept');
    expect(w.mine()).toEqual(before);
  });

  it('says when its address may be released, while it still holds one', async () => {
    const w = await unpublished(31);
    const { address, addressReleasesAt } = await w.status();
    expect(address?.name).toBe('harbour');
    expect(addressReleasesAt).toBe(w.registry.core.site('site-1')!.unpublishedAt! + 30 * DAY);
    await w.press();
    expect((await w.status()).addressReleasesAt).toBeUndefined();
  });

  it('shows its history with no Roll Back, and refuses one', async () => {
    const w = await unpublished();
    expect((await w.status()).history.map((b) => b.kept)).toEqual([true, true]);
    await w.clear();
    const { history, liveBuild, changes, state } = await w.status();
    expect(history.map((b) => b.kept)).toEqual([false, false]);
    expect({ liveBuild, changes, state }).toEqual({
      liveBuild: null,
      changes: null,
      state: 'unpublished',
    });
    await expect(rollBack(w.pc, { ...WHO, buildId: w.first.buildId })).rejects.toMatchObject({
      error: 'not_found',
    });
  });

  it('publishes again from scratch, at another address, reading every picture again', async () => {
    const w = await unpublished();
    await w.clear();
    // Someone looks for an address, which lets go of the ones past their 30 days.
    w.registry.core.checkName('harbour', 'site-2');
    w.read.length = 0;
    await w.press('new-harbour');
    expect(w.read).toContain('img-hero');
    w.whole();
    const { buildId, state } = w.registry.core.site('site-1')!;
    expect(state).toBe('live');
    const home = new TextDecoder().decode(
      w.objects.get(`sites/site-1/${buildId}/index.html`)!.body,
    );
    expect(home).toContain('href="https://www.livesites.app/live/new-harbour/"');
    expect((await w.status()).history.map((b) => b.kept)).toEqual([true, false, false]);
  });

  it('is done once, and the same when asked twice', async () => {
    const w = await unpublished();
    expect(await w.clear()).toBe('cleared');
    expect(w.registry.core.filesDue(10)).toEqual([]);
    expect(await w.clear()).toBe('kept');
  });
});

describe('a site that is live, on hold or taken down', () => {
  it('keeps its files, however long ago it was unpublished', async () => {
    for (const action of ['hold', 'take-down'] as const) {
      const w = await unpublished(60);
      await w.registry.core.moderate('site-1', action, null, 'moderator');
      const before = w.mine();
      expect(w.registry.core.filesDue(10)).toEqual([]);
      expect(await w.clear()).toBe('kept');
      expect(w.mine()).toEqual(before);
      // Put back unpublished, it has 30 days again.
      await w.registry.core.moderate('site-1', 'restore', null, 'moderator');
      expect(await w.clear()).toBe('kept');
      w.go(30 * DAY);
      expect(await w.clear()).toBe('cleared');
    }
    const live = world();
    await live.publish('harbour');
    live.go(90 * DAY);
    expect(await live.clear()).toBe('kept');
    live.whole();
  });
});

describe('a publish on day 30', () => {
  it('keeps the address nobody has taken, with no name asked for', async () => {
    const w = await unpublished(31);
    await w.clear();
    await w.press();
    expect(w.registry.core.site('site-1')).toMatchObject({ state: 'live', name: 'harbour' });
    w.whole();
  });

  it('before the files are claimed keeps them, and the history with them', async () => {
    const w = await unpublished();
    expect(w.registry.core.filesDue(10)).toEqual(['site-1']);
    await w.press('harbour');
    expect(await w.clear()).toBe('kept');
    w.whole();
    expect((await w.status()).history.every((b) => b.kept)).toBe(true);
  });

  it('under way holds the deletion off', async () => {
    const w = await unpublished();
    const publishing = w.press('harbour');
    expect(await w.clear()).toBe('busy');
    await publishing;
    expect(await w.clear()).toBe('kept');
    w.whole();
  });

  it('begun while the files go waits, and ends with every file of the new version', async () => {
    const w = await unpublished();
    const slow = w.hold();
    const clearing = w.clear();
    await slow.begun;
    let done = false;
    const publishing = w.press('harbour').then((r) => ((done = true), r));
    await new Promise((r) => setTimeout(r, 20));
    expect(done).toBe(false);
    slow.open();
    expect(await clearing).toBe('cleared');
    await publishing;
    w.whole();
    expect(w.registry.core.filesDue(10)).toEqual([]);
  });

  it('two at once while the files go: one publishes, and the other hears so', async () => {
    const w = await unpublished();
    const slow = w.hold();
    const clearing = w.clear();
    await slow.begun;
    const both = Promise.allSettled([w.press('harbour'), w.press('harbour')]);
    slow.open();
    await clearing;
    expect((await both).map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    w.whole();
  });
});

describe('pictures copied outside a publish', () => {
  // A rule's checks, and a timed change's own pictures, copy pictures to the published side without publishing.
  it('while the files go wait, so the publish after has every picture', async () => {
    const w = await unpublished();
    const slow = w.hold();
    const clearing = w.clear();
    await slow.begun;
    const checking = siteProblems(w.pc);
    await new Promise((r) => setTimeout(r, 20));
    slow.open();
    expect(await clearing).toBe('cleared');
    await checking;
    await w.press('harbour');
    w.whole();
  });

  it('hold the deletion off while under way', async () => {
    const w = await unpublished();
    const checking = siteProblems(w.pc);
    expect(await w.clear()).toBe('busy');
    await checking;
    expect(await w.clear()).toBe('cleared');
  });
});

describe('Roll Back on day 30', () => {
  it('before the claim keeps every file', async () => {
    const w = await unpublished(29.9);
    await rollBack(w.pc, { ...WHO, buildId: w.first.buildId });
    w.go(DAY);
    expect(await w.clear()).toBe('kept');
    expect(w.registry.core.site('site-1')).toMatchObject({
      state: 'live',
      buildId: w.first.buildId,
    });
    w.whole();
  });

  it('while the files go waits, then says that version isn’t kept', async () => {
    const w = await unpublished();
    const slow = w.hold();
    const clearing = w.clear();
    await slow.begun;
    const back = inTurn('site-1', () => rollBack(w.pc, { ...WHO, buildId: w.first.buildId }));
    const said = expect(back).rejects.toMatchObject({ error: 'not_found' });
    slow.open();
    await clearing;
    await said;
    expect(w.registry.core.site('site-1')?.state).toBe('unpublished');
  });

  it('of a site whose address was released says to choose one', async () => {
    const w = await unpublished(31);
    w.registry.core.checkName('harbour', 'site-2');
    await expect(rollBack(w.pc, { ...WHO, buildId: w.first.buildId })).rejects.toMatchObject({
      error: 'name_invalid',
      message: 'Choose an address and publish instead.',
    });
  });
});

describe('a restore from the Trash', () => {
  const trashed = async (days: number) => {
    const w = world();
    await w.publish('harbour');
    await w.registry.core.trash('site-1');
    w.go(days * DAY);
    return w;
  };

  it('before the claim puts the site back whole', async () => {
    const w = await trashed(29.9);
    await w.registry.core.untrash('site-1');
    w.go(DAY);
    expect(await w.clear()).toBe('kept');
    expect(w.registry.core.site('site-1')?.state).toBe('live');
    w.whole();
  });

  it('during or after never points the site at a build that has gone', async () => {
    const w = await trashed(30);
    const slow = w.hold();
    const clearing = w.clear();
    await slow.begun;
    await w.registry.core.untrash('site-1');
    expect(w.registry.core.site('site-1')).toMatchObject({ state: 'unpublished', buildId: null });
    slow.open();
    expect(await clearing).toBe('cleared');
    await w.press('harbour');
    w.whole();
  });
});

describe('a deletion that stops part way', () => {
  const stopped = async () => {
    const w = await unpublished();
    const real = w.bucket.delete.bind(w.bucket);
    // Half the files go, then the bucket stops answering.
    w.bucket.delete = async (keys) => {
      await real((keys as string[]).slice(0, Math.ceil(keys.length / 2)));
      throw new Error('bucket down');
    };
    await expect(w.clear()).rejects.toThrow('bucket down');
    w.bucket.delete = real;
    return w;
  };

  it('is finished by the next daily run', async () => {
    const w = await stopped();
    expect(w.mine().length).toBeGreaterThan(0);
    expect((await w.status()).history.some((b) => b.kept)).toBe(false);
    expect(w.registry.core.filesDue(10)).toEqual(['site-1']);
    expect(await w.clear()).toBe('cleared');
    expect(w.mine()).toEqual([]);
  });

  it('leaves a publish after it whole, and clears the old builds with it', async () => {
    const w = await stopped();
    await w.press('harbour');
    w.whole();
    const { buildId } = w.registry.core.site('site-1')!;
    const builds = w.mine().filter((k) => !k.includes('/media/'));
    expect(builds.every((k) => k.startsWith(`sites/site-1/${buildId}/`))).toBe(true);
    expect(w.registry.core.filesDue(10)).toEqual([]);
  });
});

it('a site with nothing stored any more has only its files to go', async () => {
  const w = await unpublished();
  expect(
    await clearPublished('site-1', { registry: w.registry.api, bucket: w.bucket, db: null }),
  ).toBe('cleared');
  expect(w.mine()).toEqual([]);
});

describe('a publish that never goes live, after the files were deleted', () => {
  // Its uploads are under a site with no build: the next daily run must take them, with nothing to run after a crash.
  async function cleared() {
    const w = await unpublished();
    expect(await w.clear()).toBe('cleared');
    return w;
  }
  const due = (w: Awaited<ReturnType<typeof cleared>>) => w.registry.core.filesDue(10);
  const failingCheck = (w: Awaited<ReturnType<typeof cleared>>) => {
    const real = w.pc.pictures.media;
    // One picture can't be had, once the others have been copied.
    w.pc.pictures.media = async (id, from) => (id === 'img-hero' ? null : real(id, from));
    return () => (w.pc.pictures.media = real);
  };
  const failingUpload = (w: Awaited<ReturnType<typeof cleared>>) => {
    const real = w.bucket.put.bind(w.bucket);
    (w.bucket as { put: unknown }).put = async (...args: Parameters<typeof real>) => {
      if (String(args[0]).endsWith('menu/index.html')) throw new Error('storage');
      return real(...args);
    };
    return () => ((w.bucket as { put: unknown }).put = real);
  };

  it('leaves nothing for good when a check stops it', async () => {
    const w = await cleared();
    failingCheck(w);
    await expect(w.press('harbour')).rejects.toMatchObject({ error: 'checks_failed' });
    expect(w.mine()).not.toEqual([]);
    expect(due(w)).toEqual(['site-1']);
    expect(await w.clear()).toBe('cleared');
    expect(w.mine()).toEqual([]);
    expect(due(w)).toEqual([]);
  });

  it('is due again before its first file is written, so a Worker that dies leaves nothing either', async () => {
    const w = await cleared();
    const real = w.bucket.put.bind(w.bucket);
    const dueAtWrite: boolean[] = [];
    (w.bucket as { put: unknown }).put = async (...args: Parameters<typeof real>) => {
      if (String(args[0]).startsWith('sites/site-1/')) dueAtWrite.push(due(w).includes('site-1'));
      return real(...args);
    };
    failingUpload(w);
    await expect(w.press('harbour')).rejects.toThrow('storage');
    expect(dueAtWrite.length).toBeGreaterThan(0);
    expect(dueAtWrite).not.toContain(false);
    expect(w.mine()).not.toEqual([]);
    expect(await w.clear()).toBe('cleared');
    expect(w.mine()).toEqual([]);
  });

  it('keeps every file of a retry that goes live, which the daily run then leaves alone', async () => {
    const w = await cleared();
    const mend = failingCheck(w);
    await expect(w.press('harbour')).rejects.toThrow();
    mend();
    await w.press('harbour');
    expect(due(w)).toEqual([]);
    expect(await w.clear()).toBe('kept');
    w.whole();
  });

  it('is not swept while the retry is under way', async () => {
    const w = await cleared();
    const mend = failingCheck(w);
    await expect(w.press('harbour')).rejects.toThrow();
    mend();
    const retry = w.press('harbour');
    expect(await w.clear()).toBe('busy');
    await retry;
    expect(await w.clear()).toBe('kept');
    w.whole();
  });

  it('has a retry wait for the daily run taking what it left, and end whole', async () => {
    const w = await cleared();
    const mend = failingCheck(w);
    await expect(w.press('harbour')).rejects.toThrow();
    mend();
    const slow = w.hold();
    const sweeping = w.clear();
    await slow.begun;
    const retry = w.press('harbour');
    await new Promise((r) => setTimeout(r, 20));
    slow.open();
    expect(await sweeping).toBe('cleared');
    await retry;
    expect(due(w)).toEqual([]);
    w.whole();
  });

  it('is the same for a rule’s publish', async () => {
    const w = await cleared();
    failingUpload(w);
    await expect(
      runPublish(
        {} as SiteEnv,
        w.pc,
        { ...WHO, name: 'harbour', rule: { key: 'r1', name: 'Every Friday' } as PublishingRule },
        () => {},
      ),
    ).rejects.toThrow('storage');
    expect(w.mine()).not.toEqual([]);
    expect(await w.clear()).toBe('cleared');
    expect(w.mine()).toEqual([]);
  });
});
