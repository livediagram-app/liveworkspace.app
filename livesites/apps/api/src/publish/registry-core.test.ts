import { describe, expect, it } from 'vitest';
import { RegistryCore } from './registry-core';
import { SiteRegistry } from './site-registry';
import { nodeRegistrySql, testRegistry } from './testing';

const DAY = 24 * 60 * 60 * 1000;

function clock(start = 1_800_000_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('the site registry', () => {
  it('claims a free name on a first publish and writes what the host reads', async () => {
    const { core, kv } = testRegistry();
    const res = await core.goLive({
      siteId: 's1',
      owner: 'user_a',
      buildId: 'b1',
      name: 'harbour-and-hearth',
    });
    expect(res.ok).toBe(true);
    expect(kv.read('host:harbour-and-hearth.livesites.app')).toEqual({ siteId: 's1' });
    expect(kv.read('site:s1')).toEqual({
      state: 'live',
      buildId: 'b1',
      primary: 'harbour-and-hearth.livesites.app',
    });
    // A later publish needs no name and keeps the one it has.
    await core.goLive({ siteId: 's1', owner: 'user_a', buildId: 'b2' });
    expect(kv.read('site:s1')).toMatchObject({ buildId: 'b2', state: 'live' });
  });

  it('keeps a name unique, refusing the rules and lookalikes', async () => {
    const { core } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'bakery' });
    expect(await core.goLive({ siteId: 's2', owner: 'b', buildId: 'b1', name: 'bakery' })).toEqual({
      ok: false,
      error: 'name_taken',
    });
    expect(core.checkName('bakery', 's1')).toEqual({ ok: true });
    expect(core.checkName('www', 's2')).toEqual({ ok: false, reason: 'reserved' });
    expect(core.checkName('paypa1-login', 's2')).toEqual({ ok: false, reason: 'brand' });
    expect(await core.goLive({ siteId: 's3', owner: 'c', buildId: 'b1' })).toEqual({
      ok: false,
      error: 'name_needed',
    });
  });

  it('moves to a new name, the old one redirecting for 30 days and then free', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'old-name' });
    const moved = await core.changeName('s1', 'new-name');
    expect(moved.ok).toBe(true);
    expect(kv.read('host:old-name.livesites.app')).toEqual({ redirect: 'new-name.livesites.app' });
    expect(kv.read('host:new-name.livesites.app')).toEqual({ siteId: 's1' });
    expect(kv.read('site:s1')).toMatchObject({ primary: 'new-name.livesites.app' });
    // Held: nobody else may take it yet.
    expect(core.checkName('old-name', 's2')).toEqual({ ok: false, reason: 'taken' });
    c.advance(31 * DAY);
    const claimed = await core.goLive({ siteId: 's2', owner: 'b', buildId: 'x', name: 'old-name' });
    expect(claimed.ok).toBe(true);
    expect(kv.read('host:old-name.livesites.app')).toEqual({ siteId: 's2' });
  });

  it('unpublishes to 410, keeping the name for 30 days', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'quiet' });
    await core.unpublish('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished', buildId: 'b1' });
    expect(core.checkName('quiet', 's2')).toEqual({ ok: false, reason: 'taken' });
    // Publishing again within the 30 days keeps it.
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b2' });
    expect(kv.read('site:s1')).toMatchObject({ state: 'live', buildId: 'b2' });
    await core.unpublish('s1');
    c.advance(31 * DAY);
    expect(core.checkName('quiet', 's2')).toEqual({ ok: true });
    expect(core.site('s1')?.name).toBeNull();
    // Coming back after that needs a name again.
    expect(await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b3' })).toEqual({
      ok: false,
      error: 'name_needed',
    });
  });

  it('never lets a publish undo a takedown', async () => {
    const { core, kv } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'shady' });
    await core.moderate('s1', 'take-down', 'phishing', 'moderator');
    expect(kv.read('site:s1')).toMatchObject({ state: 'taken-down' });
    expect(await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b2' })).toEqual({
      ok: false,
      error: 'taken_down',
    });
    expect(kv.read('site:s1')).toMatchObject({ state: 'taken-down', buildId: 'b1' });
    await core.moderate('s1', 'restore', null, 'moderator');
    expect(kv.read('site:s1')).toMatchObject({ state: 'live' });
    expect(core.moderationOf('s1').map((m) => m.action)).toEqual(['restore', 'take-down']);
  });

  it('makes a Live custom domain primary, and the free address primary again when it goes', async () => {
    const { core, kv } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'north' });
    await core.setDomain('s1', {
      hostname: 'www.north.com',
      cfId: 'cf1',
      state: 'waiting_dns',
      detail: null,
      records: '[]',
    });
    expect(kv.read('host:www.north.com')).toEqual({ siteId: 's1' });
    expect(kv.read('site:s1')).toMatchObject({ primary: 'north.livesites.app' });
    await core.updateDomain('s1', { state: 'live', detail: null, records: null });
    expect(kv.read('site:s1')).toMatchObject({ primary: 'www.north.com' });
    expect(core.siteOfHost('www.north.com')).toBe('s1');
    // Another site can't take it.
    await core.goLive({ siteId: 's2', owner: 'b', buildId: 'b1', name: 'south' });
    expect(
      await core.setDomain('s2', {
        hostname: 'www.north.com',
        cfId: 'cf2',
        state: 'waiting_dns',
        detail: null,
        records: '[]',
      }),
    ).toEqual({ ok: false, reason: 'taken' });
    await core.removeDomain('s1');
    expect(kv.read('host:www.north.com')).toBeNull();
    expect(kv.read('site:s1')).toMatchObject({ primary: 'north.livesites.app' });
  });

  it('keeps one report per network, five an hour, and holds a free site three networks report seriously', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'fake-bank-help' });
    const report = (network: string, reason: 'phishing' | 'spam' = 'spam') =>
      core.report({
        host: 'fake-bank-help.livesites.app',
        reason,
        note: null,
        email: null,
        network,
      });
    expect(await report('n1', 'phishing')).toEqual({ siteId: 's1', kept: true, held: false });
    expect(await report('n1', 'phishing')).toMatchObject({ kept: true, held: false });
    expect(await report('n2')).toMatchObject({ held: false });
    expect(await report('n3')).toEqual({ siteId: 's1', kept: true, held: true });
    expect(kv.read('site:s1')).toMatchObject({ state: 'suspended' });
    expect(core.reportsSince(0)).toHaveLength(3);
    // An unknown host is answered as if kept, and nothing is.
    expect(
      await core.report({
        host: 'nobody.livesites.app',
        reason: 'spam',
        note: null,
        email: null,
        network: 'n9',
      }),
    ).toEqual({
      siteId: null,
      kept: false,
      held: false,
    });
  });

  it('limits one network to five reports an hour', async () => {
    const { core } = testRegistry();
    for (let i = 0; i < 6; i++)
      await core.goLive({ siteId: `s${i}`, owner: 'a', buildId: 'b', name: `site-${i}x` });
    const outcomes = [];
    for (let i = 0; i < 6; i++)
      outcomes.push(
        await core.report({
          host: `site-${i}x.livesites.app`,
          reason: 'spam',
          note: null,
          email: null,
          network: 'n',
        }),
      );
    expect(outcomes.map((o) => o.kept)).toEqual([true, true, true, true, true, false]);
  });

  it('never holds a site with a custom domain automatically', async () => {
    const { core } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'shop-x' });
    await core.setDomain('s1', {
      hostname: 'shop.example.com',
      cfId: 'c',
      state: 'live',
      detail: null,
      records: '[]',
    });
    for (const n of ['a', 'b', 'c'])
      await core.report({
        host: 'shop.example.com',
        reason: 'phishing',
        note: null,
        email: null,
        network: n,
      });
    expect(core.site('s1')?.state).toBe('live');
  });

  it('takes a live site offline in the Trash and puts it back on restore, its domain kept', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'binned' });
    await core.setDomain('s1', {
      hostname: 'www.binned.com',
      cfId: 'cf1',
      state: 'live',
      detail: null,
      records: '[]',
    });
    await core.trash('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished', buildId: 'b1' });
    // The domain stays attached (serving the not-published page) and the name stays the site's.
    expect(kv.read('host:www.binned.com')).toEqual({ siteId: 's1' });
    expect(core.checkName('binned', 's2')).toEqual({ ok: false, reason: 'taken' });
    // A repeated standing changes nothing.
    await core.trash('s1');
    c.advance(3 * DAY);
    await core.untrash('s1');
    expect(kv.read('site:s1')).toMatchObject({
      state: 'live',
      buildId: 'b1',
      primary: 'www.binned.com',
    });
    expect(core.site('s1')?.unpublishedAt).toBeNull();
    // A restore with nothing remembered (a move, or a second restore) changes nothing.
    await core.unpublish('s1');
    await core.untrash('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished' });
  });

  it('leaves a site not live when trashed as it was on restore', async () => {
    const { core, kv } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'off' });
    await core.unpublish('s1');
    await core.trash('s1');
    await core.untrash('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished' });
    await core.goLive({ siteId: 's2', owner: 'a', buildId: 'b1', name: 'held' });
    await core.moderate('s2', 'hold', null, 'moderator');
    await core.trash('s2');
    await core.untrash('s2');
    expect(kv.read('site:s2')).toMatchObject({ state: 'suspended' });
    expect(await core.trash('nope')).toBeNull();
    expect(await core.untrash('nope')).toBeNull();
  });

  it('keeps a site trashed past its name unpublished on restore', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'late' });
    await core.trash('s1');
    c.advance(31 * DAY);
    await core.untrash('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished' });
    expect(core.site('s1')?.name).toBeNull();
    // Its next publish is a fresh one, needing a name, and clears what the Trash remembered.
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b2', name: 'later' });
    await core.unpublish('s1');
    await core.untrash('s1');
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished' });
  });

  it('lists domains never Live past their cut-off and frees one only while it still is', async () => {
    const c = clock();
    const { core, kv } = testRegistry(c.now);
    const added = c.now();
    for (const [id, host] of [
      ['s1', 'www.one.com'],
      ['s2', 'www.two.com'],
    ] as const) {
      await core.goLive({ siteId: id, owner: 'a', buildId: 'b1', name: `site-${id}` });
      await core.setDomain(id, {
        hostname: host,
        cfId: `cf-${id}`,
        state: 'waiting_dns',
        detail: null,
        records: '[]',
      });
    }
    expect(core.site('s1')?.domain).toMatchObject({ addedAt: added, verifiedAt: null });
    // s2 goes Live once, then breaks: it is never released by the sweep.
    await core.updateDomain('s2', { state: 'live', detail: null, records: null });
    await core.updateDomain('s2', { state: 'dns_error', detail: 'x', records: null });
    expect(core.site('s2')?.domain?.verifiedAt).toBe(added);
    expect(core.unverifiedDomains(added - 1)).toEqual([]);
    c.advance(8 * DAY);
    expect(core.unverifiedDomains(c.now() - 7 * DAY)).toEqual([
      { siteId: 's1', hostname: 'www.one.com', cfId: 'cf-s1' },
    ]);
    // A hostname the site no longer holds, or one that went Live, stays.
    expect(await core.releaseDomain('s1', 'www.other.com')).toBe(false);
    expect(await core.releaseDomain('s2', 'www.two.com')).toBe(false);
    expect(await core.releaseDomain('s1', 'www.one.com')).toBe(true);
    expect(kv.read('host:www.one.com')).toBeNull();
    expect(core.site('s1')?.domain).toBeNull();
    expect(core.siteOfHost('www.one.com')).toBeNull();
  });

  it('adds the newer columns to a registry made before them', async () => {
    const sql = nodeRegistrySql();
    sql.script(`CREATE TABLE domains (hostname TEXT PRIMARY KEY, site_id TEXT NOT NULL UNIQUE, cf_id TEXT,
      status TEXT NOT NULL, detail TEXT, records TEXT, checked_at INTEGER);
      CREATE TABLE sites (site_id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL, build_id TEXT, name TEXT,
      primary_host TEXT, free INTEGER NOT NULL DEFAULT 1, show_badge INTEGER NOT NULL DEFAULT 1, frame_origins TEXT,
      version INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, unpublished_at INTEGER);
      INSERT INTO sites (site_id, owner, state, build_id, name, primary_host, updated_at)
        VALUES ('s1', 'a', 'live', 'b1', 'old', 'www.old.com', 1), ('s2', 'a', 'live', 'b1', 'new', 'new.livesites.app', 1);
      INSERT INTO domains (hostname, site_id, cf_id, status) VALUES ('www.old.com', 's1', 'cf1', 'live'),
        ('www.new.com', 's2', 'cf2', 'waiting_dns');`);
    const core = new RegistryCore(sql, null, 'livesites.app', () => 5_000);
    expect(core.site('s1')?.domain).toMatchObject({ addedAt: 5_000, verifiedAt: 5_000 });
    expect(core.site('s2')?.domain).toMatchObject({ addedAt: 5_000, verifiedAt: null });
    await core.trash('s2');
    expect(core.site('s2')?.state).toBe('unpublished');
  });
});

it('the Durable Object answers every method the api calls on it', () => {
  const { api } = testRegistry();
  const missing = Object.keys(api).filter((m) => !(m in SiteRegistry.prototype));
  expect(missing).toEqual([]);
});
