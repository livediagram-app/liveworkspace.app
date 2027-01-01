import { afterEach, describe, expect, it, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import { buildSection } from '@livesites/templates/site';
import type { Site, SiteNode } from '@livesites/design/site';
import type { PublishEvent, PublishStatus } from '@livesites/api-schema/publish';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleSites } from '../routes/sites';
import { sqliteD1 } from '../test-sqlite-d1';
import type { SiteGrant } from '../index-service';
import type { Env, SiteEnv } from '../types';
import { testVisits } from '../visits/testing';
import { forgetPublishedSite } from './forget-site';
import { handleModeration } from './moderation';
import { handleSiteReports } from './site-reports';
import { fontsFetch, memoryBucket, memoryKv, testRegistry } from './testing';

/** The bakery without pictures: the media service isn't in these tests. */
function plainSite(): Site {
  const site = bakerySite();
  const strip = (n: SiteNode): SiteNode => ({
    ...n,
    children: n.children?.filter((c) => c.type !== 'image').map(strip),
  });
  site.sections = site.sections.map((s) => ({ ...s, root: strip(s.root) }));
  delete site.settings.socialImage;
  return site;
}

type Who =
  | 'owner'
  | 'editor-link'
  | 'participant'
  | 'viewer'
  | 'guest-editor'
  | 'guest-participant'
  | 'one-tab-participant';

function grantFor(who: Who): SiteGrant {
  const base = { item: 'D', tab: null, team: null, exp: 9e9, token: 't' };
  switch (who) {
    case 'owner':
      return { ...base, level: 'edit', sub: 'user_o', shareCode: null };
    case 'editor-link':
      return { ...base, level: 'edit', sub: 'user_e', shareCode: 'code-e' };
    case 'participant':
      return { ...base, level: 'participate', sub: 'user_p', shareCode: 'code-p' };
    case 'viewer':
      return { ...base, level: 'view', sub: 'user_v', shareCode: 'code-v' };
    case 'guest-editor':
      return { ...base, level: 'edit', sub: 'guest_g', shareCode: 'code-e' };
    case 'guest-participant':
      return { ...base, level: 'participate', sub: 'guest_g', shareCode: 'code-p' };
    case 'one-tab-participant':
      return { ...base, level: 'participate', sub: 'user_p', shareCode: 'code-t', tab: 't1' };
  }
}

const ids: Record<Who, string | null> = {
  owner: 'user_o',
  'editor-link': 'user_e',
  participant: 'user_p',
  viewer: 'user_v',
  'guest-editor': null,
  'guest-participant': null,
  'one-tab-participant': 'user_p',
};

async function setUp(extra: Partial<Env> = {}) {
  const registry = testRegistry();
  const { bucket, objects } = memoryBucket();
  const kv = memoryKv();
  const stub = {
    ...registry.api,
    report: (i: Parameters<typeof registry.core.report>[0]) => registry.core.report(i),
    moderate: (...a: Parameters<typeof registry.core.moderate>) => registry.core.moderate(...a),
    reportsSince: async (s: number) => registry.core.reportsSince(s),
    moderationOf: async (s: string) => registry.core.moderationOf(s),
  };
  const env = {
    SITES_BUCKET: bucket,
    SITES_KV: kv.kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => stub },
    ...extra,
  } as unknown as Partial<Env>;
  const db = sqliteD1(env);
  await handleSites(
    makeTestRouteContext('POST', '/api/sites', {
      env: db.env,
      owner: 'user_o',
      accountUserId: 'user_o',
      body: { id: 'D', name: 'Bakery', tabs: [{ id: 't1', name: 'Site', elements: [] }] },
    }),
  );
  db.sql
    .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
    .run(JSON.stringify({ id: 't1', name: 'Site', elements: [], site: plainSite() }));
  const call = (
    who: Who,
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ) =>
    handleSites(
      makeTestRouteContext(method, `/api/sites/D/publish${path}`, {
        env: db.env,
        owner: ids[who] ?? 'guest_g',
        accountUserId: ids[who],
        verifiedUserId: ids[who],
        grant: grantFor(who),
        body,
        ...(headers ? { headers } : {}),
      }),
    );
  const visits = testVisits(() => Date.UTC(2026, 11, 31, 12));
  (db.env as Partial<SiteEnv>).VISITS = visits.store;
  return { db, registry, call, objects, visits };
}

const fonts = fontsFetch();

afterEach(() => vi.unstubAllGlobals());

// docs/specs/040-publishing/site-dashboard.md "Who sees it": who may publish may see the numbers, decided on the server.
describe("the dashboard's doors", () => {
  const DOORS = [
    ['GET', '/visits'],
    ['GET', '/answers'],
    ['GET', '/dead-links'],
    ['POST', '/answers/seen'],
  ] as const;

  it('answer the owner and a signed-in Editor', async () => {
    const { call, visits } = await setUp();
    visits.store.record([{ day: '2026-12-31', page: '/', views: 4, visits: 2, from: {} }]);
    visits.store.noteAnswer('contact1');
    for (const who of ['owner', 'editor-link'] as const) {
      const res = await call(who, 'GET', '/visits');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toMatchObject({ pages: [{ page: '/', views30: 4, visits30: 2 }] });
      expect((await call(who, 'GET', '/answers')).status).toBe(200);
      expect(await (await call(who, 'GET', '/dead-links')).json()).toEqual({
        links: [],
        checkedAt: null,
      });
    }
    expect((await call('owner', 'POST', '/answers/seen', { sectionId: 'contact1' })).status).toBe(
      204,
    );
    expect(visits.store.answers('user_o').get('contact1')).toEqual({ total: 1, seen: 1 });
    expect(visits.store.answers('user_e').get('contact1')).toEqual({ total: 1, seen: 0 });
  });

  it.each([
    ['participant', 403, 'forbidden'],
    ['guest-participant', 403, 'forbidden'],
    ['guest-editor', 403, 'sign_in_required'],
    ['viewer', 404, 'not_found'],
    ['one-tab-participant', 404, 'not_found'],
  ] as const)('refuse a %s', async (who, status, error) => {
    const { call, visits } = await setUp();
    visits.store.noteAnswer('contact1');
    for (const [method, door] of DOORS) {
      const res = await call(
        who,
        method,
        door,
        method === 'POST' ? { sectionId: 'contact1' } : undefined,
      );
      expect([door, res.status]).toEqual([door, status]);
      const body = await res.json();
      expect(body).toMatchObject({ error });
      expect(body).not.toHaveProperty('pages');
    }
    expect(visits.rows('SELECT * FROM answers_seen')).toEqual([]);
  });

  it('refuse the wrong method, a section that is no id, and a deployment that counts nothing', async () => {
    const { call, db } = await setUp();
    expect((await call('owner', 'POST', '/visits')).status).toBe(405);
    expect((await call('owner', 'GET', '/answers/seen')).status).toBe(405);
    expect((await call('owner', 'POST', '/answers/seen', { sectionId: '../x' })).status).toBe(400);
    delete (db.env as Partial<SiteEnv>).VISITS;
    expect((await call('owner', 'GET', '/visits')).status).toBe(503);
  });
});

describe('the Contact forms reach check', () => {
  it("names the forms whose plan its chooser can't edit, to Editors only", async () => {
    const site = plainSite();
    const contact = site.sections.find((s) => s.kind === 'contact')!;
    contact.sendTo = {
      kind: 'plan',
      planId: 'p1',
      cardTypeId: 'lead',
      status: 'new',
      chosenBy: 'user_e',
    };
    const planner = vi.fn(async (req: Request) => {
      const body = await req.json<{ owner: string; check: boolean }>();
      return new Response(null, { status: body.check && body.owner === 'user_e' ? 403 : 500 });
    });
    const { db, call } = await setUp({
      LIVEPLANNER_API: { fetch: planner } as unknown as Fetcher,
      LIVEPLANNER_KEY: 'k',
    });
    db.sql
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
      .run(JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
    const res = await call('editor-link', 'GET', '/contact-reach');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ unreachable: [contact.id] });
    expect((await call('participant', 'GET', '/contact-reach')).status).toBe(403);
  });
});

describe('the publish doors', () => {
  it('lets the owner publish and everyone with a share read the panel', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    const first = await (await call('participant', 'GET', '')).json<PublishStatus>();
    expect(first).toMatchObject({
      state: 'never',
      can: { publish: false, manage: false, signedIn: true },
      customDomains: { available: false, included: null },
    });
    const res = await call('owner', 'POST', '', { name: 'harbour-and-hearth' });
    expect(res.status).toBe(200);
    const done = await res.json<{ status: PublishStatus }>();
    expect(done.status).toMatchObject({
      state: 'live',
      changes: 0,
      can: { publish: true, manage: true },
    });
    expect((await call('viewer', 'GET', '')).status).toBe(404);
  });

  it('lets an Editor through a link publish and roll back, but not change the address or unpublish', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    await call('owner', 'POST', '', { name: 'shared-bakery' });
    const res = await call('editor-link', 'POST', '');
    expect(res.status).toBe(200);
    const status = (await res.json<{ status: PublishStatus }>()).status;
    expect(status.can).toEqual({ publish: true, manage: false, signedIn: true });
    expect((await call('editor-link', 'PUT', '/address', { name: 'mine-now' })).status).toBe(403);
    expect((await call('editor-link', 'POST', '/unpublish')).status).toBe(403);
    const back = await call('editor-link', 'POST', '/rollback', { buildId: status.history[1]!.id });
    expect(back.status).toBe(200);
    expect((await call('participant', 'POST', '')).status).toBe(403);
  });

  it('asks a guest to sign in', async () => {
    const { call } = await setUp();
    const res = await call('guest-editor', 'POST', '', { name: 'guest-site' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'sign_in_required' });
  });

  // Every door that changes something, as each role that may not (publishing.md "Who may publish").
  const CHANGES: [string, string, unknown?][] = [
    ['POST', '', { name: 'not-mine' }],
    ['POST', '/rollback', { buildId: 'b_1' }],
    ['POST', '/unpublish', {}],
    ['PUT', '/address', { name: 'not-mine' }],
    ['PUT', '/badge', { show: false }],
  ];

  it('shows a Participant, signed in or a guest, the address and history, and refuses every change', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    await call('owner', 'POST', '', { name: 'read-only-bakery' });
    for (const who of ['participant', 'guest-participant'] as const) {
      const status = await (await call(who, 'GET', '')).json<PublishStatus>();
      expect(status).toMatchObject({
        state: 'live',
        address: { name: 'read-only-bakery' },
        can: { publish: false, manage: false, signedIn: who === 'participant' },
        customDomains: { included: null },
        badge: { canHide: false },
      });
      expect(status.history).toHaveLength(1);
      for (const [method, path, body] of CHANGES) {
        const res = await call(who, method, path, body);
        expect(res.status, `${who} ${method} ${path}`).toBe(403);
        // Never "Sign in to publish": a Participant could not publish after it.
        expect(await res.json()).toMatchObject({ error: 'forbidden' });
      }
      expect((await call(who, 'GET', '/address?name=free-name')).status).toBe(403);
    }
    const after = await (await call('owner', 'GET', '')).json<PublishStatus>();
    expect(after).toMatchObject({ state: 'live', address: { name: 'read-only-bakery' } });
    expect(after.history).toHaveLength(1);
  });

  it('answers a Viewer and a link to one tab as if the site were not there, at every door', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    await call('owner', 'POST', '', { name: 'unseen-bakery' });
    for (const who of ['viewer', 'one-tab-participant'] as const)
      for (const [method, path, body] of [['GET', ''], ...CHANGES] as typeof CHANGES)
        expect((await call(who, method, path, body)).status, `${who} ${method} ${path}`).toBe(404);
  });

  it('streams the steps as NDJSON, ending in done', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    const res = await call(
      'owner',
      'POST',
      '',
      { name: 'streamed' },
      { Accept: 'application/x-ndjson' },
    );
    expect(res.headers.get('content-type')).toContain('application/x-ndjson');
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as PublishEvent);
    const steps = events.filter((e) => e.type === 'step').map((e) => (e as { step: string }).step);
    expect([...new Set(steps)]).toEqual([
      'snapshot',
      'pictures',
      'build',
      'check',
      'upload',
      'live',
    ]);
    expect(events.at(-1)).toMatchObject({ type: 'done', status: { state: 'live' } });
  });

  it('warns an agent of sample text and buttons with no link, never the panel, and publishes all the same', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call, db } = await setUp();
    const site = plainSite();
    site.sections.push({ ...buildSection('cta.band'), pageId: site.pages[0]!.id });
    db.sql
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
      .run(JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
    const codes = (warnings: { code: string }[]) =>
      warnings.map((w) => w.code).filter((c) => c === 'sample_text' || c === 'button_no_link');
    const answer = await call('owner', 'POST', '', { name: 'sampled' });
    expect(answer.status).toBe(200);
    const body = await answer.json<{
      status: PublishStatus;
      warnings: { code: string; message: string }[];
    }>();
    expect(body.status.state).toBe('live');
    expect(codes(body.warnings)).toEqual(['sample_text', 'button_no_link']);
    expect(body.warnings.find((w) => w.code === 'sample_text')!.message).toContain(
      '"Have a building in mind?"',
    );
    const streamed = await call('owner', 'POST', '', {}, { Accept: 'application/x-ndjson' });
    const done = JSON.parse((await streamed.text()).trim().split('\n').at(-1)!) as PublishEvent;
    expect(done.type).toBe('done');
    expect(codes((done as { warnings: { code: string }[] }).warnings)).toEqual([]);
  });

  it('streams a refusal as failed, with its problems', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    const res = await call(
      'owner',
      'POST',
      '',
      { name: 'www' },
      { Accept: 'application/x-ndjson' },
    );
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as PublishEvent);
    expect(events.at(-1)).toMatchObject({ type: 'failed', error: 'name_invalid' });
  });

  it('checks and changes the address, the old one redirecting', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call, registry } = await setUp();
    expect(await (await call('editor-link', 'GET', '/address?name=www')).json()).toMatchObject({
      ok: false,
      reason: 'reserved',
    });
    await call('owner', 'POST', '', { name: 'first-name' });
    const res = await call('owner', 'PUT', '/address', { name: 'second-name' });
    expect((await res.json<PublishStatus>()).address?.name).toBe('second-name');
    expect(registry.kv.read('host:first-name.livesites.app')).toEqual({
      redirect: 'second-name.livesites.app',
    });
    expect((await call('owner', 'PUT', '/address', { name: 'Bad Name' })).status).toBe(400);
  });

  it('unpublishes for the owner', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    expect((await call('owner', 'POST', '/unpublish')).status).toBe(409);
    await call('owner', 'POST', '', { name: 'to-go' });
    const res = await call('owner', 'POST', '/unpublish');
    expect((await res.json<PublishStatus>()).state).toBe('unpublished');
  });

  it('answers 503 where publishing is not set up', async () => {
    const { call } = await setUp({ SITES_BUCKET: undefined });
    expect(await (await call('owner', 'GET', '')).json()).toMatchObject({
      error: 'publishing_off',
    });
  });
});

describe('custom domains', () => {
  const SAAS = {
    CUSTOM_DOMAINS: 'true',
    SAAS_ZONE_ID: 'zone',
    CLOUDFLARE_SAAS_TOKEN: 'tok',
  } as Partial<Env>;

  function cloudflare(states: { status: string; ssl: string }[]) {
    const calls: { method: string; url: string }[] = [];
    let at = 0;
    const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith('https://api.cloudflare.com/')) return fonts.fetch(input, init);
      calls.push({ method: init?.method ?? 'GET', url });
      const s = states[Math.min(at, states.length - 1)]!;
      if (init?.method === 'POST') at++;
      return new Response(
        JSON.stringify({
          success: true,
          result: {
            id: 'cf1',
            hostname: 'www.bakery.co.uk',
            status: s.status,
            ssl: { status: s.ssl },
          },
        }),
      );
    }) as typeof fetch;
    return { fetch: fetchFn, calls };
  }

  it('is not offered until Cloudflare for SaaS is set up', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call } = await setUp();
    await call('owner', 'POST', '', { name: 'no-domains' });
    expect((await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' })).status).toBe(
      404,
    );
  });

  it('adds a domain, shows the record, and goes Live through Check Again', async () => {
    const cf = cloudflare([
      { status: 'pending', ssl: 'initializing' },
      { status: 'active', ssl: 'active' },
    ]);
    vi.stubGlobal('fetch', cf.fetch);
    const { call } = await setUp(SAAS);
    expect((await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' })).status).toBe(
      409,
    );
    await call('owner', 'POST', '', { name: 'bakery-uk' });
    expect(
      await (await call('owner', 'POST', '/domain', { hostname: 'bakery.co.uk' })).json(),
    ).toMatchObject({
      error: 'domain_invalid',
      reason: 'apex',
    });
    const added = await (
      await call('owner', 'POST', '/domain', { hostname: 'https://WWW.bakery.co.uk/' })
    ).json<PublishStatus>();
    expect(added.domain).toMatchObject({
      hostname: 'www.bakery.co.uk',
      state: 'waiting_dns',
      records: [{ type: 'CNAME', name: 'www', value: 'sites.livesites.app' }],
    });
    // Check Again waits 10 s between asks.
    const soon = await call('editor-link', 'POST', '/domain/check');
    expect(soon.headers.get('retry-after')).not.toBeNull();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    const checked = await (
      await call('editor-link', 'POST', '/domain/check')
    ).json<PublishStatus>();
    expect(checked.domain?.state).toBe('live');
    expect(checked.address?.url).toBe('https://www.bakery.co.uk');
    expect(cf.calls.some((c) => c.method === 'PATCH')).toBe(true);
    expect((await call('editor-link', 'DELETE', '/domain')).status).toBe(403);
    const removed = await (await call('owner', 'DELETE', '/domain')).json<PublishStatus>();
    expect(removed.domain).toBeNull();
    expect(cf.calls.at(-1)?.method).toBe('DELETE');
  });

  it("keeps a domain's set-up the owner's, and names it to a Participant once it is Live", async () => {
    const cf = cloudflare([
      { status: 'pending', ssl: 'initializing' },
      { status: 'active', ssl: 'active' },
    ]);
    vi.stubGlobal('fetch', cf.fetch);
    const { call } = await setUp(SAAS);
    await call('owner', 'POST', '', { name: 'bakery-set-up' });
    await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' });
    const read = async (who: Who) => (await call(who, 'GET', '')).json<PublishStatus>();
    expect((await read('owner')).domain?.records).toHaveLength(1);
    expect((await read('editor-link')).domain).toMatchObject({
      hostname: 'www.bakery.co.uk',
      state: 'waiting_dns',
      records: [],
      detail: null,
      releasesAt: null,
    });
    expect((await read('participant')).domain).toBeNull();
    const asked = cf.calls.length;
    expect((await call('participant', 'POST', '/domain/check')).status).toBe(403);
    expect(cf.calls).toHaveLength(asked);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    await call('owner', 'POST', '/domain/check');
    expect((await read('participant')).domain).toMatchObject({
      hostname: 'www.bakery.co.uk',
      state: 'live',
      records: [],
    });
  });

  it('leaves nothing published when the site is deleted for good', async () => {
    const cf = cloudflare([{ status: 'active', ssl: 'active' }]);
    vi.stubGlobal('fetch', cf.fetch);
    const { call, db, registry, objects } = await setUp(SAAS);
    await call('owner', 'POST', '', { name: 'bakery-gone' });
    await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' });
    expect((await registry.api.site('D'))?.domain?.cfId).toBe('cf1');
    expect([...objects.keys()].some((k) => k.startsWith('sites/D/'))).toBe(true);
    await forgetPublishedSite(db.env, 'D');
    const after = await registry.api.site('D');
    expect(after?.state).toBe('unpublished');
    expect(after?.domain ?? null).toBeNull();
    expect(cf.calls.at(-1)).toMatchObject({ method: 'DELETE' });
    expect([...objects.keys()].filter((k) => k.startsWith('sites/D/'))).toEqual([]);
    // A site never published has nothing to forget.
    await forgetPublishedSite(db.env, 'never');
  });

  it('can’t be added to a site that is taken down, and nothing is asked of Cloudflare', async () => {
    const cf = cloudflare([{ status: 'active', ssl: 'active' }]);
    vi.stubGlobal('fetch', cf.fetch);
    const { call, registry } = await setUp(SAAS);
    await call('owner', 'POST', '', { name: 'bakery-down' });
    await registry.core.moderate('D', 'take-down', null, 'moderator');
    const res = await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'taken_down' });
    expect(cf.calls).toEqual([]);
    await registry.core.moderate('D', 'restore', null, 'moderator');
    expect((await call('owner', 'POST', '/domain', { hostname: 'www.bakery.co.uk' })).status).toBe(
      200,
    );
  });

  it("is Pro's: a Free owner is refused", async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const subscription: Env['SUBSCRIPTION'] = {
      fetch: async () =>
        new Response(
          JSON.stringify({
            owner: 't:my_user_o',
            tier: 'free',
            seats: 1,
            limits: { customDomains: false },
          }),
          { headers: { 'Content-Type': 'application/json' } },
        ),
    };
    const { call } = await setUp({
      ...SAAS,
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'k',
      SUBSCRIPTION: subscription,
    });
    await call('owner', 'POST', '', { name: 'free-owner' });
    const res = await call('owner', 'POST', '/domain', { hostname: 'www.free.com' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'custom_domain_needs_pro' });
  });
});

describe('reports and moderation', () => {
  it('keeps a report and always answers 204', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call, registry, db } = await setUp();
    await call('owner', 'POST', '', { name: 'reported' });
    const send = (body: unknown, ip = '203.0.113.1') =>
      handleSiteReports(
        new Request('https://api.test/api/site-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
          body: JSON.stringify(body),
        }),
        db.env,
        () => {},
      );
    expect(
      (await send({ host: 'reported.livesites.app', reason: 'phishing', note: 'Bank login' }))
        .status,
    ).toBe(204);
    expect((await send({ host: 'reported.livesites.app', reason: 'nonsense' })).status).toBe(204);
    expect((await send({ host: 'nobody.livesites.app', reason: 'spam' })).status).toBe(204);
    const reports = registry.core.reportsSince(0);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      siteId: 'D',
      reason: 'phishing',
      note: 'Bank login',
      host: 'reported.livesites.app',
    });
  });

  it('mails the websites a reported site embeds, and shows a moderator them', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call, registry, db } = await setUp({ MODERATION_TOKEN: 'secret-token' });
    await call('owner', 'POST', '', { name: 'framed' });
    await registry.core.goLive({
      siteId: 'D',
      owner: 'user_o',
      buildId: 'b_2',
      frameOrigins: ['https://sign-in.example', 'https://player.vimeo.com'],
    });
    const mail: { html?: string }[] = [];
    const sent: Promise<unknown>[] = [];
    await handleSiteReports(
      new Request('https://api.test/api/site-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
        body: JSON.stringify({ host: 'framed.livesites.app', reason: 'phishing' }),
      }),
      {
        ...db.env,
        ABUSE_EMAIL: 'abuse@example.com',
        EMAIL: { send: async (m: { html?: string }) => void mail.push(m) },
      } as never,
      (p) => sent.push(p),
    );
    await Promise.all(sent);
    expect(mail).toHaveLength(1);
    expect(mail[0]!.html).toContain('It embeds: https://sign-in.example, https://player.vimeo.com');
    const seen = await handleModeration(
      new Request('https://api.test/api/moderation/sites?host=framed.livesites.app', {
        headers: { Authorization: 'Bearer secret-token' },
      }),
      db.env,
    );
    expect(await seen.json()).toMatchObject({
      site: { frameOrigins: ['https://sign-in.example', 'https://player.vimeo.com'] },
    });
  });

  it('takes a site down through the moderation door, and is a 404 without its token', async () => {
    vi.stubGlobal('fetch', fonts.fetch);
    const { call, registry, db } = await setUp({ MODERATION_TOKEN: 'secret-token' });
    await call('owner', 'POST', '', { name: 'bad-site' });
    const door = (path: string, init: RequestInit = {}, token = 'secret-token') =>
      handleModeration(
        new Request(`https://api.test${path}`, {
          ...init,
          headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
        }),
        db.env,
      );
    expect(
      (await door('/api/moderation/sites?host=bad-site.livesites.app', {}, 'wrong')).status,
    ).toBe(404);
    expect(
      await (await door('/api/moderation/sites?host=bad-site.livesites.app')).json(),
    ).toMatchObject({ site: { siteId: 'D' } });
    // The free address's URL, as a report names it, finds the same site.
    const byUrl = encodeURIComponent('https://www.livesites.app/live/bad-site/menu');
    expect(await (await door(`/api/moderation/sites?host=${byUrl}`)).json()).toMatchObject({
      site: { siteId: 'D' },
    });
    const res = await door('/api/moderation/sites/D', {
      method: 'POST',
      body: JSON.stringify({ action: 'take-down', reason: 'phishing' }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(200);
    expect(registry.kv.read('site:D')).toMatchObject({ state: 'taken-down' });
    expect(await (await call('owner', 'POST', '')).json()).toMatchObject({ error: 'taken_down' });
  });
});
