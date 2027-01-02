// A takedown takes the site's custom domain with it (docs/specs/040-publishing/abuse.md "Takedown", custom-domains.md
// "Removing a domain"), whatever Cloudflare says.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { removeLeftHostnames } from './domain-sweep';
import { forgetPublishedSite } from './forget-site';
import { HOST, moderationWorld } from './moderation-world';
import { saasOf } from './publish-routes';

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a takedown', () => {
  it('removes the custom domain here and at Cloudflare', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    expect(w.kv.read(`host:${HOST}`)).toEqual({ siteId: 's1' });
    expect((await w.moderate({ action: 'take-down', reason: 'x' })).status).toBe(200);
    expect(w.core.site('s1')).toMatchObject({ state: 'taken-down', domain: null });
    expect(w.kv.read(`host:${HOST}`)).toBeNull();
    expect(w.kv.read('site:s1')).toMatchObject({
      state: 'taken-down',
      primary: 'harbour.livesites.app',
    });
    expect(w.deleted).toEqual(['cf1']);
    expect(w.core.leftHostnames(10)).toEqual([]);
  });

  it('is down before its hostname goes, in what the host reads', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    const order: string[] = [];
    const { put, delete: drop } = w.kv.kv;
    w.kv.kv.put = async (key, value) => {
      order.push(`put ${key}`);
      return put(key, value);
    };
    w.kv.kv.delete = async (key) => {
      order.push(`delete ${key}`);
      return drop(key);
    };
    await w.core.moderate('s1', 'take-down', null, 'moderator');
    expect(order[0]).toBe('put site:s1');
    expect(order.at(-1)).toBe(`delete host:${HOST}`);
  });

  it('stands when Cloudflare can’t be reached, and the daily run asks again until the hostname is gone', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    w.outside.cloudflare = 0;
    expect((await w.moderate({ action: 'take-down', reason: null })).status).toBe(200);
    expect(w.core.site('s1')).toMatchObject({ state: 'taken-down', domain: null });
    const saas = saasOf(w.env);
    expect(await removeLeftHostnames(w.api, saas)).toEqual({ removed: 0, kept: 1 });
    w.outside.cloudflare = 200;
    expect(await removeLeftHostnames(w.api, saas)).toEqual({ removed: 1, kept: 0 });
    expect(await removeLeftHostnames(w.api, saas)).toEqual({ removed: 0, kept: 0 });
    expect(w.deleted).toEqual(['cf1']);
  });

  it('waits with custom domains switched off, and never throws when the registry fails', async () => {
    const w = moderationWorld({ CUSTOM_DOMAINS: 'false' });
    await w.publish();
    await w.connect();
    await w.moderate({ action: 'take-down' });
    expect(w.core.leftHostnames(10)).toEqual([{ cfId: 'cf1', siteId: 's1' }]);
    const broken = { ...w.api, leftHostnames: () => Promise.reject(new Error('down')) };
    const saas = { zoneId: 'z', token: 't' };
    expect(await removeLeftHostnames(broken, saas)).toEqual({ removed: 0, kept: 0 });
  });

  it('undone, leaves the domain to be added again, by this site or another', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.publish('s2', 'other');
    await w.connect();
    await w.moderate({ action: 'take-down' });
    // Not while it is down.
    expect(await w.connect()).toEqual({ ok: false, reason: 'taken_down' });
    await w.moderate({ action: 'restore' });
    expect(w.core.site('s1')).toMatchObject({ state: 'live', domain: null });
    expect(await w.connect('s1', 'cf2')).toMatchObject({ ok: true });
    expect(w.core.site('s1')?.domain?.hostname).toBe(HOST);
    await w.moderate({ action: 'take-down' });
    expect(await w.connect('s2', 'cf3')).toMatchObject({ ok: true });
    expect(w.kv.read(`host:${HOST}`)).toEqual({ siteId: 's2' });
  });

  it('never deletes a hostname left behind that a site has adopted since', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.publish('s2', 'other');
    await w.connect();
    w.outside.cloudflare = 0;
    await w.moderate({ action: 'take-down' });
    w.outside.cloudflare = 200;
    // Listed, then adopted before its turn.
    const listed = w.core.leftHostnames(10);
    await w.connect('s2', 'cf1');
    const api = { ...w.api, leftHostnames: async () => listed };
    expect(await removeLeftHostnames(api, saasOf(w.env))).toEqual({ removed: 0, kept: 0 });
    expect(w.deleted).toEqual([]);
  });

  it('is not a hold: a site on hold keeps its domain', async () => {
    const w = moderationWorld();
    await w.publish();
    await w.connect();
    await w.moderate({ action: 'hold' });
    expect(w.core.site('s1')?.domain?.hostname).toBe(HOST);
    await w.moderate({ action: 'restore' });
    expect(w.kv.read('site:s1')).toMatchObject({ state: 'live', primary: HOST });
  });
});

it('a site deleted for good leaves its hostname to the daily run when Cloudflare is down', async () => {
  const w = moderationWorld();
  await w.publish();
  await w.connect();
  w.outside.cloudflare = 503;
  await forgetPublishedSite(w.env, 's1');
  expect(w.core.site('s1')).toMatchObject({ state: 'unpublished', domain: null, buildId: null });
  w.outside.cloudflare = 200;
  await removeLeftHostnames(w.api, saasOf(w.env));
  expect(w.deleted).toEqual(['cf1']);
});
