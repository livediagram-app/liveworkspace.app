// Wrong share codes over HTTP (one-explorer-contracts.md "Sharing and access"): 10 a minute from one visitor's network,
// on every door that takes a code, whoever asks for them; a code that opens never counts.
import type { ShareLink } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness();

const NETWORK = '203.0.113.7';

// Cloudflare's limiter as it counts: 10 calls a key, then refusals.
function limiter() {
  const counts = new Map<string, number>();
  return {
    counts,
    limit: async ({ key }: { key: string }) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return { success: n <= 10 };
    },
  };
}

async function setup(over: Partial<Env> = {}) {
  const ada = await person('user_a');
  const item = await makeItem(ada.auth);
  const made = await call(`/items/${item.id}/share`, {
    method: 'POST',
    auth: ada.auth,
    body: { level: 'view' },
  });
  const { link } = await body<{ link: ShareLink }>(made);
  await settle();
  const codes = limiter();
  const env = { ...h.db.env, ...over, SHARE_CODE_LIMITER: codes } as Env;
  const from = (headers: Record<string, string>) => ({ env, headers });
  const open = (code: string, headers: Record<string, string> = { 'CF-Connecting-IP': NETWORK }) =>
    call(`/share/${code}`, from(headers));
  const grant = (code: string, headers: Record<string, string>, auth?: string) =>
    call(`/items/${item.id}/grant`, {
      method: 'POST',
      env,
      auth,
      headers: { 'X-Share-Code': code, ...headers },
    });
  return { ada, item, link, codes, env, open, grant };
}

// Made-up codes of the right shape, none of them a link's.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUV';
const wrong = (n: number) => `WRNG${LETTERS[n]!.repeat(10)}`;

async function spend(open: (code: string) => Promise<Response>) {
  for (let i = 0; i < 10; i++) expect((await open(wrong(i))).status).toBe(404);
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(429);
  expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0);
  expect(await body(res)).toEqual({ error: 'rate_limited' });
}

describe('wrong share codes', () => {
  it('answers the 10th 404 and the 11th 429, then real and unknown codes the same', async () => {
    const { open, link } = await setup();
    await spend(open);
    await expectRefused(await open(wrong(10)));
    await expectRefused(await open(link.code));
    await expectRefused(await open(wrong(11)));
    // Another network still opens it.
    expect((await open(link.code, { 'CF-Connecting-IP': '198.51.100.1' })).status).toBe(200);
  });

  it('never counts a code that opens: twenty people on one network open the same link', async () => {
    const { open, link, codes } = await setup();
    for (let i = 0; i < 20; i++) expect((await open(link.code)).status).toBe(200);
    // Nor a protected link's prompt: that code is a real one, and its passwords have their own limit.
    expect(codes.counts.size).toBe(0);
  });

  it('counts a dead link once a minute, however many people click it', async () => {
    const { open, codes } = await setup();
    for (let i = 0; i < 20; i++) expect((await open(wrong(0))).status).toBe(404);
    expect(codes.counts.get(NETWORK)).toBe(1);
  });

  it('counts IPv6 by its /64', async () => {
    const { open, codes } = await setup();
    await open(wrong(0), { 'CF-Connecting-IP': '2001:db8:1:2::1' });
    await open(wrong(1), { 'CF-Connecting-IP': '2001:db8:1:2:aaaa::9' });
    expect([...codes.counts.values()]).toEqual([2]);
  });

  it('is off without its binding', async () => {
    const { open, env } = await setup();
    delete env.SHARE_CODE_LIMITER;
    for (let i = 0; i < 15; i++) expect((await open(wrong(i))).status).toBe(404);
  });
});

describe('whose network a wrong code counts against', () => {
  it("is the visitor's an app's server names beside its key, never the app's", async () => {
    const { open, link, codes } = await setup({ INDEX_KEY_LIVEPLANNER: 'lp-key' });
    const via = (ip: string) => ({
      'X-Liveworkspace-Client-IP': ip,
      'X-Liveworkspace-Proxy-Secret': 'lp-key',
    });
    await spend((code) => open(code, via(NETWORK)));
    await expectRefused(await open(wrong(10), via(NETWORK)));
    await expectRefused(await open(link.code, via(NETWORK)));
    // The same app asking for someone else is not refused.
    expect((await open(link.code, via('198.51.100.1'))).status).toBe(200);
    expect([...codes.counts.keys()]).toEqual([NETWORK]);
    // One allowance for the network, whichever way it asks.
    await expectRefused(await open(link.code));
  });

  it("is the visitor's the media service or a router names", async () => {
    const { open, codes } = await setup({
      INDEX_KEY_MEDIA: 'media-key',
      WORKSPACE_PROXY_SECRET: 'router-secret',
    });
    for (const [i, secret] of ['media-key', 'router-secret'].entries()) {
      await open(wrong(i), {
        'CF-Connecting-IP': '2a06:98c0::1',
        'CF-Worker': 'livediagram.app',
        'X-Liveworkspace-Client-IP': NETWORK,
        'X-Liveworkspace-Proxy-Secret': secret,
      });
    }
    expect(Object.fromEntries(codes.counts)).toEqual({ [NETWORK]: 2 });
  });

  it('is kept apart when named with no secret to prove it, so it spends no one else’s tries', async () => {
    const { open, codes } = await setup();
    await open(wrong(0), {
      'CF-Connecting-IP': '198.51.100.1',
      'X-Liveworkspace-Client-IP': NETWORK,
    });
    expect([...codes.counts.keys()]).toEqual([`via:${NETWORK}`]);
  });

  it("is a direct caller's own connection, whatever address it makes up", async () => {
    const { open, link } = await setup({ WORKSPACE_PROXY_SECRET: 'router-secret' });
    let n = 0;
    const spoofed = (code: string) =>
      open(code, {
        'CF-Connecting-IP': NETWORK,
        'X-Liveworkspace-Client-IP': `198.51.100.${++n}`,
        'X-Liveworkspace-Proxy-Secret': 'guess',
      });
    await spend(spoofed);
    await expectRefused(await spoofed(wrong(10)));
    await expectRefused(await spoofed(link.code));
  });

  it("is the address every stranger's Worker shares, for one naming no one", async () => {
    const { open, link } = await setup();
    const worker = { 'CF-Connecting-IP': '2a06:98c0::1', 'CF-Worker': 'elsewhere.example' };
    await spend((code) => open(code, worker));
    await expectRefused(await open(wrong(10), worker));
    await expectRefused(await open(link.code, worker));
  });

  it('is no one for a call of ours that names no visitor, so it blocks no one', async () => {
    const { open, link, codes } = await setup();
    for (let i = 0; i < 15; i++) expect((await open(wrong(i), {})).status).toBe(404);
    expect((await open(link.code, {})).status).toBe(200);
    expect(codes.counts.size).toBe(0);
  });

  it('is the account an app acts for, when an AI tool’s call names no address', async () => {
    const { open, codes } = await setup({ INDEX_KEY_LIVEPLANNER: 'lp-key' });
    await open(wrong(0), {
      Authorization: 'Bearer lp-key',
      'X-Index-App': 'liveplanner',
      'X-Index-Person': 'user_b',
    });
    expect([...codes.counts.keys()]).toEqual(['p:user_b']);
  });
});

describe('the other doors that take a code', () => {
  const here = { 'CF-Connecting-IP': NETWORK };

  it("counts a wrong code at an item's grant with the lookup's, and refuses a real one there too", async () => {
    const { open, grant, link } = await setup();
    for (let i = 0; i < 5; i++) expect((await grant(wrong(i), here)).status).toBe(404);
    for (let i = 5; i < 10; i++) expect((await open(wrong(i))).status).toBe(404);
    await expectRefused(await grant(wrong(10), here));
    await expectRefused(await grant(link.code, here));
    await expectRefused(await open(link.code));
  });

  it('never refuses someone with access of their own, whatever code they carry', async () => {
    const { open, grant, ada } = await setup();
    await spend(open);
    await expectRefused(await open(wrong(10)));
    expect((await grant(wrong(11), here, ada.auth)).status).toBe(200);
  });

  it('says nothing about a code to someone not signed in who tries to change the link', async () => {
    const { env, link } = await setup();
    for (const code of [link.code, wrong(0)]) {
      for (const method of ['PATCH', 'DELETE']) {
        const res = await call(`/share/${code}`, { method, env, headers: here, body: {} });
        expect(res.status).toBe(401);
      }
      expect(
        (await call(`/share/${code}/extend`, { method: 'POST', env, headers: here })).status,
      ).toBe(401);
    }
  });
});
