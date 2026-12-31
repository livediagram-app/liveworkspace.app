// Who may connect a repository, and lock a diagram, by plan (docs/specs/027-repositories/github-diagrams.md "Pro"): the
// server's answer for an owner, an Editor and a Viewer, on Free, on Pro, and once Pro has gone back to Free.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forgetEntitlementsForTests,
  limitsFor,
  type OwnerScope,
  type Tier,
} from '@liveworkspace/subscription';
import { handleGithubRoutes } from '../routes/github';
import type { RouteContext } from '../routes/context';
import { ANA, BEN, CAT, box, githubWorld, type GithubWorld } from './test-github-world';

let w: GithubWorld;
let tiers: Record<string, Tier>;
let down: boolean;
let asked: string[];
let serial = 0;

const world = (pro = true) =>
  githubWorld({
    PRO_ENABLED: pro ? 'true' : 'false',
    SUBSCRIPTION_KEY: 'k',
    SUBSCRIPTION_URL: `https://subscription.test/connect-${++serial}`,
    SUBSCRIPTION: {
      fetch: async (_input: string, init?: RequestInit) => {
        if (down) return new Response('down', { status: 503 });
        const { owner } = JSON.parse(init?.body as string) as { owner: OwnerScope };
        asked.push(owner);
        const tier = tiers[owner] ?? 'free';
        return Response.json({ owner, tier, seats: 1, limits: limitsFor(tier, 1) });
      },
    },
  });

const OWN = `t:my_${ANA}`;
const TEAM = 't:team-1';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  forgetEntitlementsForTests();
  tiers = {};
  down = false;
  asked = [];
  w = await world();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const stateNow = () => w.room('d1').object.github.summary()?.state ?? null;
/** Ana's diagram with its repository, in her own space or in the team she shares with Ben. */
async function diagram(teamId?: string) {
  w.person(ANA, 'Ana Lima', 'ana');
  w.person(BEN, 'Ben Ode', 'ben');
  w.person(CAT, 'Cat Yu', 'cat');
  const team = [{ id: 'team-1', name: 'Garden', role: 'member' as const }];
  w.accounts.memberships.set(ANA, team);
  w.accounts.memberships.set(BEN, team);
  await w.create(ANA, 'd1', 'Board', undefined, teamId ? { teamId } : {});
  await w.repository(['d1'], { push: ['ana', 'ben', 'cat'] });
}
const link = async (role: 'edit' | 'view') => {
  const res = await w.api(ANA, 'POST', '/api/documents/d1/share', { body: { role } });
  return (await res.json<{ link: { code: string } }>()).link.code;
};

describe('in a Free space', () => {
  it('the server refuses to connect, naming the space, and GitHub is never asked', async () => {
    await diagram();
    const res = await w.api(ANA, 'POST', '/api/github/connect', {
      body: { returnTo: '/document/d1' },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'github_needs_pro', space: OWN });
    expect(res.headers.get('Set-Cookie')).toBeNull();
    // Straight to the install page is the same door.
    const install = { returnTo: '/document/d1', install: true };
    expect((await w.api(ANA, 'POST', '/api/github/connect', { body: install })).status).toBe(403);
    expect(await w.account(ANA, 'd1')).toEqual({ login: null, connections: [], needsPro: OWN });
    expect(w.gh.calls).toEqual([]);
  });

  it('a trip begun on Pro connects nothing once the space is on Free', async () => {
    tiers[OWN] = 'pro';
    await diagram();
    const started = await w.api(ANA, 'POST', '/api/github/connect', {
      body: { returnTo: '/document/d1' },
    });
    const { url } = await started.json<{ url: string }>();
    tiers = {};
    const cookie = started.headers.get('Set-Cookie')!.split(';')[0]!;
    expect(await w.land(url, cookie, 'ana')).toBe('needs-pro');
    await w.settle();
    expect((await w.account(ANA)).connections).toEqual([]);
    expect(stateNow()).toBeNull();
  });

  it.each(['free', 'pro'] as const)(
    'an API token, so the CLI and the MCP, never connects on %s',
    async (tier) => {
      await diagram();
      tiers[OWN] = tier;
      const request = new Request('https://x.test/api/github/connect', {
        method: 'POST',
        body: JSON.stringify({ returnTo: '/document/d1' }),
      });
      const url = new URL(request.url);
      const res = await handleGithubRoutes({
        env: w.env,
        request,
        url,
        segments: ['api', 'github', 'connect'],
        accountUserId: ANA,
        token: { id: 'tok' },
      } as unknown as RouteContext);
      expect(res.status).toBe(403);
    },
  );

  it('signing in to GitHub stays open: it connects nothing', async () => {
    await diagram();
    expect(await w.trip(ANA, 'ana', 'sign-in')).toBe('signed-in');
    expect((await w.account(ANA)).connections).toEqual([]);
  });

  it('as soon as it has Pro, the same page connects and the diagram locks', async () => {
    await diagram();
    expect((await w.account(ANA, 'd1')).needsPro).toBe(OWN);
    tiers[OWN] = 'pro';
    // No wait for what the server remembered of the plan.
    expect((await w.account(ANA, 'd1')).needsPro).toBeUndefined();
    expect(await w.connect(ANA, 'ana')).toBe('connected');
    expect(stateNow()).toBe('locked');
  });
});

describe('whose plan it is', () => {
  it('the diagram’s space, never the person’s other ones', async () => {
    tiers[OWN] = 'pro';
    await diagram('team-1');
    expect((await w.account(ANA, 'd1')).needsPro).toBe(TEAM);
    // Anyone in the space gets the same answer.
    expect((await w.account(BEN, 'd1')).needsPro).toBe(TEAM);
    expect(await w.trip(ANA, 'ana')).toBe('403');
    tiers = { [TEAM]: 'pro' };
    expect(await w.connect(BEN, 'ben')).toBe('connected');
    expect(stateNow()).toBe('locked');
  });

  it('with no diagram open, the person’s own', async () => {
    await diagram();
    expect((await w.account(ANA)).needsPro).toBe(`p:${ANA}`);
    expect(await w.trip(ANA, 'ana', 'connect', '/')).toBe('403');
    tiers[`p:${ANA}`] = 'pro';
    expect((await w.account(ANA)).needsPro).toBeUndefined();
    expect(await w.trip(ANA, 'ana', 'connect', '/')).toBe('connected');
  });

  it.each(['edit', 'view'] as const)(
    'someone who only has a link (%s) is asked for their own, and never told the diagram’s',
    async (role) => {
      await diagram();
      const code = await link(role);
      expect((await w.api(CAT, 'GET', '/api/documents/d1', { code })).status).toBe(200);
      asked = [];
      expect((await w.account(CAT, 'd1')).needsPro).toBe(`p:${CAT}`);
      expect(asked).toEqual([`p:${CAT}`]);
      expect(await w.trip(CAT, 'cat')).toBe('403');
      // Theirs on Pro connects, and still brings no diagram that isn't theirs.
      tiers[`p:${CAT}`] = 'pro';
      expect(await w.connect(CAT, 'cat')).toBe('connected');
      expect(stateNow()).toBeNull();
      expect((await w.move(CAT, 'd1', 'lock', { code })).status).toBe(role === 'edit' ? 200 : 403);
      expect(stateNow()).toBeNull();
    },
  );

  it('takes only a diagram’s id', async () => {
    await diagram();
    expect((await w.api(ANA, 'GET', '/api/github?document=../x')).status).toBe(400);
  });
});

describe('a plan that can’t be read', () => {
  it('shows no upgrade and keeps nobody out, and locks nothing until it is known', async () => {
    await diagram();
    down = true;
    expect((await w.account(ANA, 'd1')).needsPro).toBeUndefined();
    expect(await w.connect(ANA, 'ana')).toBe('connected');
    expect(stateNow()).toBeNull();
    down = false;
    await w.pass(60_000);
    expect(stateNow()).toBeNull();
    // Known now, and Free: the page says so.
    expect((await w.account(ANA, 'd1')).needsPro).toBe(OWN);
  });

  it('nor when the index can’t say whose the diagram is', async () => {
    await diagram();
    const { fetch } = globalThis;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) =>
      new Request(input, init).url.startsWith('https://index.test')
        ? new Response('down', { status: 503 })
        : fetch(input, init),
    );
    expect((await w.account(ANA, 'd1')).needsPro).toBeUndefined();
  });

  it('a diagram already kept still unlocks and locks', async () => {
    tiers[OWN] = 'pro';
    await w.kept();
    forgetEntitlementsForTests();
    down = true;
    expect((await w.move(ANA, 'd1', 'unlock')).status).toBe(200);
    expect(stateNow()).toBe('editing');
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] });
    expect((await w.move(ANA, 'd1', 'lock')).status).toBe(200);
    expect(stateNow()).toBe('review');
  });
});

describe('Pro gone back to Free', () => {
  beforeEach(async () => {
    tiers[OWN] = 'pro';
    await w.kept();
  });

  it('a lock makes no pull request; the diagram unlocks with the holder’s edits in it, and the connection stays', async () => {
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] });
    tiers = {};
    const res = await w.move(ANA, 'd1', 'lock');
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'github_needs_pro' });
    expect(w.gh.calls.some((c) => c.method === 'POST' && c.path.endsWith('/pulls'))).toBe(false);
    // Looked at again at once, not in an hour.
    await w.pass(6_000);
    expect(stateNow()).toBeNull();
    expect(await w.labels('d1')).toEqual(['b']);
    const { connections, needsPro } = await w.account(ANA, 'd1');
    expect(connections[0]!.repositories[0]!.diagrams[0]).toMatchObject({ reason: 'needs_pro' });
    expect(needsPro).toBe(OWN);
  });

  it('an unlock finds it out by itself, and everyone may edit again', async () => {
    tiers = {};
    expect((await w.move(ANA, 'd1', 'unlock')).status).toBe(200);
    expect(stateNow()).toBeNull();
    expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
      true,
    );
  });

  it('it can still be disconnected', async () => {
    tiers = {};
    expect((await w.api(ANA, 'DELETE', '/api/github/connections/777')).status).toBe(204);
    expect(stateNow()).toBeNull();
    expect(await w.labels('d1')).toEqual(['a']);
  });
});

describe('what stays as it was', () => {
  it('Pro switched off: anyone connects, and nothing is asked', async () => {
    vi.unstubAllGlobals();
    w = await world(false);
    await diagram();
    expect(await w.account(ANA, 'd1')).toEqual({ login: null, connections: [] });
    expect(await w.connect(ANA, 'ana')).toBe('connected');
    expect(stateNow()).toBe('locked');
    expect((await w.move(ANA, 'd1', 'unlock')).status).toBe(200);
    expect((await w.move(ANA, 'd1', 'lock')).status).toBe(200);
    expect(asked).toEqual([]);
  });

  it('on Free, what a copy to a repository reads and writes is open as ever', async () => {
    await diagram();
    expect((await w.api(ANA, 'GET', '/api/documents/d1')).status).toBe(200);
    expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
      true,
    );
    expect(asked).toEqual([]);
  });
});
