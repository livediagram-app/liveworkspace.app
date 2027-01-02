import { COARSE_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { describe, expect, it } from 'vitest';
import type { Element } from './index';
import { liveEmbedOf } from './live-embed-of';

const POSTER = COARSE_PICTURE;
const embed = (extra: Record<string, unknown> = {}) =>
  ({
    id: 'e1',
    type: 'video',
    x: 0,
    y: 0,
    width: 400,
    height: 300,
    embedProvider: 'live',
    liveItem: { app: 'livediagram', itemId: 'd1' },
    liveName: 'Workers',
    livePoster: POSTER,
    ...extra,
  }) as unknown as Element;

describe('liveEmbedOf', () => {
  it('reads a live embed: its app, item, name and picture', () => {
    expect(liveEmbedOf(embed())).toEqual({
      app: 'livediagram',
      itemId: 'd1',
      name: 'Workers',
      poster: POSTER,
      width: 400,
      height: 300,
    });
  });

  it('drops a picture that is not a raster data URL, and a name past the cap', () => {
    expect(
      liveEmbedOf(
        embed({ livePoster: 'data:image/svg+xml;base64,PHN2Zz4=', liveName: 'x'.repeat(201) }),
      ),
    ).toMatchObject({ poster: null, name: undefined });
  });

  it('is null for a video, an embed with no link or a bad one, and any other element', () => {
    expect(liveEmbedOf(embed({ embedProvider: 'youtube' }))).toBeNull();
    expect(liveEmbedOf(embed({ liveItem: undefined }))).toBeNull();
    expect(liveEmbedOf(embed({ liveItem: { app: 'livehuddle', itemId: 'd1' } }))).toBeNull();
    expect(liveEmbedOf({ ...embed(), type: 'image' } as unknown as Element)).toBeNull();
  });
});
