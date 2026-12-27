import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PublicRoadmap,
  PublicRoadmapCardView,
  RoadmapIdeaResponse,
  RoadmapMyIdeasResponse,
} from '@liveplanner/api-schema';
import { endRepeatWorld } from '../plan-room/test-repeat-world';
import { publicVoterId } from '../roadmap/roadmap-code';
import {
  ROADMAP_IDEAS_PER_BROWSER_HOUR,
  ROADMAP_IDEAS_PER_HOUR,
  ideaText,
  roadmapPerson,
} from '../roadmap/roadmap-ideas';
import { roadmapWorld, type RoadmapWorld } from './roadmap-test-world';

// The idea view's read, ideas suggested on the page and Your Ideas (docs/specs/026-plan/public-roadmap.md "The idea
// view", "Suggest an Idea on the page", "Your Ideas", "Ideas: limits and trust"), through the real worker as no one.
vi.mock(
  '../auth/accounts',
  async () => (await import('../plan-room/test-accounts-mock')).accountsMock,
);

let w: RoadmapWorld;
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  w = await roadmapWorld();
});
afterEach(() => {
  vi.restoreAllMocks();
  endRepeatWorld();
});

const BROWSER = 'browser-1234-abcd';

const post = (code: string, path: string, body: unknown) =>
  w.raw(
    new Request(`https://api.test/api/roadmaps/A/${code}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
const get = (code: string, path: string) =>
  w.raw(new Request(`https://api.test/api/roadmaps/A/${code}${path}`));

const sendIdea = (code: string, body: Record<string, unknown> = {}) =>
  post(code, '/ideas', {
    title: 'Dark mode please',
    details: 'For night owls',
    browser: BROWSER,
    ...body,
  });

// A roadmap taking ideas into the hidden Backlog column.
const publishWithIdeas = (status = 'backlog') => w.publish({ ideas: { status }, formCode: null });

describe('the idea view', () => {
  it('answers a card on the roadmap with its description whole, its column and this browser vote', async () => {
    const long = 'Night mode. '.repeat(60).trim();
    const card = await w.make('A', { title: 'Dark mode', description: long }, 'todo');
    const r = await w.publish();
    await w.vote(r.code, { card: card.id, browser: BROWSER, up: true });
    const res = await get(r.code, `/cards/${card.id}?browser=${BROWSER}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const view = await res.json<PublicRoadmapCardView>();
    expect(view.card).toMatchObject({ id: card.id, title: 'Dark mode', votes: 1, voted: true });
    expect(view.card.description).toBe(long);
    expect(view.column).toEqual({ name: 'To Do', color: null });
    // The page itself carries only the summary.
    const page = await (await w.read(r.code)).json<PublicRoadmap>();
    expect(page.columns[0]!.cards[0]).toMatchObject({ more: true });
    expect(page.columns[0]!.cards[0]).not.toHaveProperty('description');
  });

  it('answers 404 card_not_found for a card off the roadmap or unknown', async () => {
    const hidden = await w.make('A', { title: 'Triage' }, 'backlog');
    const r = await w.publish();
    for (const id of [hidden.id, 'nope']) {
      const res = await get(r.code, `/cards/${id}`);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'card_not_found' });
    }
  });

  it('answers 405 for a write to a card', async () => {
    const r = await w.publish();
    expect((await post(r.code, '/cards/x', {})).status).toBe(405);
  });
});

describe('an idea suggested on the page', () => {
  it('makes a card in the Ideas column, made by the roadmap and carrying this browser vote', async () => {
    const r = await publishWithIdeas();
    const page = await (await w.read(r.code)).json<PublicRoadmap>();
    expect(page).toMatchObject({ ideas: true, suggestPath: null });
    const res = await sendIdea(r.code);
    expect(res.status).toBe(201);
    const made = await res.json<RoadmapIdeaResponse>();
    expect(made).toMatchObject({ title: 'Dark mode please', shown: false });
    const card = (await w.items('A')).find((i) => i.id === made.id)!;
    expect(card.type).toBe('task');
    expect(card.fields).toMatchObject({
      title: 'Dark mode please',
      description: 'For night owls',
      status: 'backlog',
      votes: { [await publicVoterId('A', BROWSER)]: 1 },
    });
    expect(card.createdBy).toMatchObject({
      id: `roadmap:${r.code.slice(4, 12)}`,
      name: 'Acme Roadmap',
    });
    // Hidden until the team moves it.
    expect(JSON.stringify(await (await w.read(r.code)).json())).not.toContain('Dark mode please');
  });

  it('takes the same idea sent again from one browser once, past its hourly limit too', async () => {
    const r = await publishWithIdeas();
    const before = (await w.items('A')).length;
    const first = await (await sendIdea(r.code)).json<RoadmapIdeaResponse>();
    for (let i = 1; i < ROADMAP_IDEAS_PER_BROWSER_HOUR; i++)
      await sendIdea(r.code, { title: `Idea ${i}` });
    const again = await sendIdea(r.code);
    expect(again.status).toBe(201);
    expect(await again.json()).toEqual(first);
    // Someone else's same words are their own idea.
    await sendIdea(r.code, { browser: 'another-browser-1' });
    expect((await w.items('A')).length).toBe(before + ROADMAP_IDEAS_PER_BROWSER_HOUR + 1);
  });

  it('shows at once when the Ideas column is a shown one', async () => {
    const r = await publishWithIdeas('todo');
    const made = await (await sendIdea(r.code)).json<RoadmapIdeaResponse>();
    expect(made.shown).toBe(true);
    const page = await (await w.read(r.code)).json<PublicRoadmap>();
    expect(page.columns[0]!.cards.map((c) => c.title)).toContain('Dark mode please');
  });

  it('keeps the text plain: one line for the title, controls dropped', () => {
    expect(ideaText('  Dark\n\tmode\u0007  ', { oneLine: true })).toBe('Dark mode');
    expect(ideaText('a\r\n\n\n\nb\u0000', { oneLine: false })).toBe('a\n\nb');
  });

  it.each([
    ['a short title', { title: 'ab' }],
    ['a long title', { title: 'x'.repeat(121) }],
    ['long details', { details: 'x'.repeat(2001) }],
    ['a bad browser key', { browser: 'x' }],
    ['no title', { title: undefined }],
  ])('refuses %s', async (_, body) => {
    const r = await publishWithIdeas();
    const res = await sendIdea(r.code, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'roadmap_idea_invalid' });
  });

  it('drops an idea that fills the hidden field, answering as a success', async () => {
    const r = await publishWithIdeas();
    const before = (await w.items('A')).length;
    const res = await sendIdea(r.code, { website: 'spam' });
    expect(res.status).toBe(201);
    expect((await w.items('A')).length).toBe(before);
  });

  it('answers 404 on a roadmap not taking ideas on the page', async () => {
    const r = await w.publish();
    const res = await sendIdea(r.code);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'roadmap_not_found' });
  });

  it('takes ROADMAP_IDEAS_PER_BROWSER_HOUR ideas an hour from one browser', async () => {
    const r = await publishWithIdeas();
    for (let i = 0; i < ROADMAP_IDEAS_PER_BROWSER_HOUR; i++)
      expect((await sendIdea(r.code, { title: `Idea ${i}` })).status).toBe(201);
    const limited = await sendIdea(r.code, { title: 'One more' });
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: 'roadmap_idea_limit' });
    expect((await sendIdea(r.code, { browser: 'another-browser-1' })).status).toBe(201);
  });

  it('takes ROADMAP_IDEAS_PER_HOUR ideas an hour from everyone, counting a fresh hour again', async () => {
    const r = await publishWithIdeas();
    const db = w.planEnv().PLAN_DB;
    const now = Date.now();
    for (let i = 0; i < ROADMAP_IDEAS_PER_HOUR; i++)
      await db
        .prepare('INSERT INTO roadmap_ideas (code, card_id, voter, created_at) VALUES (?, ?, ?, ?)')
        .bind(r.code, `c${i}`, `rv:${i}`, now)
        .run();
    const busy = await sendIdea(r.code);
    expect(busy.status).toBe(429);
    expect(await busy.json()).toEqual({ error: 'roadmap_ideas_busy' });
    await db
      .prepare('UPDATE roadmap_ideas SET created_at = ? WHERE code = ?')
      .bind(now - 2 * 3_600_000, r.code)
      .run();
    expect((await sendIdea(r.code)).status).toBe(201);
  });

  it('keys ideas apart from votes on the per-network limit', async () => {
    const r = await publishWithIdeas();
    const keys: string[] = [];
    Reflect.set(w.env, 'FORM_RATE_LIMITER', {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        return { success: true };
      },
    });
    await sendIdea(r.code);
    await get(r.code, `/ideas?browser=${BROWSER}`);
    expect(keys.map((k) => k.split(':')[0])).toEqual(['roadmap-idea', 'roadmap-read']);
  });
});

describe('Your Ideas', () => {
  it("lists this browser's ideas newest first, with where each is now", async () => {
    const r = await publishWithIdeas();
    const ids: string[] = [];
    for (const title of ['Shown one', 'Review one', 'Closed one', 'Deleted one']) {
      ids.push((await (await sendIdea(r.code, { title })).json<RoadmapIdeaResponse>()).id);
      // Apart in time, so newest first is well defined.
      await w
        .planEnv()
        .PLAN_DB.prepare('UPDATE roadmap_ideas SET created_at = created_at - ? WHERE card_id = ?')
        .bind(10_000 - ids.length, ids.at(-1)!)
        .run();
    }
    await sendIdea(r.code, { title: 'Someone else', browser: 'another-browser-1' });
    const [shown, , closed, deleted] = ids;
    const db = w.planEnv().PLAN_DB;
    const setStatus = (id: string, status: string) =>
      db
        .prepare('UPDATE items SET fields = json_set(fields, ?, ?) WHERE id = ?')
        .bind('$.status', status, id)
        .run();
    await setStatus(shown!, 'doing');
    await db
      .prepare('UPDATE items SET fields = json_set(fields, ?, json(?)) WHERE id = ?')
      .bind('$.archived', 'true', closed!)
      .run();
    await setStatus(deleted!, 'trash');
    const res = await get(r.code, `/ideas?browser=${BROWSER}`);
    expect(res.status).toBe(200);
    const body = await res.json<RoadmapMyIdeasResponse>();
    expect(body.ideas).toEqual([
      { id: ids[2], title: 'Closed one', state: 'closed' },
      { id: ids[1], title: 'Review one', state: 'review' },
      {
        id: shown,
        title: 'Shown one',
        state: 'shown',
        column: 'In Progress',
        color: null,
        votes: 1,
      },
    ]);
  });

  it('answers none for a browser with no ideas or no key', async () => {
    const r = await publishWithIdeas();
    await sendIdea(r.code);
    for (const q of ['?browser=another-browser-1', '', '?browser=x'])
      expect(await (await get(r.code, `/ideas${q}`)).json()).toEqual({ ideas: [] });
  });

  it('starts empty after Unpublish and publishing again', async () => {
    const r = await publishWithIdeas();
    await sendIdea(r.code);
    expect((await w.as('owner', 'DELETE', '/roadmaps/b1')).status).toBe(204);
    const rows = await w
      .planEnv()
      .PLAN_DB.prepare('SELECT COUNT(*) AS n FROM roadmap_ideas')
      .first<{ n: number }>();
    expect(rows?.n).toBe(0);
    const again = await publishWithIdeas();
    expect(await (await get(again.code, `/ideas?browser=${BROWSER}`)).json()).toEqual({
      ideas: [],
    });
  });
});

describe('roadmapPerson', () => {
  const at = (title: string) =>
    roadmapPerson({ code: 'lpr_abcdefghijklmnopqrstuv', settings: { title } as never }).name;
  it('says roadmap after a title that does not end with it, and never twice', () => {
    expect(at('Acme')).toBe('Acme roadmap');
    expect(at('Product Roadmap')).toBe('Product Roadmap');
    expect(at('Roadmapping')).toBe('Roadmapping roadmap');
  });
});
