import { afterEach, describe, expect, it, vi } from 'vitest';

// Add from Photo's read (docs/specs/026-plan/blueprints/card-from-photo.md "The api"): the body posted as it is, and a
// refusal the api names thrown in its words, with whose key failed.
const fetched = vi.hoisted(() => ({
  res: new Response('{}'),
  init: null as RequestInit | null,
  url: '',
}));
vi.mock('@/lib/api/core', () => ({
  API_BASE: '/api',
  apiFetch: vi.fn(async (url: string, init: RequestInit) => {
    fetched.url = url;
    fetched.init = init;
    return fetched.res;
  }),
  apiHeaders: vi.fn(async () => ({})),
  expectOk: vi.fn(async (res: Response) => {
    if (!res.ok) throw new Error('failed');
    return (await res.json()) as unknown;
  }),
}));

import { DraftRefusal } from '@/components/describe/draft-client';
import { readPhoto } from './card-photo-client';

const BODY = {
  projectId: 'p1',
  typeId: 'task',
  column: 'To Do',
  image: 'data:image/jpeg;base64,QUJD',
};
const answer = (status: number, body: unknown) =>
  (fetched.res = new Response(JSON.stringify(body), { status }));

afterEach(() => vi.clearAllMocks());

describe('readPhoto', () => {
  it('posts the read and answers the suggestions', async () => {
    answer(200, { unreadable: 'dark', provider: 'built-in' });
    const signal = new AbortController().signal;
    expect(await readPhoto('o1', BODY, signal)).toEqual({
      unreadable: 'dark',
      provider: 'built-in',
    });
    expect(fetched.url).toBe('/api/card-photo');
    expect(JSON.parse(fetched.init!.body as string)).toEqual(BODY);
    expect(fetched.init!.signal).toBe(signal);
  });

  it('throws a refusal it names in the api’s words, and anything else as a failure', async () => {
    answer(403, { error: 'card_photo_not_allowed', message: 'You can view this plan.' });
    const refused = (await readPhoto('o1', BODY).catch((e: unknown) => e)) as DraftRefusal;
    expect(refused).toBeInstanceOf(DraftRefusal);
    expect([refused.code, refused.message]).toEqual([
      'card_photo_not_allowed',
      'You can view this plan.',
    ]);
    answer(500, { error: 'boom', message: 'x' });
    expect(await readPhoto('o1', BODY).catch((e: unknown) => e)).not.toBeInstanceOf(DraftRefusal);
  });
});
