import { describe, expect, it, vi } from 'vitest';
import { sweepUnverifiedDomains } from './domain-sweep';
import { testRegistry } from './testing';

const DAY = 24 * 60 * 60 * 1000;

async function claimed(now: () => number) {
  const reg = testRegistry(now);
  await reg.core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'one' });
  await reg.core.setDomain('s1', {
    hostname: 'www.one.com',
    cfId: 'cf1',
    state: 'waiting_dns',
    detail: null,
    records: '[]',
  });
  return reg;
}

const cloudflare = (status: number) =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ success: status < 400, result: {}, errors: [] }), { status }),
  );

describe('the release of domains that never connect', () => {
  it('keeps a claim inside its 7 days, then deletes it at Cloudflare and frees it', async () => {
    let t = 1_800_000_000_000;
    const { api, kv } = await claimed(() => t);
    const fetch = cloudflare(200);
    const saas = { zoneId: 'z', token: 'k', fetch: fetch as unknown as typeof globalThis.fetch };
    t += 6 * DAY;
    expect(await sweepUnverifiedDomains(api, saas, t)).toEqual({ released: 0, kept: 0 });
    expect(fetch).not.toHaveBeenCalled();
    t += 2 * DAY;
    expect(await sweepUnverifiedDomains(api, saas, t)).toEqual({ released: 1, kept: 0 });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.cloudflare.com/client/v4/zones/z/custom_hostnames/cf1',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(kv.read('host:www.one.com')).toBeNull();
    expect((await api.site('s1'))?.domain).toBeNull();
  });

  it('frees a claim Cloudflare no longer has', async () => {
    let t = 1_800_000_000_000;
    const { api } = await claimed(() => t);
    t += 8 * DAY;
    const saas = { zoneId: 'z', token: 'k', fetch: cloudflare(404) as unknown as typeof fetch };
    expect(await sweepUnverifiedDomains(api, saas, t)).toEqual({ released: 1, kept: 0 });
  });

  it('keeps the claim for the next run when Cloudflare fails or is switched off', async () => {
    let t = 1_800_000_000_000;
    const { api } = await claimed(() => t);
    t += 8 * DAY;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const saas = { zoneId: 'z', token: 'k', fetch: cloudflare(500) as unknown as typeof fetch };
    expect(await sweepUnverifiedDomains(api, saas, t)).toEqual({ released: 0, kept: 1 });
    expect(await sweepUnverifiedDomains(api, null, t)).toEqual({ released: 0, kept: 1 });
    expect((await api.site('s1'))?.domain?.hostname).toBe('www.one.com');
    warn.mockRestore();
  });

  it('never releases a domain that went Live', async () => {
    let t = 1_800_000_000_000;
    const { api, core } = await claimed(() => t);
    await core.updateDomain('s1', { state: 'live', detail: null, records: null });
    t += 30 * DAY;
    const fetch = cloudflare(200);
    const saas = { zoneId: 'z', token: 'k', fetch: fetch as unknown as typeof globalThis.fetch };
    expect(await sweepUnverifiedDomains(api, saas, t)).toEqual({ released: 0, kept: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
