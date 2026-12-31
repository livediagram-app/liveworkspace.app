import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_KEY_TIMEOUT_MS, aiKeyFor, aiOffFor, personAiKey, teamAiOffFor } from './ai-key';
import { UNCONFIRMED_SPACE } from './ai-space';
import type { ClientCredentials } from './oauth';

const KEY = 'sk-ant-api03-planted-secret-key-4f2a';

function credentials(
  respond: (request: { url: string; init: RequestInit }) => Promise<Response> | Response,
) {
  const sent: { url: string; init: RequestInit }[] = [];
  const creds: ClientCredentials = {
    accountsUrl: 'https://www.liveworkspace.app',
    clientId: 'liveknowledge',
    clientSecret: 'client-secret',
    accounts: {
      fetch: async (input, init) => {
        const request = { url: String(input), init: init ?? {} };
        sent.push(request);
        return respond(request);
      },
    },
  };
  return { creds, sent };
}

afterEach(() => vi.useRealTimers());

describe("asking accounts for the person's AI key", () => {
  it('goes over the binding with the client credentials and the person’s own token, and reads the answer', async () => {
    const { creds, sent } = credentials(() =>
      Response.json({ source: 'team', provider: 'openai', model: 'gpt-6-luna', key: KEY }),
    );
    expect(
      await aiKeyFor(creds, { accessToken: 'jwt-ada', spaceId: 'team_1', want: 'key' }),
    ).toEqual({
      status: 'key',
      source: 'team',
      provider: 'openai',
      model: 'gpt-6-luna',
      key: KEY,
    });
    expect(sent[0]!.url).toBe('https://www.liveworkspace.app/internal/ai-key');
    expect(sent[0]!.init.method).toBe('POST');
    expect((sent[0]!.init.headers as Record<string, string>).authorization).toBe(
      `Basic ${btoa('liveknowledge:client-secret')}`,
    );
    expect(JSON.parse(sent[0]!.init.body as string)).toEqual({
      token: 'jwt-ada',
      teamId: 'team_1',
      want: 'key',
    });

    const which = credentials(() =>
      Response.json({ source: 'team', provider: 'anthropic', model: 'claude-fable-5-2' }),
    );
    expect(
      await aiKeyFor(which.creds, { accessToken: 'jwt-ada', spaceId: null, want: 'which' }),
    ).toEqual({
      status: 'key',
      source: 'team',
      provider: 'anthropic',
      model: 'claude-fable-5-2',
    });
    expect(JSON.parse(which.sent[0]!.init.body as string)).toEqual({
      token: 'jwt-ada',
      want: 'which',
    });
  });

  it('says none, unreadable or unavailable, and never throws', async () => {
    const cases: [() => Response | Promise<Response>, string][] = [
      [() => Response.json({ source: null }), 'none'],
      // No AI: the person turned every AI feature off.
      [() => Response.json({ error: 'ai_off' }, { status: 403 }), 'off'],
      [() => Response.json({ error: 'forbidden' }, { status: 403 }), 'unavailable'],
      [
        () => Response.json({ error: 'ai_key_unreadable', source: 'team' }, { status: 409 }),
        'unreadable',
      ],
      [
        () => Response.json({ error: 'ai_key_unreadable', source: 'nobody' }, { status: 409 }),
        'unavailable',
      ],
      // A deployment that keeps no keys: none applies, so built-in AI answers.
      [() => Response.json({ error: 'ai_keys_unavailable' }, { status: 503 }), 'none'],
      [() => Response.json({ error: 'overloaded' }, { status: 503 }), 'unavailable'],
      [() => Response.json({ error: 'rate_limited' }, { status: 429 }), 'unavailable'],
      [() => Response.json({ error: 'invalid_token' }, { status: 401 }), 'unavailable'],
      [() => new Response('Not found', { status: 404 }), 'unavailable'],
      [() => Response.json({ source: 'elsewhere', provider: 'openai', model: 'm' }), 'unavailable'],
      [() => Response.json({ source: 'team', provider: 'gemini', model: 'm' }), 'unavailable'],
      [() => Response.json({ source: 'team', provider: 'openai', model: 7 }), 'unavailable'],
      [() => Response.json({ source: 'team', provider: 'openai', model: 'm' }), 'unavailable'],
      [
        () => Response.json({ source: 'team', provider: 'openai', model: 'm', key: '' }),
        'unavailable',
      ],
      [() => Promise.reject(new Error('binding down')), 'unavailable'],
    ];
    for (const [respond, status] of cases) {
      const { creds } = credentials(respond);
      expect(
        await aiKeyFor(creds, { accessToken: 'jwt-ada', spaceId: 'team_1', want: 'key' }),
      ).toMatchObject({
        status,
      });
    }
  });

  // An accounts Worker from before keys belonged to spaces names the person's own key, whatever space it was asked about.
  it('never uses or complains of a person’s own key an older accounts names: built-in AI answers', async () => {
    const older = [
      () => Response.json({ source: 'account', provider: 'anthropic', model: 'm', key: KEY }),
      () => Response.json({ error: 'ai_key_unreadable', source: 'account' }, { status: 409 }),
    ];
    for (const respond of older)
      for (const want of ['key', 'which'] as const) {
        const { creds } = credentials(respond);
        expect(
          await aiKeyFor(creds, { accessToken: 'jwt-ada', spaceId: 'my_user_ada', want }),
        ).toEqual({ status: 'none' });
      }
  });

  it('never leaves the binding, and needs a token', async () => {
    const global = vi.spyOn(globalThis, 'fetch');
    const { creds, sent } = credentials(() => Response.json({ source: null }));
    expect(
      await aiKeyFor(
        { ...creds, accounts: undefined },
        { accessToken: 'jwt-ada', spaceId: 'team_1', want: 'key' },
      ),
    ).toEqual({
      status: 'unavailable',
    });
    expect(await aiKeyFor(creds, { accessToken: '', spaceId: 'team_1', want: 'key' })).toEqual({
      status: 'unavailable',
    });
    expect(sent).toEqual([]);
    expect(global).not.toHaveBeenCalled();
    global.mockRestore();
  });

  it('gives up at its deadline', async () => {
    vi.useFakeTimers();
    const { creds } = credentials(
      ({ init }) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
        }),
    );
    const pending = aiKeyFor(creds, { accessToken: 'jwt-ada', spaceId: 'team_1', want: 'key' });
    await vi.advanceTimersByTimeAsync(AI_KEY_TIMEOUT_MS);
    expect(await pending).toEqual({ status: 'unavailable' });
  });
});

describe('asking for the key of the person a request is from', () => {
  const answer = { status: 'none' } as const;
  it('asks for a signed-in person in person, with their bearer and the item’s space', async () => {
    const door = vi.fn(async () => answer);
    const { creds } = credentials(() => Response.json({ source: null }));
    expect(
      await personAiKey(creds, { accountUserId: 'user_ada', bearer: 'jwt-ada' }, 'team_1', door),
    ).toBe(answer);
    expect(door).toHaveBeenCalledWith(creds, {
      accessToken: 'jwt-ada',
      spaceId: 'team_1',
      want: 'key',
    });
    await personAiKey(creds, { accountUserId: 'user_ada', bearer: 'jwt-ada' }, null, door);
    expect(door).toHaveBeenLastCalledWith(creds, {
      accessToken: 'jwt-ada',
      spaceId: null,
      want: 'key',
    });
  });

  it('refuses a person where the page names a team and the index confirms no item, asking nothing', async () => {
    const door = vi.fn(async () => answer);
    const { creds } = credentials(() => Response.json({ source: null }));
    const person = { accountUserId: 'user_ada', bearer: 'jwt-ada' };
    expect(await personAiKey(creds, person, UNCONFIRMED_SPACE, door)).toEqual({
      status: 'unavailable',
    });
    expect(door).not.toHaveBeenCalled();
    // Self-hosted: no accounts, no spaces, built-in AI.
    expect(await personAiKey(null, person, UNCONFIRMED_SPACE, door)).toBeNull();
  });

  it('asks nothing for a guest, or with no accounts to ask', async () => {
    const door = vi.fn(async () => answer);
    const offDoor = vi.fn(async () => 'on' as const);
    const { creds } = credentials(() => Response.json({ source: null }));
    const person = { accountUserId: 'user_ada', bearer: 'jwt-ada' };
    for (const [c, caller] of [
      [null, person],
      [creds, { ...person, accountUserId: null }],
    ] as const)
      expect(await personAiKey(c, caller, 'team_1', door, offDoor)).toBeNull();
    expect(door).not.toHaveBeenCalled();
    expect(offDoor).not.toHaveBeenCalled();
    // The real door, with no binding: unavailable, never a throw.
    expect(await personAiKey({ ...creds, accounts: undefined }, person, null)).toEqual({
      status: 'unavailable',
    });
  });
});

describe('No AI for an account served without its own token', () => {
  const person = { accountUserId: 'user_ada', bearer: 'jwt-ada' };
  const callers = [
    { ...person, token: { id: 'tok' } },
    { ...person, workbench: { sessionId: 's' } },
    { ...person, bearer: null },
  ];

  it('runs on built-in AI unless the account has No AI on, and refuses when accounts cannot say', async () => {
    const door = vi.fn(async () => ({ status: 'none' }) as const);
    const { creds } = credentials(() => Response.json({ source: null }));
    for (const caller of callers) {
      expect(await personAiKey(creds, caller, null, door, async () => 'on')).toBeNull();
      expect(await personAiKey(creds, caller, null, door, async () => 'off')).toEqual({
        status: 'off',
      });
      expect(await personAiKey(creds, caller, null, door, async () => 'unavailable')).toEqual({
        status: 'unavailable',
      });
    }
    // Never the key door: such a caller has no key to use.
    expect(door).not.toHaveBeenCalled();
  });

  it('asks accounts by the verified id, with the client credentials, and never throws', async () => {
    const sent: { url: string; init?: RequestInit }[] = [];
    const creds: ClientCredentials = {
      accountsUrl: 'https://www.liveworkspace.app',
      clientId: 'liveknowledge',
      clientSecret: 'client-secret',
    };
    const answering = (response: () => Response | Promise<Response>) =>
      (async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({ url: String(input), init });
        return response();
      }) as typeof fetch;
    expect(
      await aiOffFor(
        creds,
        'user_ada',
        answering(() => Response.json({ off: true })),
      ),
    ).toBe('off');
    expect(sent[0]!.url).toBe('https://www.liveworkspace.app/api/account/internal/ai-off');
    expect(JSON.parse(sent[0]!.init!.body as string)).toEqual({ owner: 'user_ada' });
    expect(
      await aiOffFor(
        creds,
        'user_ada',
        answering(() => Response.json({ off: false })),
      ),
    ).toBe('on');
    for (const response of [
      () => Response.json({ off: 'yes' }),
      () => Response.json({ error: 'invalid_owner' }, { status: 400 }),
      () => new Response('not json'),
      () => Promise.reject(new Error('down')),
    ])
      expect(await aiOffFor(creds, 'user_ada', answering(response))).toBe('unavailable');
  });

  it('asks a team alone for a run no person is behind, and never throws', async () => {
    const sent: { url: string; init?: RequestInit }[] = [];
    const creds: ClientCredentials = {
      accountsUrl: 'https://www.liveworkspace.app',
      clientId: 'liveknowledge',
      clientSecret: 'client-secret',
    };
    const answering = (response: () => Response | Promise<Response>) =>
      (async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({ url: String(input), init });
        return response();
      }) as typeof fetch;
    expect(
      await teamAiOffFor(
        creds,
        'team_1',
        answering(() => Response.json({ off: true, by: 'organisation' })),
      ),
    ).toBe('off');
    expect(sent[0]!.url).toBe('https://www.liveworkspace.app/api/account/internal/ai-off');
    expect(JSON.parse(sent[0]!.init!.body as string)).toEqual({ teamId: 'team_1' });
    expect(
      await teamAiOffFor(
        creds,
        'team_1',
        answering(() => Response.json({ off: false, by: null })),
      ),
    ).toBe('on');
    expect(
      await teamAiOffFor(
        creds,
        'team_1',
        answering(() => Promise.reject(new Error('down'))),
      ),
    ).toBe('unavailable');
  });
});
