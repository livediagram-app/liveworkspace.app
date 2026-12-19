// A card ticket (workbench.md "A card ticket"): asked with the reader's token for one Plan card, bound to this page's
// origin, and only a card page's path taken.
import { describe, expect, it, vi } from 'vitest';
import { requestCardTicket } from './card-ticket';

const ORIGIN = 'https://liveworkspace.app';
const answer = (status: number, body: unknown = {}) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const ask = (doFetch: typeof fetch, bearer: () => Promise<string | null> = async () => 'tok') =>
  requestCardTicket({
    url: '/api/account/workbench/embed-tickets',
    bearer,
    planId: 'p1',
    cardId: 'c1',
    origin: ORIGIN,
    doFetch,
  });

describe('requestCardTicket', () => {
  it('asks for the card with the reader’s token and takes the card page', async () => {
    const doFetch = answer(201, { ticket: 't', path: '/embed/card?d=p1&card=c1', expiresAt: 9 });
    expect(await ask(doFetch)).toEqual({
      ok: true,
      ticket: 't',
      path: '/embed/card?d=p1&card=c1',
      expiresAt: 9,
    });
    const [url, init] = vi.mocked(doFetch).mock.calls[0]!;
    const sent = init as { headers: Record<string, string>; body: string };
    expect((url as URL).href).toBe(`${ORIGIN}/api/account/workbench/embed-tickets`);
    expect(sent.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(sent.body)).toEqual({
      target: 'liveplanner',
      itemId: 'p1',
      card: 'c1',
      origin: ORIGIN,
    });
  });

  it('refuses any path but the card page', async () => {
    const doFetch = answer(201, { ticket: 't', path: '/embed/workbench?d=p1', expiresAt: 9 });
    expect(await ask(doFetch)).toEqual({ ok: false, reason: 'failed' });
  });

  it('says why there is none', async () => {
    expect(await ask(answer(403))).toEqual({ ok: false, reason: 'no-access' });
    expect(await ask(answer(410))).toEqual({ ok: false, reason: 'deleted' });
    expect(await ask(answer(500))).toEqual({ ok: false, reason: 'failed' });
    expect(await ask(answer(404))).toEqual({ ok: false, reason: 'no-access' });
    // A passing failure is never a lost plan: an expired token, or none yet.
    expect(await ask(answer(401))).toEqual({ ok: false, reason: 'failed' });
    expect(await ask(answer(503))).toEqual({ ok: false, reason: 'failed' });
    expect(await ask(answer(201), async () => null)).toEqual({ ok: false, reason: 'failed' });
  });

  it('fails quietly when the token, the request or the answer breaks', async () => {
    const broken = async (): Promise<string | null> => {
      throw new Error('no session');
    };
    expect(await ask(answer(201), broken)).toEqual({ ok: false, reason: 'failed' });
    const offline = vi.fn(async () => {
      throw new TypeError('offline');
    });
    expect(await ask(offline)).toEqual({ ok: false, reason: 'failed' });
    const garbled = vi.fn(async () => new Response('not json', { status: 201 }));
    expect(await ask(garbled)).toEqual({ ok: false, reason: 'failed' });
  });
});
