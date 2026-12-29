import { describe, expect, it } from 'vitest';
import { testRegistry } from './testing';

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
      hsts: 'free',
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
    expect(kv.read('site:s1')).toMatchObject({ primary: 'north.livesites.app', hsts: 'free' });
    await core.updateDomain('s1', { state: 'live', detail: null, records: null });
    expect(kv.read('site:s1')).toMatchObject({ primary: 'www.north.com', hsts: 'custom' });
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
    expect(kv.read('site:s1')).toMatchObject({ primary: 'north.livesites.app', hsts: 'free' });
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
});
