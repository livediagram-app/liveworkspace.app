import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../testing/bindings';
import { apiGetPreferences, apiPutPreferences, PREFERENCES_LOCAL_ONLY } from './preferences';

// docs/specs/007-editor/user-preferences.md: the api keeps a person's preferences, or says it keeps none.
function answer(status: number, body?: unknown) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json(body ?? {}, { status }),
  );
  configureWorkbench(
    testBindings({
      api: {
        ...WORKBENCH_DEFAULTS.api,
        fetch,
        headers: async (ownerId, opts) => ({
          'X-Owner': ownerId,
          ...(opts?.body ? { B: '1' } : {}),
        }),
      },
    }),
  );
  return fetch;
}

afterEach(() => {
  configureWorkbench(WORKBENCH_DEFAULTS);
  vi.restoreAllMocks();
});

describe('apiGetPreferences', () => {
  it('reads the stored preferences as the owner', async () => {
    const fetch = answer(200, { prefs: { reduceMotion: true } });
    expect(await apiGetPreferences('u1')).toEqual({ reduceMotion: true });
    expect(fetch.mock.calls[0]![0]).toBe('/api/preferences');
    expect(fetch.mock.calls[0]![1]!.headers).toEqual({ 'X-Owner': 'u1' });
  });

  it('hears a deployment that keeps none, and reads a refusal or a bad body as unknown', async () => {
    answer(200, { prefs: null });
    expect(await apiGetPreferences('u1')).toBe(PREFERENCES_LOCAL_ONLY);
    answer(500);
    expect(await apiGetPreferences('u1')).toBeNull();
    answer(200, { prefs: [1] });
    expect(await apiGetPreferences('u1')).toBeNull();
  });
});

describe('apiPutPreferences', () => {
  it('sends the patch and confirms a 2xx', async () => {
    const fetch = answer(200);
    expect(await apiPutPreferences('u1', { a: 1 })).toBe(true);
    expect(fetch.mock.calls[0]![1]).toMatchObject({
      method: 'PUT',
      headers: { 'X-Owner': 'u1', B: '1' },
      body: JSON.stringify({ prefs: { a: 1 } }),
    });
  });

  it('hears a 409 as nowhere to keep them, and any other refusal as false', async () => {
    answer(409);
    expect(await apiPutPreferences('u1', {})).toBe(PREFERENCES_LOCAL_ONLY);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    answer(503);
    expect(await apiPutPreferences('u1', {})).toBe(false);
  });
});
