import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./core', () => ({
  API_BASE: '/api',
  apiFetch: vi.fn(),
  apiHeaders: vi.fn(async () => ({ Authorization: 'Bearer t' })),
  expectOk: vi.fn(async (res: Response) => {
    if (!res.ok) throw Object.assign(new Error(String(res.status)), { code: 'refused' });
    return (await res.json()) as unknown;
  }),
}));
vi.mock('../offline/offline-store', () => ({ isOfflineId: vi.fn(async () => false) }));

import { CATCH_UP_ERRORS } from '@liveplanner/api-schema';
import { DraftRefusal } from '@/components/describe/draft-client';
import { apiFetch, apiHeaders } from './core';
import { isOfflineId } from '../offline/offline-store';
import { fetchCatchUp, postCatchUpSummary } from './catch-up';

// Catch Up's two reads on the api (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C4): the entries since a
// time, and the AI summary of a range, with an Offline plan never asked and a refusal carrying its fixed words.
const SCOPE = { ownerId: 'me', projectId: 'p 1', shareCode: null, tabId: null };
const BODY = { since: 1000 } as unknown as Parameters<typeof postCatchUpSummary>[1];

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  vi.mocked(apiHeaders).mockClear();
  vi.mocked(isOfflineId).mockResolvedValue(false);
});

describe('fetchCatchUp', () => {
  it('reads the entries since a whole millisecond, naming a tab-scoped session’s tab', async () => {
    vi.mocked(apiFetch).mockImplementation(async () => Response.json({ entries: [] }));
    expect(await fetchCatchUp(SCOPE, 1234.9)).toEqual({ entries: [] });
    await fetchCatchUp({ ...SCOPE, tabId: 't/1' }, 5);
    expect(vi.mocked(apiFetch).mock.calls.map((c) => c[0])).toEqual([
      '/api/projects/p%201/catch-up?since=1234',
      '/api/projects/p%201/catch-up?since=5&tabId=t%2F1',
    ]);
  });

  it('sends the share code with the headers', async () => {
    vi.mocked(apiFetch).mockImplementation(async () => Response.json({}));
    await fetchCatchUp({ ...SCOPE, shareCode: 'abc' }, 1);
    expect(apiHeaders).toHaveBeenCalledWith('me', { share: 'abc' });
  });

  it('answers offline, without asking the api, for an Offline plan', async () => {
    vi.mocked(isOfflineId).mockResolvedValue(true);
    expect(await fetchCatchUp(SCOPE, 1)).toBe('offline');
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('postCatchUpSummary', () => {
  it('posts the range as JSON to the summary route, with the tab and the abort signal', async () => {
    vi.mocked(apiFetch).mockImplementation(async () => Response.json({ summary: 'x' }));
    const signal = new AbortController().signal;
    expect(await postCatchUpSummary({ ...SCOPE, tabId: 't/1' }, BODY, signal)).toEqual({
      summary: 'x',
    });
    const [url, init] = vi.mocked(apiFetch).mock.calls[0]!;
    expect(url).toBe('/api/projects/p%201/catch-up/summary?tabId=t%2F1');
    expect(init).toMatchObject({ method: 'POST', body: JSON.stringify(BODY), signal });
  });

  it('throws a DraftRefusal carrying the api’s fixed words for a named refusal', async () => {
    const code = CATCH_UP_ERRORS[0];
    vi.mocked(apiFetch).mockImplementation(async () =>
      Response.json({ error: code, message: 'Nothing to summarise.' }, { status: 409 }),
    );
    const err = await postCatchUpSummary(SCOPE, BODY).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DraftRefusal);
    expect(err).toMatchObject({ status: 409, code, message: 'Nothing to summarise.' });
  });

  it('falls through to the generic failure for an unnamed error', async () => {
    vi.mocked(apiFetch).mockImplementation(async () =>
      Response.json({ error: 'nope', message: 'x' }, { status: 500 }),
    );
    const err = await postCatchUpSummary(SCOPE, BODY).catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(DraftRefusal);
    expect(err).toMatchObject({ code: 'refused' });
  });
});
