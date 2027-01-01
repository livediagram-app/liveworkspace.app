import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY, type AskEvent } from '@liveworkspace/ask';
import { askCountName, spendAskIn } from '@liveworkspace/ask/server';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { UNCONFIRMED_SPACE } from '@liveworkspace/auth-client/ai-space';
import type { ItemNoun, RouteBindings, Bound, TestEnv } from './bindings';

export function describeAskRoute(
  f: ItemNoun &
    Pick<RouteBindings, 'makeTestRouteContext'> & {
      handleAsk: Bound<[ctx: unknown], Promise<Response>>;
      /** The space's AI key, as the product's mocked settings answer it. */
      keyFor: Mock<(...args: unknown[]) => Promise<unknown>>;
      /** What the product's mocked grant answers, and the items it was asked about. */
      granted: { level: string | null; team: string | null; asked: string[] };
      /** The item's word in the question the model is asked. */
      itemWord: string;
    },
): void {
  const { item, handleAsk, makeTestRouteContext, keyFor, granted, itemWord } = f;
  const store = f.store ?? item;
  const STORE = store.toUpperCase();

  // Ask AI's door in this app (liveworkspace/docs/specs/020-ask/ask.md "The route"): who may ask, that built-in AI
  // answers about a document through the app's own binding, and that its allowance is counted in the account's own room
  // instance. The route itself is tested where it lives (packages/ask). No network.
  const passages = [
    {
      id: 't1:a',
      tabId: 't1',
      tabName: 'First',
      elementId: 'a',
      kind: 'Shape',
      title: 'Payment',
      text: 'It waits.',
    },
  ];
  let stores: Map<string, Map<string, unknown>>;
  let asked: { messages: { role: string; content: string }[] }[];
  let env: TestEnv;
  beforeEach(() => {
    keyFor.mockReset();
    keyFor.mockResolvedValue(null);
    granted.level = 'edit';
    granted.team = 'team_1';
    granted.asked = [];
    vi.spyOn(console, 'info').mockImplementation(() => {});
    stores = new Map();
    asked = [];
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
          return { response: '<answer>It waits [1].</answer>' };
        },
      },
      [`${STORE}_ROOM`]: rooms,
    };
  });
  afterEach(() => vi.restoreAllMocks());

  type Who = 'account' | 'guest' | 'nobody';
  const ask = (who: Who = 'account', path = '/api/ask', method = 'POST') =>
    handleAsk(
      makeTestRouteContext(method, path, {
        ...(who === 'account'
          ? { owner: 'user_a', accountUserId: 'user_a' }
          : who === 'guest'
            ? { owner: 'guest_1' }
            : {}),
        ...(method === 'POST'
          ? { body: { question: 'What happens?', passages, itemId: 'item_1', teamId: 'team_9' } }
          : {}),
        env,
      }),
    );
  const lastEvent = async (res: Response): Promise<AskEvent> => {
    const lines = (await res.text()).split('\n').filter((line) => line.startsWith('data: '));
    return JSON.parse(lines.at(-1)!.slice(6)) as AskEvent;
  };

  describe('POST /api/ask', () => {
    it(`answers a signed-in person on built-in AI, about a ${item}, counting the account's allowance`, async () => {
      const res = await ask();
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toContain('text/event-stream');
      expect(await lastEvent(res)).toMatchObject({
        type: 'done',
        text: 'It waits [1].',
        provider: 'built-in',
        sources: [{ id: 't1:a', number: 1 }],
      });
      expect(asked[0]!.messages[0]!.content).toContain(`questions about one ${itemWord}`);
      // Asked of accounts for the space the item's grant names, never the team the page sent; counted in the account's own instance, and nowhere else.
      expect(granted.asked).toEqual(['item_1']);
      expect(keyFor.mock.calls[0]![2]).toBe('team_1');
      expect([...stores.keys()]).toEqual([askCountName('user_a')]);
      expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 1 });
    });

    it('refuses a guest and someone with no identity, asking and counting nothing', async () => {
      for (const who of ['guest', 'nobody'] as const) {
        const res = await ask(who);
        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error: 'ask_needs_account' });
      }
      expect(asked).toHaveLength(0);
      expect(stores.size).toBe(0);
    });

    it("refuses past the day's allowance", async () => {
      for (let n = 0; n < ASK_BUILT_IN_PER_PERSON_PER_DAY; n += 1)
        expect((await ask()).status).toBe(200);
      const capped = await ask();
      expect(capped.status).toBe(429);
      expect(await capped.json()).toMatchObject({ error: 'ask_built_in_limit' });
      expect(asked).toHaveLength(ASK_BUILT_IN_PER_PERSON_PER_DAY);
    });

    it('is one path and one verb', async () => {
      expect((await ask('account', '/api/ask/more')).status).toBe(404);
      expect((await ask('account', '/api/ask', 'GET')).status).toBe(405);
    });
  });

  // ai-keys.md "Which space: the item's, never the caller's".
  describe('the space whose key answers', () => {
    const spaceAsked = async (body: Record<string, unknown>) => {
      keyFor.mockClear();
      const res = await handleAsk(
        makeTestRouteContext('POST', '/api/ask', {
          owner: 'user_a',
          accountUserId: 'user_a',
          body: { question: 'What happens?', passages, ...body },
          env,
        }),
      );
      expect(res.status).toBe(200);
      await res.text();
      return keyFor.mock.calls[0]![2];
    };

    it("is another person's My Work for an item of theirs opened by a link, never the caller's own", async () => {
      granted.team = null;
      expect(await spaceAsked({ itemId: 'item_1' })).toBe('my_user_owner');
    });

    it('follows an item moved to another space', async () => {
      expect(await spaceAsked({ itemId: 'item_1', teamId: 'team_1' })).toBe('team_1');
      granted.team = 'team_2';
      expect(await spaceAsked({ itemId: 'item_1', teamId: 'team_1' })).toBe('team_2');
    });

    it('is none with no item, or one kept in the browser alone', async () => {
      expect(await spaceAsked({})).toBeNull();
      granted.level = null;
      expect(await spaceAsked({ itemId: 'item_1' })).toBeNull();
    });

    it('is unconfirmed when the page names a team and no grant confirms the item', async () => {
      granted.level = null;
      expect(await spaceAsked({ itemId: 'item_1', teamId: 'team_1' })).toBe(UNCONFIRMED_SPACE);
    });
  });

  describe('POST /api/ask on AI credits (020-ask "AI credits")', () => {
    const askAbout = (extra: Partial<TestEnv> = {}) =>
      handleAsk(
        makeTestRouteContext('POST', '/api/ask', {
          owner: 'user_a',
          accountUserId: 'user_a',
          body: { question: 'What happens?', passages, itemId: 'item_1' },
          env: { ...env, ...extra },
        }),
      );

    beforeEach(() => {
      granted.level = 'edit';
      granted.team = null;
      granted.asked = [];
    });

    it('with Pro off, reads the grant once, for the key, and asks no subscription service', async () => {
      const service = fakeSubscription();
      const res = await askAbout({ SUBSCRIPTION: service.fetcher, SUBSCRIPTION_KEY: 'app-key' });
      expect(res.status).toBe(200);
      expect(service.calls).toEqual([]);
      expect(granted.asked).toEqual(['item_1']);
    });

    it("with Pro on, lends an Editor and a Participant the owner's credit, a Viewer nothing", async () => {
      const service = fakeSubscription();
      const pro = {
        PRO_ENABLED: 'true',
        SUBSCRIPTION_KEY: 'app-key',
        SUBSCRIPTION_URL: 'https://subscription.test/ask',
        SUBSCRIPTION: service.fetcher,
      } as Partial<TestEnv>;
      for (const level of ['edit', 'participate', 'view']) {
        granted.level = level;
        const res = await askAbout(pro);
        expect(res.status).toBe(200);
        await res.text();
      }
      // Once for the key and once for who pays, each time.
      expect(granted.asked).toEqual(Array(6).fill('item_1'));
      expect(service.to('spend').map((spend) => [spend.owner, spend.meter, spend.amount])).toEqual([
        ['t:my_user_owner', 'aiCredits', 1],
        ['t:my_user_owner', 'aiCredits', 1],
        ['p:user_a', 'aiCredits', 1],
      ]);
      // The owner's month is used: the question is refused with whose it is, and the model is not asked.
      service.spent.set('t:my_user_owner:aiCredits', 50);
      granted.level = 'edit';
      const asksBefore = asked.length;
      const used = await askAbout(pro);
      expect(used.status).toBe(429);
      expect(await used.json()).toMatchObject({
        error: 'ai_credits_used',
        owner: 't:my_user_owner',
      });
      expect(asked).toHaveLength(asksBefore);
    });

    // Bring your own key: the space's key answers with the month's credits used up, and none is spent.
    it.each(['free', 'pro'] as const)(
      "on the space's own key, spends no credit on %s",
      async (tier) => {
        const service = fakeSubscription({ 't:team_1': tier });
        service.spent.set('t:team_1:aiCredits', 100_000);
        granted.team = 'team_1';
        keyFor.mockResolvedValue({
          status: 'key',
          source: 'team',
          provider: 'anthropic',
          model: 'claude-opus-5-5',
          key: 'sk-ant-test',
        });
        const sentTo: string[] = [];
        vi.stubGlobal('fetch', async (url: string) => {
          sentTo.push(new URL(url).host);
          const events = [
            { type: 'message_start', message: { model: 'claude-opus-5-5' } },
            { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
            {
              type: 'content_block_delta',
              index: 0,
              delta: { type: 'text_delta', text: '<answer>It waits [1].</answer>' },
            },
            { type: 'message_delta', delta: { stop_reason: 'end_turn' } },
            { type: 'message_stop' },
          ];
          return new Response(
            events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''),
          );
        });
        try {
          const res = await askAbout({
            PRO_ENABLED: 'true',
            SUBSCRIPTION_KEY: 'app-key',
            SUBSCRIPTION_URL: 'https://subscription.test/ask',
            SUBSCRIPTION: service.fetcher,
          });
          expect(res.status).toBe(200);
          expect(await lastEvent(res)).toMatchObject({ type: 'done', provider: 'anthropic' });
        } finally {
          vi.unstubAllGlobals();
        }
        expect(sentTo).toEqual(['api.anthropic.com']);
        expect(asked).toEqual([]);
        expect(service.to('spend')).toEqual([]);
      },
    );
  });
}
