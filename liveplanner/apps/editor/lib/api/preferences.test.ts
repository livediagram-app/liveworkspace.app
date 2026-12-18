import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTokenProvider } from './core';
import { apiGetPreferences, apiPutPreferences } from './preferences';

// docs/specs/007-editor/user-preferences.md: a link visitor with no identity (an Embed in a frame) has nobody's
// preferences to read or keep, so it asks nothing and keeps the browser's copy, rather than being answered 400.
describe('preferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenProvider(null);
  });

  it('asks for nothing from a link visitor with no identity', async () => {
    const fetch = vi.fn(() => Promise.resolve(Response.json({ prefs: {} })));
    vi.stubGlobal('fetch', fetch);
    expect(await apiGetPreferences('owner-1')).toBeNull();
    expect(await apiPutPreferences('owner-1', { a: 1 })).toBe('local');
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads and saves a caller's preferences", async () => {
    setTokenProvider(async () => 'jwt');
    const fetch = vi.fn(() => Promise.resolve(Response.json({ prefs: { a: 1 } })));
    vi.stubGlobal('fetch', fetch);
    expect(await apiGetPreferences('owner-1')).toEqual({ a: 1 });
    expect(await apiPutPreferences('owner-1', { a: 2 })).toBe('saved');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
