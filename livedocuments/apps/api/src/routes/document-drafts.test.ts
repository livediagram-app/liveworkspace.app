import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCountName, spendAskIn } from '@liveworkspace/ask/server';
import type { DocumentDraftResponse, DraftOutline } from '@livedocuments/api-schema';
import type { Env } from '../types';
import { DOCUMENT_DRAFT_WORDS, handleDocumentDrafts, outlineOf } from './document-drafts';
import { makeTestRouteContext } from './test-route-context';

const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

const granted = vi.hoisted(() => ({
  grant: { level: 'edit', tab: null, trashed: false } as Record<string, unknown> | null,
}));
vi.mock('./document-grant', () => ({
  resolveDocumentGrant: vi.fn(async (_ctx: unknown, itemId: string) =>
    granted.grant ? { item: itemId, owner: 'user_owner', team: null, ...granted.grant } : null,
  ),
}));

// docs/specs/007-editor/describe-a-document.md "Which AI, and what it costs": one step a request, an Editor signed in,
// each step counted once on built-in AI, every refusal in fixed words. No network.
let replies: string[];
let asked: { messages: { role: string; content: string }[] }[];
let stores: Map<string, Map<string, unknown>>;
let env: Env;
beforeEach(() => {
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
  granted.grant = { level: 'edit', tab: null, trashed: false };
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  replies = [];
  asked = [];
  stores = new Map();
  const rooms = {
    idFromName: (name: string) => name,
    get: (name: string) => {
      const map = stores.get(name) ?? new Map<string, unknown>();
      stores.set(name, map);
      const storage = {
        get: async <T>(k: string) => map.get(k) as T | undefined,
        put: async <T>(k: string, v: T) => void map.set(k, v),
      };
      return { spendAsk: (day: string, cap: number) => spendAskIn(storage, day, cap) };
    },
  };
  env = {
    AI: {
      run: async (_model: string, input: { messages: { role: string; content: string }[] }) => {
        asked.push(input);
        const next = replies.shift();
        if (next === undefined) throw new Error('model down');
        return { response: next };
      },
    },
    DOCUMENT_ROOM: rooms,
  } as unknown as Env;
});
afterEach(() => vi.restoreAllMocks());

const OUTLINE: DraftOutline = {
  title: 'Team Offsite',
  summary: 'Two days away',
  style: 'workshop',
  rows: [
    { title: 'Team Offsite', points: ['Two days away'] },
    { title: 'The plan', points: ['Day one: strategy', 'Day two: workshops'] },
    { title: 'Thank you', points: [] },
  ],
};

type Who = 'account' | 'guest' | 'nobody';
const send = (
  body: Record<string, unknown>,
  {
    who = 'account',
    method = 'POST',
    path = '/api/document-drafts',
    extra = {},
    host,
  }: { who?: Who; method?: string; path?: string; extra?: Partial<Env>; host?: string } = {},
) => {
  const ctx = makeTestRouteContext(method, path, {
    ...(who === 'account'
      ? { owner: 'user_a', accountUserId: 'user_a' }
      : who === 'guest'
        ? { owner: 'guest_1' }
        : {}),
    ...(method === 'POST' ? { body: { documentId: 'doc_1', tabId: 't1', ...body } } : {}),
    env: { ...env, ...extra },
  });
  if (!host) return handleDocumentDrafts(ctx);
  const request = new Request(`http://${host}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentId: 'doc_1', tabId: 't1', ...body }),
  });
  return handleDocumentDrafts({ ...ctx, request });
};

const outlineReply = JSON.stringify({
  title: 'Team Offsite',
  summary: 'Two days away',
  style: 'workshop',
  rows: OUTLINE.rows,
});

describe('POST /api/document-drafts', () => {
  it('writes the outline in one ask, counted once on built-in AI', async () => {
    replies = [outlineReply];
    const res = await send({ step: 'outline', kind: 'slide', prompt: 'Our offsite', pages: 3 });
    expect(res.status).toBe(200);
    const answer = await res.json<DocumentDraftResponse>();
    expect(answer).toMatchObject({ provider: 'built-in', outline: OUTLINE });
    expect(asked).toHaveLength(1);
    expect(asked[0]!.messages.at(-1)!.content).toContain('Length: exactly 3 slides.');
    expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 1 });
  });

  it('writes one row again for Regenerate', async () => {
    replies = ['{"title":"The agenda","points":["Strategy","Workshops"]}'];
    const res = await send({
      step: 'row',
      kind: 'slide',
      prompt: 'Our offsite',
      outline: OUTLINE,
      index: 1,
      tone: 'bold',
      audience: 'The whole team',
    });
    expect(await res.json<DocumentDraftResponse>()).toMatchObject({
      row: { title: 'The agenda', points: ['Strategy', 'Workshops'] },
    });
    expect(asked[0]!.messages.at(-1)!.content).toContain('<- write this row again');
  });

  it('makes a slide of the outline on a layout not used yet, with its speaker notes', async () => {
    replies = [
      '{"category":"agenda"}',
      '{"layout":"agenda"}',
      '{"title":"The plan","body":["Strategy","Workshops"],"notes":"Two days, two halves."}',
    ];
    const res = await send({
      step: 'page',
      kind: 'slide',
      outline: OUTLINE,
      index: 1,
      used: ['slide-cover'],
      tone: 'friendly',
    });
    const answer = await res.json<DocumentDraftResponse>();
    expect(answer).toMatchObject({
      page: { draft: { kind: 'layout', layout: 'slide-agenda' }, notes: 'Two days, two halves.' },
    });
    // A category first, then the Agenda layouts alone (Work Tracker 1767).
    expect(asked[0]!.messages.at(-1)!.content).toContain('- agenda: Agenda.');
    const choose = asked[1]!.messages.at(-1)!.content;
    expect(choose).not.toContain('- slide-cover:');
    expect(choose).toContain('- slide-agenda:');
    expect(choose).toContain('Slide 2 of 3');
  });

  it('writes an article section in one ask, under its own heading', async () => {
    replies = ['{"markdown":"Day one is strategy. Day two is workshops."}'];
    const res = await send({ step: 'page', kind: 'article', outline: OUTLINE, index: 1 });
    expect((await res.json<{ page: unknown }>()).page).toEqual({
      draft: {
        kind: 'writing',
        markdown: '## The plan\n\nDay one is strategy. Day two is workshops.',
      },
    });
    expect(asked).toHaveLength(1);
  });

  it('tells a guest to sign in, and asks anyone else to', async () => {
    const guest = await send({ step: 'outline', kind: 'slide', prompt: 'x' }, { who: 'guest' });
    expect(guest.status).toBe(403);
    expect(await guest.json()).toMatchObject({
      error: 'page_draft_needs_account',
      message: DOCUMENT_DRAFT_WORDS.needsAccount,
    });
    const nobody = await send({ step: 'outline', kind: 'slide', prompt: 'x' }, { who: 'nobody' });
    expect(nobody.status).toBe(401);
    expect(asked).toHaveLength(0);
  });

  it('refuses a Viewer, or a document in the Trash, before any ask', async () => {
    granted.grant = { level: 'view', tab: null, trashed: false };
    const res = await send({ step: 'outline', kind: 'slide', prompt: 'x' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'page_draft_forbidden' });
    expect(asked).toHaveLength(0);
  });

  it.each([
    ['no step', { kind: 'slide', prompt: 'x' }],
    ['an unknown kind', { step: 'outline', kind: 'flashcard', prompt: 'x' }],
    ['no words', { step: 'outline', kind: 'slide', prompt: '  ' }],
    ['too many words', { step: 'outline', kind: 'slide', prompt: 'x'.repeat(20_001) }],
    ['too few pages', { step: 'outline', kind: 'slide', prompt: 'x', pages: 1 }],
    ['too many pages', { step: 'outline', kind: 'slide', prompt: 'x', pages: 21 }],
    ['an unknown tone', { step: 'outline', kind: 'slide', prompt: 'x', tone: 'sarcastic' }],
    [
      'an audience too long',
      { step: 'outline', kind: 'slide', prompt: 'x', audience: 'a'.repeat(121) },
    ],
    ['a row with no outline', { step: 'row', kind: 'slide', prompt: 'x', index: 0 }],
    [
      'a row past the outline',
      { step: 'row', kind: 'slide', prompt: 'x', outline: OUTLINE, index: 3 },
    ],
    ['a page with no index', { step: 'page', kind: 'slide', outline: OUTLINE }],
    [
      'a page with used not a list',
      { step: 'page', kind: 'slide', outline: OUTLINE, index: 0, used: 'x' },
    ],
    [
      'a page with a bad tone',
      { step: 'page', kind: 'slide', outline: OUTLINE, index: 0, tone: 'x' },
    ],
  ])('refuses %s in fixed words', async (_why, body) => {
    const res = await send(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: 'page_draft_invalid',
      message: DOCUMENT_DRAFT_WORDS.invalid,
    });
  });

  it('says what to do when the words describe no document', async () => {
    replies = ['{"title":null}'];
    const res = await send({ step: 'outline', kind: 'infographic', prompt: 'hello' });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      error: 'page_draft_off_topic',
      message: DOCUMENT_DRAFT_WORDS.offTopic('infographic'),
    });
  });

  it('answers a reply it cannot read, for the outline, a row or a page', async () => {
    replies = ['not json'];
    expect((await send({ step: 'outline', kind: 'slide', prompt: 'x' })).status).toBe(422);
    replies = ['not json'];
    const row = await send({ step: 'row', kind: 'slide', prompt: 'x', outline: OUTLINE, index: 0 });
    expect(await row.json()).toMatchObject({ error: 'page_draft_unreadable' });
    replies = ['{"category":"agenda"}', '{"layout":"agenda"}', 'not json'];
    expect((await send({ step: 'page', kind: 'slide', outline: OUTLINE, index: 0 })).status).toBe(
      422,
    );
    replies = ['{"category":null}'];
    expect((await send({ step: 'page', kind: 'slide', outline: OUTLINE, index: 0 })).status).toBe(
      422,
    );
  });

  it('passes on the model failing, for each step', async () => {
    for (const body of [
      { step: 'outline', kind: 'slide', prompt: 'x' },
      { step: 'row', kind: 'slide', prompt: 'x', outline: OUTLINE, index: 0 },
      { step: 'page', kind: 'slide', outline: OUTLINE, index: 0 },
    ]) {
      replies = [];
      const res = await send(body);
      expect(res.status).toBeGreaterThanOrEqual(500);
    }
  });

  it('answers from the recorded replies on a local Worker with DRAFTS_RECORDED, asking no model', async () => {
    const res = await send(
      { step: 'outline', kind: 'slide', prompt: 'Anything at all' },
      { extra: { DRAFTS_RECORDED: '1' }, host: 'localhost:3701' },
    );
    const answer = await res.json<{ outline: DraftOutline; provider: string }>();
    expect(answer.provider).toBe('recorded');
    expect(answer.outline.rows).toHaveLength(10);
    expect(asked).toHaveLength(0);
    const page = await send(
      { step: 'page', kind: 'slide', outline: answer.outline, index: 0 },
      { extra: { DRAFTS_RECORDED: '1' }, host: '127.0.0.1:3701' },
    );
    expect((await page.json<{ page: { draft: unknown } }>()).page.draft).toMatchObject({
      layout: 'slide-cover',
    });
  });

  it('asks the real model when DRAFTS_RECORDED is set on a Worker not on this machine', async () => {
    replies = [outlineReply];
    const res = await send(
      { step: 'outline', kind: 'slide', prompt: 'x' },
      { extra: { DRAFTS_RECORDED: '1' } },
    );
    expect((await res.json<DocumentDraftResponse>()).provider).toBe('built-in');
    expect(asked).toHaveLength(1);
  });

  it('answers only POST on its own path', async () => {
    expect((await send({}, { method: 'GET' })).status).toBe(405);
    expect((await send({}, { path: '/api/document-drafts/x' })).status).toBe(404);
  });
});

describe('outlineOf', () => {
  it('keeps an outline the editor sends back whose every text is within its cap', () => {
    expect(outlineOf(OUTLINE)).toEqual(OUTLINE);
    expect(outlineOf({ ...OUTLINE, summary: undefined })).toEqual({ ...OUTLINE, summary: '' });
  });

  it.each([
    ['not an object', 'x'],
    ['no rows', { ...OUTLINE, rows: [] }],
    ['too many rows', { ...OUTLINE, rows: Array.from({ length: 21 }, () => OUTLINE.rows[0]) }],
    ['a row not an object', { ...OUTLINE, rows: ['x'] }],
    ['a title too long', { ...OUTLINE, title: 't'.repeat(121) }],
    ['too many points', { ...OUTLINE, rows: [{ title: 'x', points: Array(7).fill('p') }] }],
    ['a point not text', { ...OUTLINE, rows: [{ title: 'x', points: [3] }] }],
    ['no style', { ...OUTLINE, style: 4 }],
  ])('refuses one with %s', (_why, v) => {
    expect(outlineOf(v)).toBeNull();
  });
});
