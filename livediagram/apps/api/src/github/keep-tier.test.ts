// Diagrams kept in GitHub are Pro's (docs/specs/027-repositories/github-diagrams.md "Pro"): the space a diagram is in
// decides, a space on Free locks nothing and unlocks what it had, and a service that can't say moves nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forgetEntitlementsForTests,
  limitsFor,
  type OwnerScope,
  type Tier,
} from '@liveworkspace/subscription';
import { REPOSITORY_RECHECK_MS, TIER_RECHECK_MS } from './github-config';
import { ANA, BEN, box, githubWorld, type GithubWorld } from './test-github-world';

let w: GithubWorld;
let tiers: Record<string, Tier>;
let down: boolean;
let asked: string[];
let serial = 0;

const world = (pro: boolean) =>
  githubWorld({
    PRO_ENABLED: pro ? 'true' : 'false',
    SUBSCRIPTION_KEY: 'k',
    // An address of its own, so one test's outage is never another's.
    SUBSCRIPTION_URL: `https://subscription.test/${++serial}`,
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  forgetEntitlementsForTests();
  tiers = {};
  down = false;
  asked = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const stateNow = () => w.room('d1').object.github.summary()?.state ?? null;
const diagram = async (person = ANA) =>
  (await w.account(person)).connections[0]!.repositories[0]!.diagrams[0];

/** Ana's diagram listed by a repository she connected before her space went to Free. */
async function connectedOnFree() {
  w.person(ANA, 'Ana Lima', 'ana');
  await w.create(ANA, 'd1');
  await w.repository(['d1'], { push: ['ana', 'ben'] });
  tiers[`t:my_${ANA}`] = 'pro';
  expect(await w.trip(ANA, 'ana')).toBe('connected');
  tiers = {};
  await w.settle();
}

describe('diagrams kept in GitHub and Pro', () => {
  it('Pro off: it locks, and nothing is asked', async () => {
    w = await world(false);
    await w.kept();
    expect(stateNow()).toBe('locked');
    expect(asked).toEqual([]);
  });

  it('a Free space’s doesn’t lock and says why; opening the page after an upgrade locks it', async () => {
    w = await world(true);
    await connectedOnFree();
    expect(stateNow()).toBeNull();
    expect(await diagram()).toEqual({
      id: 'd1',
      name: 'Board',
      reason: 'needs_pro',
      space: `t:my_${ANA}`,
    });
    expect((await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] })).ok).toBe(
      true,
    );
    tiers[`t:my_${ANA}`] = 'pro';
    vi.setSystemTime(Date.now() + TIER_RECHECK_MS);
    await w.account(ANA);
    await w.settle();
    expect(stateNow()).toBe('locked');
    // The repository's version came in, and what was here went to History first.
    expect(await w.labels('d1')).toEqual(['a']);
    expect(w.snapshots('d1').map((s) => s.name)).toContain('Pre-GitHub version');
  });

  it('back on Free it unlocks within the hour as it stands, the holder’s edits kept, and locks again with Pro', async () => {
    w = await world(true);
    tiers[`t:my_${ANA}`] = 'pro';
    await w.kept();
    expect((await w.move(ANA, 'd1', 'unlock')).status).toBe(200);
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('b')] });
    tiers = {};
    await w.pass(REPOSITORY_RECHECK_MS, REPOSITORY_RECHECK_MS / 2);
    expect(stateNow()).toBeNull();
    expect(await w.labels('d1')).toEqual(['b']);
    tiers[`t:my_${ANA}`] = 'pro';
    await w.pass(REPOSITORY_RECHECK_MS, REPOSITORY_RECHECK_MS / 2);
    expect(stateNow()).toBe('locked');
  });

  it('a service that can’t say locks nothing new and unlocks nothing', async () => {
    w = await world(true);
    down = true;
    w.person(ANA, 'Ana Lima', 'ana');
    w.accounts.memberships.set(ANA, [{ id: 'team-new', name: 'New', role: 'member' as const }]);
    await w.create(ANA, 'd1', 'Board', undefined, { teamId: 'team-new' });
    await w.repository(['d1']);
    await w.connect(ANA, 'ana');
    expect(stateNow()).toBeNull();
    down = false;
    tiers['t:team-new'] = 'pro';
    await w.pass(60_000);
    expect(stateNow()).toBe('locked');
    down = true;
    await w.pass(2 * REPOSITORY_RECHECK_MS, REPOSITORY_RECHECK_MS);
    expect(stateNow()).toBe('locked');
  });

  it('it is the team’s tier that counts, never that of whoever connected', async () => {
    w = await world(true);
    tiers[`p:${ANA}`] = 'pro';
    w.person(ANA, 'Ana Lima', 'ana');
    w.accounts.memberships.set(ANA, [{ id: 'team-1', name: 'team-1', role: 'member' as const }]);
    await w.create(ANA, 'd1', 'Board', undefined, { teamId: 'team-1' });
    await w.repository(['d1']);
    // Connected from her own space, which has Pro.
    await w.connect(ANA, 'ana', '/');
    expect(stateNow()).toBeNull();
    // The offer is for the team, not for My Work.
    expect(await diagram()).toMatchObject({ reason: 'needs_pro', space: 't:team-1' });
    tiers = { 't:team-1': 'pro' };
    await w.pass(REPOSITORY_RECHECK_MS, REPOSITORY_RECHECK_MS / 2);
    expect(stateNow()).toBe('locked');
  });

  it('another person on the installation is not told a space’s tier', async () => {
    w = await world(true);
    w.person(BEN, 'Ben Ode', 'ben');
    await connectedOnFree();
    tiers[`p:${BEN}`] = 'pro';
    expect(await w.connect(BEN, 'ben')).toBe('connected');
    expect(await diagram()).toMatchObject({ reason: 'needs_pro' });
    expect(await diagram(BEN)).toEqual({});
  });
});
