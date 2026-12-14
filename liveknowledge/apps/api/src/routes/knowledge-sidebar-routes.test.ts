import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACTIVITY_KEPT_DAYS,
  type ActivityResponse,
  type ForYouResponse,
} from '@liveknowledge/api-schema';
import { ACTIVITY_FOLD_MS, noteActivity } from '../knowledge/page-activity';
import { noteWatched, personActor } from '../knowledge/watch-notes';
import { knowledgeKit, OWNER, type Kit, type Who } from './knowledge-test-kit';

// docs/specs/030-knowledgebase/sidebar-views.md "The activity log" and "The api": what the log keeps and folds, what
// Recent is told (names, never ids; the caller's own; a page in the Trash), and For You's room-only parts by role.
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
vi.mock('../person/profiles', async (original) => ({
  ...(await original<typeof import('../person/profiles')>()),
  getParticipant: async (_env: unknown, id: string) =>
    NAMES[id] ? { id, name: NAMES[id], color: '#123456' } : null,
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
});

const activity = async (who: Who, query = '') => {
  const res = await kit.call(who, 'GET', `/api/documents/kb/activity${query}`);
  expect(res.status).toBe(200);
  return res.json<ActivityResponse>();
};
const forYou = async (who: Who) => {
  const res = await kit.call(who, 'GET', '/api/documents/kb/for-you');
  expect(res.status).toBe(200);
  return res.json<ForYouResponse>();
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

  it('is closed to a link confined to one page, and answers only GET', async () => {
    expect((await kit.call('page-link', 'GET', '/api/documents/kb/activity')).status).toBe(403);
    expect((await kit.call('editor', 'POST', '/api/documents/kb/activity')).status).toBe(405);
    expect((await kit.call('stranger', 'GET', '/api/documents/kb/activity')).status).toBe(403);
  });
});

describe('GET for-you', () => {
  it('is empty for someone with no account and for an agent, and never kept by a browser', async () => {
    expect(await forYou('link')).toEqual({
      reading: [],
      watching: [],
      suggestions: [],
      questions: [],
    });
    expect(await forYou('agent')).toEqual({
      reading: [],
      watching: [],
      suggestions: [],
      questions: [],
    });
    const res = await kit.call('editor', 'GET', '/api/documents/kb/for-you');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('lists the Required Reading asked of the caller, with when they read it', async () => {
    const put = await kit.call('editor', 'PUT', '/api/documents/kb/pages/deploys/reading', {
      audience: 'people',
      people: ['user_p'],
    });
    expect(put.status).toBe(200);
    expect((await forYou('viewer')).reading).toEqual([]);
    const asked = (await forYou('participant')).reading;
    expect(asked).toEqual([{ tab: 'deploys', title: 'Deploys', askedAt: clock }]);
    expect(
      (await kit.call('participant', 'POST', '/api/documents/kb/pages/deploys/read')).status,
    ).toBe(200);
    expect((await forYou('participant')).reading[0]?.readAt).toBe(clock);
  });

  it('lists watched pages others changed, through a section, never the caller’s own changes', async () => {
    expect(
      (
        await kit.call('viewer', 'PUT', '/api/documents/kb/pages/deploys/watch', {
          scope: 'section',
        })
      ).status,
    ).toBe(200);
    await noteWatched(kit.db.env, {
      tabs: ['rollbacks'],
      kind: 'saved',
      actor: personActor(kit.db.env, 'user_p'),
    });
    await noteWatched(kit.db.env, {
      tabs: ['deploys'],
      kind: 'saved',
      actor: personActor(kit.db.env, 'user_v'),
    });
    const { watching } = await forYou('viewer');
    expect(watching).toEqual([
      {
        tab: 'rollbacks',
        title: 'Rollbacks',
        kinds: ['saved'],
        actors: ['Priya'],
        actorCount: 1,
        latestAt: clock,
      },
    ]);
  });

  it('gives suggested edits to an Editor and questions to an Editor or Participant, never a Viewer', async () => {
    expect(
      (
        await kit.call('participant', 'POST', '/api/documents/kb/pages/deploys/suggestions', {
          reason: 'Deploys moved to Wednesdays.',
          after: 'Deploys go out on Wednesdays.',
        })
      ).status,
    ).toBe(201);
    kit.db.sql
      .prepare(
        `INSERT INTO questions (key, question, asked, people, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('k1', 'How do we roll back a release?', 3, 2, clock, clock);
    const editor = await forYou('editor');
    expect(editor.suggestions).toEqual([{ tab: 'deploys', title: 'Deploys', count: 1 }]);
    expect(editor.questions.map((q) => q.question)).toEqual(['How do we roll back a release?']);
    const participant = await forYou('participant');
    expect(participant.suggestions).toEqual([]);
    expect(participant.questions).toHaveLength(1);
    const viewer = await forYou('viewer');
    expect([viewer.suggestions, viewer.questions]).toEqual([[], []]);
    // The suggestion is in Recent's log too.
    expect((await activity('viewer')).entries[0]).toMatchObject({
      kind: 'suggested',
      tab: 'deploys',
    });
  });
});
