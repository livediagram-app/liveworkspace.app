import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStoredPreferences } from './stored-preferences';

// liveworkspace/docs/specs/011-workbench/editor-preferences.md "Saving".
function api(answer: () => Response | Promise<Response>) {
  const apiFetch = vi.fn(async (_url: unknown, _init?: RequestInit) => answer());
  const apiHeaders = vi.fn(async (ownerId: string) => ({ 'X-Owner': ownerId }));
  return { apiFetch, ...createStoredPreferences({ apiFetch, apiHeaders }) };
}
const json = (status: number, body: unknown) => () => Response.json(body, { status });

afterEach(() => vi.restoreAllMocks());

describe('apiGetPreferences', () => {
  it('reads the stored preferences as the owner', async () => {
    const { apiFetch, apiGetPreferences } = api(json(200, { prefs: { a: 1 } }));
    expect(await apiGetPreferences('u1')).toEqual({ a: 1 });
    expect(apiFetch.mock.calls[0]![0]).toBe('/api/preferences');
    expect(apiFetch.mock.calls[0]![1]!.headers).toEqual({ 'X-Owner': 'u1' });
  });

  it('hears a deployment that keeps none, and reads anything else as unknown', async () => {
    const read = (answer: () => Response | Promise<Response>) =>
      api(answer).apiGetPreferences('u1');
    expect(await read(json(404, { error: 'preferences_not_stored' }))).toBe('not_stored');
    expect(await read(json(404, { error: 'not_found' }))).toBeNull();
    expect(await read(json(503, {}))).toBeNull();
    expect(await read(json(200, { prefs: [1] }))).toBeNull();
    expect(await read(() => Promise.reject(new Error('offline')))).toBeNull();
  });
});

describe('apiPutPreferences', () => {
  it('sends the patch as a request that outlives the page', async () => {
    const { apiFetch, apiPutPreferences } = api(json(200, { prefs: { a: 2 } }));
    expect(await apiPutPreferences('u1', { a: 2 })).toBe('saved');
    expect(apiFetch.mock.calls[0]![1]).toMatchObject({
      method: 'PUT',
      keepalive: true,
      body: JSON.stringify({ prefs: { a: 2 } }),
    });
  });

  it('hears a deployment that keeps none, and any other failure as refused', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const save = (answer: () => Response | Promise<Response>) =>
      api(answer).apiPutPreferences('u1', {});
    expect(await save(json(404, { error: 'preferences_not_stored' }))).toBe('not_stored');
    expect(await save(json(503, {}))).toBe('refused');
    expect(await save(() => Promise.reject(new Error('offline')))).toBe('refused');
  });
});
