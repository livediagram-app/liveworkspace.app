import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVITY_KEPT_DAYS, type ActivityResponse } from '@liveknowledge/api-schema';
import { ACTIVITY_FOLD_MS, noteActivity } from '../knowledge/page-activity';
import { noteWatched, personActor } from '../knowledge/watch-notes';
import { knowledgeKit, OWNER, type Kit, type Who } from './knowledge-test-kit';

// docs/specs/030-knowledgebase/sidebar-views.md "The activity log" and "The api": what the log keeps and folds, what
// Recent is told (names, never ids; the caller's own; a page in the Trash). For You's route is gone (Work Tracker 1893).
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});
vi.mock('../room-client', async (original) => ({
  ...(await original<typeof import('../room-client')>()),
  relayPages: vi.fn(async () => 1),
}));
const NAMES: Record<string, string> = { user_o: 'Olu', user_p: 'Priya', user_v: 'Vic' };
// Priya keeps the colour Automatic picks (no preference); the others chose one.
const COLORS: Record<string, string> = { user_o: '#84cc16', user_v: '#123456' };
const profileReads = vi.hoisted(() => ({ calls: [] as string[][] }));
vi.mock('../person/profiles', async (original) => ({
  ...(await original<typeof import('../person/profiles')>()),
  getParticipants: async (_env: unknown, ids: readonly string[]) => {
    profileReads.calls.push([...ids]);
    return new Map(
      ids
        .filter((id) => NAMES[id])
        .map((id) => [id, { id, name: NAMES[id]!, ...(COLORS[id] ? { color: COLORS[id] } : {}) }]),
    );
  },
}));

let clock = Date.UTC(2026, 11, 9, 9);
let kit: Kit;
beforeEach(async () => {
  clock += 120_000;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(clock);
  kit = await knowledgeKit();
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  profileReads.calls.length = 0;
});

const activity = async (who: Who, query = '') => {
  const res = await kit.call(who, 'GET', `/api/documents/kb/activity${query}`);
  expect(res.status).toBe(200);
  return res.json<ActivityResponse>();
};

describe('the activity log', () => {
  it('folds one person’s saves of a page within the hour, and starts a new row after it', async () => {
    const env = kit.db.env;
    await noteActivity(env, { tabs: ['deploys'], kind: 'saved', who: { id: OWNER }, now: clock });
    await noteActivity(env, {
      tabs: ['deploys'],
      kind: 'saved',
      who: { id: OWNER },
      now: clock + 1000,
    });
    // Someone else's save, and an agent acting for the same person, are rows of their own.
    await noteActivity(env, {
      tabs: ['deploys'],
      kind: 'saved',
      who: { id: 'user_p' },
      now: clock + 2000,
    });
    await noteActivity(env, {
      tabs: ['deploys'],
      kind: 'saved',
      who: { id: OWNER, agent: 'Coding Agent' },
      now: clock + 3000,
    });
    await noteActivity(env, {
      tabs: ['deploys'],
      kind: 'saved',
      who: { id: OWNER },
      now: clock + ACTIVITY_FOLD_MS + 1,
    });
    vi.setSystemTime(clock + ACTIVITY_FOLD_MS + 10);
    const { entries } = await activity('editor');
    expect(entries.map((e) => [e.actor.name, e.actor.agent, e.count, e.mine])).toEqual([
      ['Olu', false, 1, true],
      ['Coding Agent', true, 1, false],
      ['Priya', false, 1, false],
      ['Olu', false, 2, true],
    ]);
    // No person's id is ever sent.
    expect(JSON.stringify(entries)).not.toContain(OWNER);
  });

  it('hears of a watched change whether anybody watches or not, but never of a review that came due', async () => {
    await noteWatched(kit.db.env, {
      tabs: ['rollbacks'],
      kind: 'moved',
      actor: personActor(kit.db.env, 'user_p'),
    });
    await noteWatched(kit.db.env, { tabs: ['holidays'], kind: 'review_due', actor: () => null });
    const { entries } = await activity('viewer');
    expect(entries.map((e) => [e.title, e.kind, e.actor.name, e.mine])).toEqual([
      ['Rollbacks', 'moved', 'Priya', false],
    ]);
  });

  it('notes a verify by the person who made it', async () => {
    expect(
      (await kit.call('participant', 'POST', '/api/documents/kb/pages/deploys/verify')).status,
    ).toBe(200);
    const [entry] = (await activity('participant')).entries;
    expect(entry).toMatchObject({ tab: 'deploys', kind: 'verified', mine: true, trashed: false });
    expect(entry?.actor).toEqual({ name: 'Priya', agent: false });
    expect(JSON.stringify(entry)).not.toContain('color');
  });

  it('names an agent for its owner, with the owner’s colour, and a person with theirs (Work Tracker 1900)', async () => {
    const env = kit.db.env;
    await noteActivity(env, { tabs: ['deploys'], kind: 'saved', who: { id: OWNER }, now: clock });
    await noteActivity(env, {
      tabs: ['rollbacks'],
      kind: 'saved',
      who: { id: OWNER, agent: 'Claude' },
      now: clock + 1000,
    });
    // An agent whose owner nobody can name keeps its own name and no colour.
    await noteActivity(env, {
      tabs: ['holidays'],
      kind: 'moved',
      who: { id: 'user_gone', agent: 'Claude' },
      now: clock + 2000,
    });
    vi.setSystemTime(clock + 3000);
    const { entries } = await activity('viewer');
    expect(entries.map((e) => e.actor)).toEqual([
      { name: 'Claude', agent: true },
      { name: 'Claude', agent: true, owner: 'Olu', color: '#84cc16' },
      { name: 'Olu', agent: false, color: '#84cc16' },
    ]);
    // One profiles read for the page of rows, each person once.
    expect(profileReads.calls).toHaveLength(1);
    expect([...profileReads.calls[0]!].sort()).toEqual([OWNER, 'user_gone'].sort());
    expect(JSON.stringify(entries)).not.toContain(OWNER);
  });

  it('marks a page in the Trash, and keeps nothing past the kept days', async () => {
    await noteActivity(kit.db.env, {
      tabs: ['holidays'],
      kind: 'saved',
      who: { id: 'user_v' },
      now: clock,
    });
    await noteActivity(kit.db.env, {
      tabs: ['deploys'],
      kind: 'saved',
      who: { id: 'user_v' },
      now: clock - (ACTIVITY_KEPT_DAYS + 1) * 86_400_000,
    });
    expect(
      (await kit.call('editor', 'DELETE', '/api/documents/kb/tabs/holidays')).status,
    ).toBeLessThan(300);
    const { entries } = await activity('editor');
    const holidays = entries.find((e) => e.tab === 'holidays' && e.kind === 'saved');
    expect(holidays).toMatchObject({ title: 'Holidays', trashed: true });
    expect(entries.some((e) => e.tab === 'deploys' && e.kind === 'saved')).toBe(false);
  });

  it('credits a page an agent moved to the Trash to the agent and its owner, never "You"', async () => {
    const res = await kit.call('agent', 'DELETE', '/api/documents/kb/tabs/holidays');
    expect(res.status).toBeLessThan(300);
    const moved = (await activity('editor')).entries.find(
      (e) => e.tab === 'holidays' && e.kind === 'deleted',
    );
    expect(moved).toMatchObject({ actor: { agent: true }, mine: false, trashed: true });
    expect(moved?.actor.name).not.toBe('Olu');
    // Named for the person whose token it used, in their colour, as the page header names it (Work Tracker 1900).
    expect(moved?.actor).toMatchObject({ owner: 'Olu', color: '#84cc16' });
  });

  it('credits a page a person moved to the Trash to them', async () => {
    expect(
      (await kit.call('editor', 'DELETE', '/api/documents/kb/tabs/holidays')).status,
    ).toBeLessThan(300);
    const moved = (await activity('editor')).entries.find(
      (e) => e.tab === 'holidays' && e.kind === 'deleted',
    );
    expect(moved).toMatchObject({ actor: { agent: false }, mine: true });
  });

  it('pages with before and limit, and says when there is more', async () => {
    for (let i = 0; i < 5; i++)
      await noteActivity(kit.db.env, {
        tabs: ['deploys'],
        kind: 'moved',
        who: { id: OWNER },
        now: clock - (5 - i) * 1000,
      });
    const first = await activity('editor', '?limit=2');
    expect(first.entries).toHaveLength(2);
    expect(first.more).toBe(true);
    const next = await activity('editor', `?limit=2&before=${first.entries[1]!.at}`);
    expect(next.entries.map((e) => e.at)).toEqual([clock - 3000, clock - 4000]);
    const last = await activity('editor', `?limit=2&before=${next.entries[1]!.at}`);
    expect(last.more).toBe(false);
  });

  it('pages through rows of one moment, a page deleted with its subpages, skipping none', async () => {
    const tabs = ['deploys', 'a', 'b', 'c', 'd'];
    await noteActivity(kit.db.env, { tabs, kind: 'deleted', who: { id: OWNER }, now: clock });
    const seen: string[] = [];
    let query = '?limit=2';
    for (let more = true; more;) {
      const page = await activity('editor', query);
      seen.push(...page.entries.map((e) => e.tab));
      const last = page.entries.at(-1)!;
      query = `?limit=2&before=${last.at}&beforeId=${last.id}`;
      more = page.more;
    }
    expect(seen).toEqual([...tabs].reverse());
  });

  it('is closed to a link confined to one page, and answers only GET', async () => {
    expect((await kit.call('page-link', 'GET', '/api/documents/kb/activity')).status).toBe(403);
    expect((await kit.call('editor', 'POST', '/api/documents/kb/activity')).status).toBe(405);
    expect((await kit.call('stranger', 'GET', '/api/documents/kb/activity')).status).toBe(403);
  });
});

describe('the sidebar without For You (Work Tracker 1893)', () => {
  it('no longer answers for-you', async () => {
    for (const who of ['editor', 'viewer'] as Who[])
      expect((await kit.call(who, 'GET', '/api/documents/kb/for-you')).status).toBe(404);
  });

  it('still logs a suggested edit in Recent', async () => {
    expect(
      (
        await kit.call('participant', 'POST', '/api/documents/kb/pages/deploys/suggestions', {
          reason: 'Deploys moved to Wednesdays.',
          after: 'Deploys go out on Wednesdays.',
        })
      ).status,
    ).toBe(201);
    expect((await activity('viewer')).entries[0]).toMatchObject({
      kind: 'suggested',
      tab: 'deploys',
    });
  });
});
