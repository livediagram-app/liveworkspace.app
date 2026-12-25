import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiErrorReporter } from './error-report';
import { apiFetchImageBlob, apiListImages, apiListPickerImages } from './images';

// The gallery lists (liveworkspace/docs/specs/006-media/media.md "In the editors"): asked with the caller's Bearer, and
// never asked by a link visitor with no identity (an Embed in a frame), whom the api would answer 400 auth_required.

// The browser's guest token: a caller, unless a test takes it away.
let guestToken: { token: string; id: string; expiresAt: number } | null;
vi.mock('../guest-token', () => ({ readGuestToken: () => guestToken }));

let urls: string[];

beforeEach(() => {
  guestToken = { token: 'guest-jwt', id: 'guest_1', expiresAt: 1 };
  urls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(String(url));
      return Response.json({ images: [] });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('the gallery lists', () => {
  it('ask for the caller’s pictures', async () => {
    expect(await apiListImages('guest_1')).toEqual([]);
    expect(await apiListPickerImages('guest_1', 'item-1')).toEqual({ images: [] });
    expect(urls.map((u) => u.replace(/^.*\/api/, ''))).toEqual(['/images', '/images?d=item-1']);
  });

  it('read as empty for a link visitor with no identity, and ask for nothing', async () => {
    guestToken = null;
    expect(await apiListImages('visitor-1')).toEqual([]);
    expect(await apiListPickerImages('visitor-1', 'item-1')).toEqual({ images: [] });
    expect(urls).toEqual([]);
  });
});

// docs/specs/017-telemetry/telemetry.md 'Error': the read checks its own response, so it reports a failure itself.
describe('a picture read', () => {
  it('reports a 5xx as Http<status>.LoadImage.<Code>, a 404 not at all', async () => {
    const reported: string[] = [];
    setApiErrorReporter((type) => void reported.push(type));
    const answers = [
      Response.json({ error: 'not_found' }, { status: 404 }),
      Response.json({ error: 'images_unavailable' }, { status: 503 }),
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answers.shift()),
    );
    try {
      expect(await apiFetchImageBlob('guest_1', 'gone')).toBeNull();
      expect(await apiFetchImageBlob('guest_1', 'down')).toBeNull();
      expect(reported).toEqual(['Http503.LoadImage.ImagesUnavailable']);
    } finally {
      setApiErrorReporter(null);
    }
  });
});
