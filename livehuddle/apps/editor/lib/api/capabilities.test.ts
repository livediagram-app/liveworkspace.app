// What this editor's capabilities read while closed (the client itself is tested in packages/api-client).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiGetCapabilities, resetCapabilitiesForTests } from './capabilities';

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  resetCapabilitiesForTests();
  vi.unstubAllGlobals();
});

describe('apiGetCapabilities', () => {
  it('answers closed on a failure, and asks again next time', async () => {
    vi.stubGlobal('fetch', answer({}, 500));
    expect(await apiGetCapabilities()).toEqual({ emailEnabled: false });
    const fetchSpy = answer({ emailEnabled: true });
    vi.stubGlobal('fetch', fetchSpy);
    expect((await apiGetCapabilities()).emailEnabled).toBe(true);
    expect(fetchSpy).toHaveBeenCalledOnce();
  });
});
