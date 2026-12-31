import { UNCONFIRMED_SPACE } from '@liveworkspace/auth-client/ai-space';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CROP_MAX_BYTES, READ_MAX_CROPS_PER_REQUEST, type NoteText } from '@livediagram/api-schema';
import { BUILT_IN_VISION_MODEL, type KeyAnswer } from '@liveworkspace/ai';
import { answerEvents, errorResponse, fakeFetch, streamResponse } from '@liveworkspace/ai/testing';
import { handleAiReadNotes } from './ai-read-notes';
import type { RouteContext } from './context';
import type { Env } from '../types';
import { testPersonStores } from '../test-person-store';

// Reading sticky crops (docs/specs/021-event-storming/event-storming.md Phase 8). Three things are pinned: the shared
// gate still guards this route (it is the operator's model budget either way),
// what counts as a crop, and that EVERY crop that went out gets an answer back
// — whatever the provider did or did not say.

// Whose key reads the notes (note-reader.md "On your own key"): none unless a test says so.
const keyFor = vi.hoisted(() => vi.fn(async (): Promise<unknown> => null));
// The index's grant on the diagram the notes are read into.
const grantNow = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./document-grant', () => ({ resolveDocumentGrant: vi.fn(async () => grantNow.value) }));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

const TINY_JPEG = 'data:image/jpeg;base64,AAAA';

// Built-in AI, standing in: what it answers, and what it was asked.
let run: ReturnType<typeof vi.fn<(model: string, input: object) => Promise<unknown>>>;
const says = (text: string) => vi.fn(async () => ({ response: text })) as typeof run;
const builtInSays = (body: unknown) => says(JSON.stringify(body));
const AI = { run: (model: string, input: object) => run(model, input) } as unknown as Env['AI'];

const originalFetch = globalThis.fetch;
beforeEach(() => {
  run = builtInSays({ texts: [] });
  // Only a key's provider is reached over the network: a built-in read never is.
  globalThis.fetch = vi.fn(async () => {
    throw new Error('no network');
  });
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

function makeCtx(
  opts: {
    env?: Partial<Env>;
    origin?: string | null;
    accountUserId?: string | null;
    owner?: string | null;
    method?: string;
    body?: unknown;
    rawBody?: string;
  } = {},
): RouteContext {
  const headers = new Headers();
  if (opts.origin) headers.set('Origin', opts.origin);
  const request = new Request('https://api.example.com/api/ai/read-notes', {
    method: opts.method ?? 'POST',
    headers,
    ...(opts.method === 'GET'
      ? {}
      : {
          body:
            opts.rawBody ?? JSON.stringify(opts.body ?? { crops: [{ id: 1, image: TINY_JPEG }] }),
        }),
  });
  return {
    request,
    env: { AI, ...opts.env } as Env,
    url: new URL(request.url),
    segments: ['api', 'ai', 'read-notes'],
    accountUserId: opts.accountUserId ?? null,
    verifiedUserId: opts.accountUserId ?? null,
    accountEmail: null,
    resolveOwner: () => (opts.owner === null ? null : (opts.owner ?? 'owner-anon')),
  };
}

const answer = async (res: Response) => await res.json<{ texts: NoteText[] }>();

describe('the shared gate still guards this route', () => {
  it('503 without the AI binding', async () => {
    const res = await handleAiReadNotes(makeCtx({ env: { AI: undefined } }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'ai_not_configured' });
  });

  it('403 from an origin the deployment does not serve', async () => {
    const res = await handleAiReadNotes(
      makeCtx({
        env: {
          AI_ALLOWED_ORIGINS: 'https://www.livediagram.app',
        },
        origin: 'https://evil.example',
      }),
    );
    expect(res.status).toBe(403);
  });

  it('401 on the guest path when the deployment is sign-in-only', async () => {
    const res = await handleAiReadNotes(makeCtx({ env: { AI_REQUIRE_SIGN_IN: 'true' } }));
    expect(res.status).toBe(401);
  });

  it('refuses a caller with no identity at all', async () => {
    expect((await handleAiReadNotes(makeCtx({ owner: null }))).status).toBe(400);
  });

  it('405 on anything but POST', async () => {
    expect((await handleAiReadNotes(makeCtx({ method: 'GET' }))).status).toBe(405);
  });

  it('429 when the caller is over the rate limit', async () => {
    const res = await handleAiReadNotes(
      makeCtx({
        env: { AI_RATE_LIMITER: { limit: async () => ({ success: false }) } },
      }),
    );
    expect(res.status).toBe(429);
  });

  it('reaches the model when the rate limiter admits the caller', async () => {
    run = builtInSays({ texts: [] });
    const res = await handleAiReadNotes(
      makeCtx({
        env: { AI_RATE_LIMITER: { limit: async () => ({ success: true }) } },
      }),
    );
    expect(res.status).toBe(200);
  });

  it('answers 429 ai_quota once the deployment has spent its daily cap, without calling the model', async () => {
    const env = { PERSON_STORE: testPersonStores(), AI_DAILY_CAP: '1' };
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(200);
    run = builtInSays({ texts: [] });
    const res = await handleAiReadNotes(makeCtx({ env, owner: 'someone-else' }));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'ai_quota' });
    expect(run).not.toHaveBeenCalled();
  });

  it('never counts a caller the rate limiter refused against the daily cap', async () => {
    const env = { PERSON_STORE: testPersonStores(), AI_DAILY_CAP: '1' };
    const refused = { AI_RATE_LIMITER: { limit: async () => ({ success: false }) } };
    expect((await handleAiReadNotes(makeCtx({ env: { ...env, ...refused } }))).status).toBe(429);
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(200);
  });

  it('never calls the model when the gate refuses', async () => {
    await handleAiReadNotes(makeCtx({ owner: null }));
    expect(run).not.toHaveBeenCalled();
  });

  it('never counts a body with no good crops against the daily cap', async () => {
    const env = { PERSON_STORE: testPersonStores(), AI_DAILY_CAP: '1' };
    expect((await handleAiReadNotes(makeCtx({ env, body: { crops: [] } }))).status).toBe(400);
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(200);
  });
});

describe('what counts as a crop', () => {
  const bad = async (body: unknown) => (await handleAiReadNotes(makeCtx({ body }))).status;

  it('400 on a body that is not JSON', async () => {
    expect((await handleAiReadNotes(makeCtx({ rawBody: 'not json' }))).status).toBe(400);
  });

  it('400 with no crops at all', async () => {
    expect(await bad({})).toBe(400);
    expect(await bad({ crops: [] })).toBe(400);
  });

  it('400 when a crop has no integer id — the answer could not be matched back', async () => {
    expect(await bad({ crops: [{ id: 'one', image: TINY_JPEG }] })).toBe(400);
    expect(await bad({ crops: [{ id: 1.5, image: TINY_JPEG }] })).toBe(400);
  });

  it('400 on something that is not a data URL', async () => {
    expect(await bad({ crops: [{ id: 1, image: 'https://example.com/a.jpg' }] })).toBe(400);
  });

  it('400 on a GIF and on SVG', async () => {
    expect(await bad({ crops: [{ id: 1, image: 'data:image/gif;base64,AAAA' }] })).toBe(400);
    expect(await bad({ crops: [{ id: 1, image: 'data:image/svg+xml;base64,AAAA' }] })).toBe(400);
  });

  it('400 on more crops than a batch may hold', async () => {
    const crops = Array.from({ length: READ_MAX_CROPS_PER_REQUEST + 1 }, (_, i) => ({
      id: i,
      image: TINY_JPEG,
    }));
    expect(await bad({ crops })).toBe(400);
  });

  it('413 when a crop is over the cap', async () => {
    const big = `data:image/png;base64,${'A'.repeat(CROP_MAX_BYTES * 2)}`;
    const res = await handleAiReadNotes(makeCtx({ body: { crops: [{ id: 1, image: big }] } }));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'crops_too_large' });
  });

  it('accepts jpeg, png and webp', async () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      const res = await handleAiReadNotes(
        makeCtx({ body: { crops: [{ id: 1, image: `data:${type};base64,AAAA` }] } }),
      );
      expect(res.status, type).toBe(200);
    }
  });
});

describe('when built-in AI answers', () => {
  it('returns the words it read', async () => {
    run = builtInSays({
      texts: [{ id: 1, text: 'Order placed', legible: true }],
    });
    const res = await handleAiReadNotes(makeCtx());
    expect(res.status).toBe(200);
    expect(await answer(res)).toEqual({ texts: [{ id: 1, text: 'Order placed', legible: true }] });
  });

  it('gives every crop an answer, even one the model skipped', async () => {
    run = builtInSays({ texts: [{ id: 2, text: 'Read', legible: true }] });
    const res = await handleAiReadNotes(
      makeCtx({
        body: {
          crops: [
            { id: 1, image: TINY_JPEG },
            { id: 2, image: TINY_JPEG },
          ],
        },
      }),
    );
    // The paper WAS there for crop 1, so it still becomes a note — empty.
    expect((await answer(res)).texts).toEqual([
      { id: 1, text: '', legible: false },
      { id: 2, text: 'Read', legible: true },
    ]);
  });

  it('drops an id nobody asked about', async () => {
    run = builtInSays({
      texts: [
        { id: 1, text: 'Mine', legible: true },
        { id: 99, text: 'Invented', legible: true },
      ],
    });
    const out = await answer(await handleAiReadNotes(makeCtx()));
    expect(out.texts.map((t) => t.id)).toEqual([1]);
  });

  it('does not believe "legible" when nothing came with it', async () => {
    run = builtInSays({ texts: [{ id: 1, text: '   ', legible: true }] });
    expect((await answer(await handleAiReadNotes(makeCtx()))).texts[0]).toEqual({
      id: 1,
      text: '',
      legible: false,
    });
  });

  it('caps a text that ran away', async () => {
    run = builtInSays({ texts: [{ id: 1, text: 'x'.repeat(5000), legible: true }] });
    expect((await answer(await handleAiReadNotes(makeCtx()))).texts[0]!.text.length).toBe(200);
  });

  it('asks once more when a read fails or cannot be read, then answers 502', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const good = { response: JSON.stringify({ texts: [{ id: 1, text: 'Paid', legible: true }] }) };
    run = says('not json').mockResolvedValueOnce({ response: 'nope' }).mockResolvedValueOnce(good);
    expect((await answer(await handleAiReadNotes(makeCtx()))).texts[0]!.text).toBe('Paid');
    run = says('').mockRejectedValueOnce(new Error('busy')).mockResolvedValueOnce(good);
    expect((await handleAiReadNotes(makeCtx())).status).toBe(200);

    for (const failing of [
      says('not json'),
      vi.fn(async () => Promise.reject(new Error('busy'))),
    ]) {
      run = failing;
      const res = await handleAiReadNotes(makeCtx());
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'ai_error' });
      expect(run).toHaveBeenCalledTimes(2);
    }
  });

  it('spends one of the day’s requests however often it asks', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const env = { PERSON_STORE: testPersonStores(), AI_DAILY_CAP: '2' };
    run = says('not json');
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(502);
    run = builtInSays({ texts: [] });
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(200);
    expect((await handleAiReadNotes(makeCtx({ env }))).status).toBe(429);
  });

  it('recovers JSON that arrived fenced or wrapped in words', async () => {
    const valid = { texts: [{ id: 1, text: 'Order placed', legible: true }] };
    const fenced = `\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``;
    for (const text of [fenced, `Here you go:\n${fenced}`]) {
      run = says(text);
      expect((await answer(await handleAiReadNotes(makeCtx()))).texts).toEqual(valid.texts);
    }
  });
});

describe('what leaves this worker', () => {
  it('asks the platform’s picture model, the crops labelled by id and the answer’s shape said', async () => {
    run = builtInSays({ texts: [{ id: 7, text: 'Order placed', legible: true }] });
    await handleAiReadNotes(makeCtx({ body: { crops: [{ id: 7, image: TINY_JPEG }] } }));
    const [model, input] = run.mock.calls[0]!;
    expect(model).toBe(BUILT_IN_VISION_MODEL);
    const { messages } = input as { messages: { content: unknown }[] };
    expect(messages[0]!.content).toContain('VERBATIM');
    expect(messages[0]!.content).toContain('"legible"');
    expect(messages[1]!.content).toEqual([
      { type: 'text', text: 'Read these 1 sticky notes.' },
      { type: 'text', text: 'Crop 7:' },
      { type: 'image_url', image_url: { url: TINY_JPEG } },
    ]);
  });
});

// What the reader transcribed is the author's handwriting: the log carries
// codes and lengths, never the crops, the model's reply or its error.
describe('the log never carries content', () => {
  const SECRET = 'Dear Margaret the rent is overdue';

  it('whether a read works, cannot be read or fails', async () => {
    const lines: string[] = [];
    const keep = (...a: unknown[]) => void lines.push(a.map(String).join(' '));
    vi.spyOn(console, 'info').mockImplementation(keep);
    vi.spyOn(console, 'error').mockImplementation(keep);
    run = builtInSays({ texts: [{ id: 1, text: SECRET, legible: true }] });
    await handleAiReadNotes(makeCtx());
    run = says(`not json ${SECRET}`);
    await handleAiReadNotes(makeCtx());
    run = vi.fn(async () => Promise.reject(new Error(SECRET))) as typeof run;
    await handleAiReadNotes(makeCtx());
    const out = lines.join('\n');
    expect(out).toContain('ok provider=built-in crops=1 legible=1');
    expect(out).toContain(
      `unparseable content: provider=built-in crops=1 length=${SECRET.length + 9}`,
    );
    expect(out).toContain('call failed: provider=built-in');
    expect(out).not.toContain(SECRET);
    expect(out).not.toContain('base64');
  });
});

describe('on the space’s key', () => {
  const KEY = 'sk-ant-api03-planted-secret-key-3d3d';
  const MINE: KeyAnswer = {
    status: 'key',
    source: 'team',
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    key: KEY,
  };
  const onKey = (respond: () => Response) => {
    keyFor.mockResolvedValue(MINE);
    const faked = fakeFetch(respond);
    globalThis.fetch = faked.fetch;
    return faked.sent;
  };
  const signedIn = (env: Partial<Env> = {}, body?: unknown) =>
    makeCtx({ accountUserId: 'user_a', env, body });

  it('reads the crops on the key’s provider, even with no built-in AI, spending no daily cap or credits', async () => {
    const reply = { texts: [{ id: 1, text: 'Order placed', legible: true }] };
    const sent = onKey(() => streamResponse(answerEvents([JSON.stringify(reply)])));
    const spend = vi.fn();
    const res = await handleAiReadNotes(
      signedIn({
        AI: undefined,
        PRO_ENABLED: 'true',
        AI_DAILY_CAP: '1',
        PERSON_STORE: { idFromName: spend } as unknown as Env['PERSON_STORE'],
      }),
    );
    expect(res.status).toBe(200);
    expect((await answer(res)).texts).toEqual(reply.texts);
    expect(keyFor).toHaveBeenCalledWith(null, expect.anything(), null);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.headers['x-api-key']).toBe(KEY);
    const content = (sent[0]!.body['messages'] as { content: { type: string }[] }[])[0]!.content;
    expect(content.map((part) => part.type)).toEqual(['text', 'text', 'image']);
    expect(spend).not.toHaveBeenCalled();
  });

  it('says a key the provider refuses, never reading on built-in AI instead', async () => {
    onKey(() => errorResponse(401, 'authentication_error'));
    const res = await handleAiReadNotes(signedIn());
    expect(res.status).toBe(422);
    const body = await res.json<Record<string, unknown>>();
    expect(body['error']).toBe('ai_key_failed');
    expect(body['aiKey']).toEqual({ source: 'team', provider: 'anthropic', kind: 'bad-key' });
    expect(JSON.stringify(body)).not.toContain(KEY);
    expect(run).not.toHaveBeenCalled();
  });

  it('says a model that cannot read pictures, never reading on built-in AI instead', async () => {
    keyFor.mockResolvedValue({ ...MINE, source: 'team', provider: 'openai', model: 'gpt-text' });
    globalThis.fetch = fakeFetch(() =>
      Response.json(
        {
          error: {
            type: 'invalid_request_error',
            message: 'This model does not support image inputs.',
          },
        },
        { status: 400 },
      ),
    ).fetch;
    const res = await handleAiReadNotes(signedIn());
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: 'ai_key_failed',
      message: 'The chosen model cannot read pictures. Choose another in Settings.',
      aiKey: { source: 'team', provider: 'openai', kind: 'no-pictures' },
    });
    expect(run).not.toHaveBeenCalled();
  });

  it('asks accounts for the space the diagram is in by its grant, and reads on built-in AI when no key applies', async () => {
    keyFor.mockResolvedValue({ status: 'none' });
    const crops = [{ id: 1, image: TINY_JPEG }];
    grantNow.value = { owner: 'user_owner', team: 'team_1' };
    const res = await handleAiReadNotes(
      signedIn({}, { crops, documentId: 'd1', teamId: 'team_9' }),
    );
    expect(res.status).toBe(200);
    expect(keyFor).toHaveBeenCalledWith(null, expect.anything(), 'team_1');
    expect(run).toHaveBeenCalledTimes(1);
    // Moved back to its owner, whoever reads it: the owner's My Work.
    grantNow.value = { owner: 'user_owner', team: null };
    await handleAiReadNotes(signedIn({}, { crops, documentId: 'd1' }));
    expect(keyFor).toHaveBeenLastCalledWith(null, expect.anything(), 'my_user_owner');
    // The page names a team and no diagram confirms it: never a guess. No diagram and no team: no space.
    await handleAiReadNotes(signedIn({}, { crops, teamId: 'team_1' }));
    expect(keyFor).toHaveBeenLastCalledWith(null, expect.anything(), UNCONFIRMED_SPACE);
    await handleAiReadNotes(signedIn({}, { crops, teamId: 7 }));
    expect(keyFor).toHaveBeenLastCalledWith(null, expect.anything(), null);
  });

  it('answers a passing failure, or a reply it cannot read, as the reader’s own error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onKey(() => errorResponse(529, 'overloaded_error'));
    expect((await handleAiReadNotes(signedIn())).status).toBe(502);
    onKey(() => streamResponse(answerEvents(['no json here'])));
    expect((await handleAiReadNotes(signedIn())).status).toBe(502);
  });

  it('refuses a key that will not open, and accounts that could not say, before anything is read', async () => {
    keyFor.mockResolvedValue({ status: 'unreadable', source: 'team' });
    const unreadable = await handleAiReadNotes(signedIn());
    expect(unreadable.status).toBe(422);
    expect((await unreadable.json<Record<string, unknown>>())['aiKey']).toMatchObject({
      kind: 'unreadable',
    });
    keyFor.mockResolvedValue({ status: 'unavailable' });
    const away = await handleAiReadNotes(signedIn());
    expect(away.status).toBe(503);
    expect((await away.json<Record<string, unknown>>())['error']).toBe('ai_error');
  });

  it('refuses a person with No AI on before anything is read', async () => {
    keyFor.mockResolvedValue({ status: 'off' });
    const off = await handleAiReadNotes(signedIn());
    expect(off.status).toBe(403);
    expect((await off.json<Record<string, unknown>>())['error']).toBe('ai_off');
    expect(run).not.toHaveBeenCalled();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('never asks for a key for a guest, or for a request the gate or the crops’ checks refuse', async () => {
    await handleAiReadNotes(makeCtx());
    await handleAiReadNotes(makeCtx({ accountUserId: 'user_a', method: 'GET' }));
    await handleAiReadNotes(signedIn({}, { crops: [] }));
    expect(keyFor).not.toHaveBeenCalled();
  });
});
