import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTokenProvider } from './core';
import { apiPutPreferences } from './preferences';

// liveworkspace/docs/specs/011-workbench/editor-preferences.md "Saving": the save a closing site editor sends outlives it.
describe('apiPutPreferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenProvider(null);
  });

  it('sends the patch as a request that outlives the page', async () => {
    setTokenProvider(async () => 'jwt');
    const fetch = vi.fn((_url: string, _init?: RequestInit) =>
      Promise.resolve(Response.json({ prefs: { a: 2 } })),
    );
    vi.stubGlobal('fetch', fetch);
    expect(await apiPutPreferences('owner-1', { a: 2 })).toBe('saved');
    expect(fetch.mock.calls[0]![1]).toMatchObject({
      method: 'PUT',
      keepalive: true,
      body: JSON.stringify({ prefs: { a: 2 } }),
    });
  });
});
