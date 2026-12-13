// The gallery pictures an agent's write may place: one read a picture, refused by name when not the caller's.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MediaImageResponse } from './wire';
import {
  callerGallery,
  notInGallery,
  pictureLookup,
  PLACED_PICTURES_MAX,
} from './placeable-pictures';

afterEach(() => vi.restoreAllMocks());

const picture = (owner: string, width = 4, height = 3) =>
  ({ owner, image: { width, height } }) as unknown as MediaImageResponse;

const media = (pictures: Record<string, MediaImageResponse | null>) => ({
  get: vi.fn(async (id: string) => pictures[id] ?? null),
});

describe('pictureLookup', () => {
  it('answers each picture’s size, and hears its owner', async () => {
    const seen = vi.fn();
    const lookup = pictureLookup({
      media: media({ a: picture('me', 64, 48) }),
      mayPlace: async () => true,
      seen,
      log: '[t]',
    });
    expect(await lookup([])).toEqual({ sizes: new Map() });
    expect(await lookup(['a'])).toEqual({ sizes: new Map([['a', { width: 64, height: 48 }]]) });
    expect(seen).toHaveBeenCalledWith('a', 'me');
  });

  it('refuses a picture the store does not hold, or one not the caller’s, naming it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const lookup = pictureLookup({
      media: media({ a: picture('them') }),
      mayPlace: async (o) => o === 'me',
      log: '[t]',
    });
    expect(await lookup(['b'])).toEqual({ refusal: notInGallery('b') });
    expect(await lookup(['a'])).toEqual({ refusal: notInGallery('a') });
  });

  it('says images are unavailable with no store, or one that fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const none = pictureLookup({ media: null, mayPlace: async () => true, log: '[t]' });
    expect(await none(['a'])).toMatchObject({
      refusal: { status: 503, code: 'images_unavailable' },
    });
    const failing = pictureLookup({
      media: { get: async () => Promise.reject(new Error('down')) },
      mayPlace: async () => true,
      log: '[t]',
    });
    expect(await failing(['a'])).toMatchObject({ refusal: { code: 'images_unavailable' } });
  });

  it('refuses too many new pictures in one write', async () => {
    const lookup = pictureLookup({ media: media({}), mayPlace: async () => true, log: '[t]' });
    const ids = Array.from({ length: PLACED_PICTURES_MAX + 1 }, (_, i) => `p${i}`);
    expect(await lookup(ids)).toMatchObject({ refusal: { status: 400, code: 'invalid_value' } });
  });
});

describe('callerGallery', () => {
  it('takes the caller’s own pictures, asking who they are once, and a team’s they are a joined member of', async () => {
    const own = vi.fn(async () => 'me');
    const teams = vi.fn(async () => [{ id: 't1', name: 'T', role: 'member' as const }]);
    const may = callerGallery(own, teams);
    expect(await may('me')).toBe(true);
    expect(await may('team:t1')).toBe(true);
    expect(await may('team:t2')).toBe(false);
    expect(await may('them')).toBe(false);
    expect(own).toHaveBeenCalledTimes(1);
    expect(await callerGallery(own, null)('team:t1')).toBe(false);
  });
});
