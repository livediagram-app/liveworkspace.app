import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCountName, spendAskIn } from '@liveworkspace/ask/server';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import type { TextActionResponse } from '@livedocuments/api-schema';
import type { Env } from '../types';
import { handleTextActions, TEXT_ACTION_WORDS } from './text-actions';
import { makeTestRouteContext } from './test-route-context';

// Whose key applies: built-in AI unless a test says otherwise.
const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

// The index's grant on the document (ai-text-actions.md "Who may use it").
const granted = vi.hoisted(() => ({
  grant: { level: 'edit', tab: null, trashed: false } as Record<string, unknown> | null,
}));
vi.mock('./document-grant', () => ({
  resolveDocumentGrant: vi.fn(async (_ctx: unknown, itemId: string) =>
    granted.grant ? { item: itemId, owner: 'user_owner', team: null, ...granted.grant } : null,
  ),
}));

// docs/specs/007-editor/ai-text-actions.md: who may ask, the markup out and back, links kept, the retries, Ask's day
// and the credit once the words are in hand. No network: the model is a list of recorded answers.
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

type Who = 'account' | 'guest' | 'nobody';
const body = (over: Record<string, unknown> = {}) => ({
  documentId: 'doc_1',
  tabId: 't1',
  action: 'rewrite',
  blocks: [
    {
      spans: [
        { text: 'Our ' },
        { text: 'revenue', marks: ['bold'] },
        { text: ' grew, see ' },
        { text: 'the report', link: 'https://r.test/q3' },
      ],
    },
  ],
  ...over,
});
const call = (
  over: Record<string, unknown> = {},
  {
    who = 'account',
    path = '/api/text-actions',
    method = 'POST',
    extra = {},
  }: { who?: Who; path?: string; method?: string; extra?: Partial<Env> } = {},
) =>
  handleTextActions(
    makeTestRouteContext(method, path, {
      ...(who === 'account'
        ? { owner: 'user_a', accountUserId: 'user_a' }
        : who === 'guest'
          ? { owner: 'guest_1' }
          : {}),
      ...(method === 'POST' ? { body: body(over) } : {}),
      env: { ...env, ...extra },
    }),
  );
const today = () => new Date().toISOString().slice(0, 10);

describe('POST /api/text-actions', () => {
  it('sends the words as markup and answers the new words with their marks and links, counted once', async () => {
    replies = ['Our <b>revenue</b> rose; read <a1>the report</a1>.'];
    // In team_1 by the index's grant; the team the page names never picks the key.
    granted.grant = { ...granted.grant, team: 'team_1' };
    const res = await call({ teamId: 'team_9' });
    expect(res.status).toBe(200);
    expect(await res.json<TextActionResponse>()).toEqual({
      provider: 'built-in',
      model: expect.any(String),
      blocks: [
        {
          spans: [
            { text: 'Our ' },
            { text: 'revenue', marks: ['bold'] },
            { text: ' rose; read ' },
            { text: 'the report', link: 'https://r.test/q3' },
            { text: '.' },
          ],
        },
      ],
    });
    const sent = asked[0]!.messages.at(-1)!.content;
    expect(sent).toContain('<text>\nOur <b>revenue</b> grew, see <a1>the report</a1>\n</text>');
    // Never a link's address.
    expect(sent).not.toContain('r.test');
    expect(keyFor.mock.calls[0]![2]).toBe('team_1');
    expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 1 });
  });

  it('puts a lost link back over its words without asking again', async () => {
    replies = ['Our revenue rose. See the report.'];
    const res = await call();
    const answer = await res.json<TextActionResponse>();
    expect(answer.blocks[0]!.spans).toContainEqual({
      text: 'the report',
      link: 'https://r.test/q3',
    });
    expect(answer.blocks[0]!.spans).toContainEqual({ text: 'revenue', marks: ['bold'] });
    expect(asked).toHaveLength(1);
  });

  it('asks once more for a link it cannot put back, and refuses if still lost', async () => {
    replies = ['Les revenus ont augmenté.', 'Les revenus ont augmenté, voir <a1>le rapport</a1>.'];
    const ok = await call({ action: 'translate', language: 'fr' });
    expect(ok.status).toBe(200);
    expect(asked).toHaveLength(2);
    expect(asked[1]!.messages.at(-1)!.content).toContain('lost the link tags <a1>');
    replies = ['Les revenus.', 'Les revenus encore.'];
    const lost = await call({ action: 'translate', language: 'fr' });
    expect(lost.status).toBe(422);
    expect(await lost.json()).toEqual({
      error: 'text_action_links_lost',
      message: TEXT_ACTION_WORDS.linksLost,
    });
    expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 2 });
  });

  it('asks once more for an unreadable answer, and refuses a second', async () => {
    replies = ['<b> </b>', 'Revenue rose. <a1>the report</a1>'];
    expect((await call()).status).toBe(200);
    replies = ['```\n```', '<i> </i>'];
    const bad = await call();
    expect(bad.status).toBe(422);
    expect(await bad.json()).toMatchObject({ error: 'text_action_unreadable' });
  });

  it('asks a Shorten past its budget once more, keeping the shorter answer that keeps its links', async () => {
    const long = `${'very '.repeat(20)}long <a1>the report</a1>`;
    replies = [long, 'Short: <a1>the report</a1>'];
    const res = await call({ action: 'shorten' });
    expect(asked).toHaveLength(2);
    expect(asked[0]!.messages.at(-1)!.content).toContain('at most 20 characters');
    expect(asked[1]!.messages.at(-1)!.content).toContain('It must be at most 20');
    const answer = await res.json<TextActionResponse>();
    expect(answer.blocks[0]!.spans[0]!.text).toBe('Short: ');
    expect(answer.overBudget).toBeUndefined();
    // A second answer no shorter: the first kept, said to be over its budget.
    replies = [long, `${long} more`];
    const over = await (await call({ action: 'expand', maxChars: 20 })).json<TextActionResponse>();
    expect(over.overBudget).toBe(true);
  });

  it('keeps the first answer when asking again fails', async () => {
    replies = [`${'very '.repeat(20)}long <a1>the report</a1>`];
    const res = await call({ action: 'shorten' });
    expect(res.status).toBe(200);
    expect((await res.json<TextActionResponse>()).overBudget).toBe(true);
  });

  it('says a model failure in fixed words', async () => {
    const res = await call();
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: 'text_action_failed' });
  });

  it('a Participant may ask; a Viewer, a trashed document or another tab may not', async () => {
    granted.grant = { level: 'participate', tab: null, trashed: false };
    replies = ['Fine <a1>the report</a1>'];
    expect((await call()).status).toBe(200);
    for (const grant of [
      { level: 'view', tab: null, trashed: false },
      { level: 'edit', tab: null, trashed: true },
      { level: 'edit', tab: 't9', trashed: false },
      null,
    ]) {
      granted.grant = grant;
      const res = await call();
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: 'text_action_forbidden',
        message: TEXT_ACTION_WORDS.forbidden,
      });
    }
    expect(asked).toHaveLength(1);
  });

  it('a guest is told to sign in; nobody at all must sign in', async () => {
    const guest = await call({}, { who: 'guest' });
    expect(guest.status).toBe(403);
    expect(await guest.json()).toEqual({
      error: 'text_action_needs_account',
      message: TEXT_ACTION_WORDS.needsAccount,
    });
    expect((await call({}, { who: 'nobody' })).status).toBe(401);
  });

  it('refuses a body off the contract, another method and another path', async () => {
    const bad = await call({ action: 'summarise' });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: 'text_action_invalid' });
    expect((await call({}, { method: 'GET' })).status).toBe(405);
    expect((await call({}, { path: '/api/text-actions/x' })).status).toBe(404);
  });

  it("refuses past Ask's day, and where built-in AI is not set up", async () => {
    const none = await call({}, { extra: { AI: undefined } });
    expect(none.status).toBe(503);
    expect(await none.json()).toEqual({
      error: 'text_action_unavailable',
      message: TEXT_ACTION_WORDS.notSetUp,
    });
    stores.set(askCountName('user_a'), new Map([['ask-ai', { day: today(), count: 10_000 }]]));
    const capped = await call();
    expect(capped.status).toBe(429);
    expect(await capped.json()).toMatchObject({ error: 'text_action_built_in_limit' });
    expect(asked).toHaveLength(0);
  });

  it('with Pro on, spends 1 credit once the words are in hand, and refuses a used month', async () => {
    const service = fakeSubscription();
    const pro = {
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'app-key',
      SUBSCRIPTION_URL: 'https://subscription.test/ask',
      SUBSCRIPTION: service.fetcher,
    } as Partial<Env>;
    replies = ['<b> </b>', '<b> </b>'];
    expect((await call({}, { extra: pro })).status).toBe(422);
    expect(service.to('spend')).toHaveLength(0);
    replies = ['Fine <a1>the report</a1>'];
    expect((await call({}, { extra: pro })).status).toBe(200);
    expect(service.to('spend').map((s) => [s.owner, s.meter, s.amount])).toEqual([
      ['t:my_user_owner', 'aiCredits', 1],
    ]);
    service.spent.set('t:my_user_owner:aiCredits', 50);
    replies = ['Fine <a1>the report</a1>'];
    const used = await call({}, { extra: pro });
    expect(used.status).toBe(429);
    expect(await used.json()).toMatchObject({
      error: 'ai_credits_used',
      message: TEXT_ACTION_WORDS.used,
    });
  });
});
