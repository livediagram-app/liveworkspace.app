import { describe, expect, it, vi } from 'vitest';
import { loadMyIdeas, loadRoadmapCard, sendRoadmapIdea } from './roadmaps-public';

// The public roadmap's idea view, Suggest an Idea on the page and Your Ideas calls
// (docs/specs/026-plan/public-roadmap.md "The idea view", "Suggest an Idea on the page", "Your Ideas"): each answer
// the api gives read into what the page says.

const reply = (status: number, body?: unknown) =>
  vi.fn(
    async (_url: RequestInfo | URL, _init?: RequestInit) =>
      new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
const failing = vi.fn(async () => {
  throw new Error('offline');
});
const CODE = 'lpr_AbCdEfGhIjKlMnOpQrStUv';

describe('loadRoadmapCard', () => {
  it('asks for the one card with this browser, and reads its view', async () => {
    const view = {
      card: { id: 'c/1', title: 'A', votes: 0 },
      column: { name: 'Now', color: null },
    };
    const f = reply(200, view);
    expect(await loadRoadmapCard('p1', CODE, 'c/1', 'b 1', f)).toEqual({ kind: 'ok', view });
    expect(f.mock.calls[0]![0]).toMatch(/\/roadmaps\/p1\/lpr_[^/]+\/cards\/c%2F1\?browser=b%201$/);
  });
  it.each([
    [reply(404), 'gone'],
    [reply(500), 'error'],
    [failing, 'error'],
  ])('reads a refusal or a failure (%#)', async (f, kind) => {
    expect((await loadRoadmapCard('p1', CODE, 'c1', 'b', f as typeof fetch)).kind).toBe(kind);
  });
});

describe('sendRoadmapIdea', () => {
  it('sends the idea with the hidden field empty', async () => {
    const f = reply(201, { id: 'n1', title: 'Hi there', shown: true });
    const r = await sendRoadmapIdea(
      'p1',
      CODE,
      { title: 'Hi there', details: '', browser: 'b' },
      f,
    );
    expect(r).toEqual({ kind: 'ok', idea: { id: 'n1', title: 'Hi there', shown: true } });
    const init = f.mock.calls[0]![1]!;
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'Hi there',
      details: '',
      browser: 'b',
      website: '',
    });
  });
  it.each([
    [reply(400, { error: 'roadmap_idea_invalid' }), 'invalid'],
    [reply(413), 'invalid'],
    [reply(404, { error: 'roadmap_not_found' }), 'closed'],
    [reply(429, { error: 'roadmap_idea_limit' }), 'limit'],
    [reply(429, { error: 'rate_limited' }), 'limit'],
    [reply(429), 'limit'],
    [reply(429, { error: 'roadmap_ideas_busy' }), 'busy'],
    [reply(500), 'failed'],
    [failing, 'failed'],
  ])('reads each refusal (%#)', async (f, kind) => {
    const body = { title: 'Hi there', details: '', browser: 'b' };
    expect((await sendRoadmapIdea('p1', CODE, body, f as typeof fetch)).kind).toBe(kind);
  });
});

describe('loadMyIdeas', () => {
  it('reads this browser’s ideas, and null when they cannot be read', async () => {
    const ideas = [{ id: 'n1', title: 'Hi there', state: 'review' }];
    const f = reply(200, { ideas });
    expect(await loadMyIdeas('p1', CODE, 'b', f)).toEqual(ideas);
    expect(f.mock.calls[0]![0]).toMatch(/\/ideas\?browser=b$/);
    expect(await loadMyIdeas('p1', CODE, 'b', reply(500))).toBeNull();
    expect(await loadMyIdeas('p1', CODE, 'b', failing)).toBeNull();
  });
});
