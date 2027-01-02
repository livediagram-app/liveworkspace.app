// A published site, its moderators' door and everyone it reaches (accounts, the mail, Cloudflare) answered in memory, for
// the tests of holds, takedowns and the daily run. Not a `.test.ts` file, so vitest doesn't collect it as a suite.

import { vi } from 'vitest';
import type { Env } from '../types';
import { handleModeration } from './moderation';
import { handleSiteReports } from './site-reports';
import { memoryBucket, testRegistry } from './testing';
import type { RegistryCore } from './registry-core';

export const DAY = 24 * 60 * 60 * 1000;
export const HOST = 'www.harbour.example';

export type Mail = { to: string; subject: string; html: string; replyTo?: string };

export function moderationWorld(extra: Partial<Env> = {}) {
  let t = 1_800_000_000_000;
  const now = () => t;
  const registry = testRegistry(now);
  const { core } = registry;
  const outside = {
    /** Each account's verified address; accounts answers `accounts` as its status. */
    addresses: { user_o: 'owner@example.com' } as Record<string, string>,
    accounts: 200,
    /** What Cloudflare answers a delete with; 0 is unreachable. */
    cloudflare: 200,
    mailFails: false,
    owner: 'user_o',
    name: 'Harbour & Hearth',
  };
  const mail: Mail[] = [];
  const asked: string[] = [];
  const deleted: string[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://api.cloudflare.com/')) {
      if (outside.cloudflare === 0) throw new Error('unreachable');
      const ok = outside.cloudflare < 400;
      if (ok && init.method === 'DELETE') deleted.push(url.split('/').at(-1)!);
      return Response.json({ success: ok, result: {} }, { status: outside.cloudflare });
    }
    asked.push(new URL(url).pathname);
    if (outside.accounts !== 200) return Response.json({}, { status: outside.accounts });
    return Response.json({ emails: outside.addresses });
  });
  const { bucket, objects } = memoryBucket();
  const stub = {
    ...registry.api,
    report: async (i: Parameters<RegistryCore['report']>[0]) => core.report(i),
    moderate: async (...a: Parameters<RegistryCore['moderate']>) => core.moderate(...a),
    moderationOf: async (id: string) => core.moderationOf(id),
    reportsSince: async (since: number) => core.reportsSince(since),
  };
  const env = {
    SITES_BUCKET: bucket,
    SITES_KV: registry.kv.kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => stub },
    SITE_ROOM: {
      idFromName: (id: string) => id,
      get: () => ({
        outline: async () => ({
          tabs: [],
          savedAt: 1,
          meta: outside.owner ? { ownerId: outside.owner, name: outside.name } : null,
        }),
        clearPublished: async () => 'kept',
      }),
    },
    MODERATION_TOKEN: 'secret',
    ACCOUNTS_URL: 'https://accounts.test',
    ACCOUNTS_CLIENT_ID: 'id',
    ACCOUNTS_CLIENT_SECRET: 'key',
    CUSTOM_DOMAINS: 'true',
    SAAS_ZONE_ID: 'zone',
    CLOUDFLARE_SAAS_TOKEN: 'token',
    EMAIL: {
      send: async (m: Mail) => {
        if (outside.mailFails) throw Object.assign(new Error('refused'), { code: 'E_DOWN' });
        mail.push(m);
        return { messageId: 'm' };
      },
    },
    ...extra,
  } as unknown as Env;

  // What a door leaves running after it has answered.
  const settled = async (run: (waitUntil: (p: Promise<unknown>) => void) => Promise<Response>) => {
    const after: Promise<unknown>[] = [];
    const res = await run((p) => void after.push(p));
    await Promise.all(after);
    return res;
  };
  const moderate = (body: object, siteId = 's1') =>
    settled((waitUntil) =>
      handleModeration(
        new Request(`https://api.test/api/moderation/sites/${siteId}`, {
          method: 'POST',
          headers: { Authorization: 'Bearer secret' },
          body: JSON.stringify(body),
        }),
        env,
        waitUntil,
      ),
    );
  let reporters = 0;
  const report = (reason: string, over: object = {}) =>
    settled((waitUntil) =>
      handleSiteReports(
        new Request('https://api.test/api/site-reports', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': `203.0.${(reporters += 1)}.9`,
          },
          body: JSON.stringify({ host: 'harbour.livesites.app', reason, ...over }),
        }),
        env,
        waitUntil,
      ),
    );
  return {
    ...registry,
    env,
    outside,
    mail,
    asked,
    deleted,
    objects,
    now,
    moderate,
    report,
    go: (ms: number) => void (t += ms),
    publish: (siteId = 's1', name = 'harbour', buildId = 'b1') =>
      core.goLive({ siteId, owner: 'user_old', buildId, name }),
    connect: (siteId = 's1', cfId = 'cf1') =>
      core.setDomain(siteId, { hostname: HOST, cfId, state: 'live', detail: null, records: '[]' }),
  };
}
