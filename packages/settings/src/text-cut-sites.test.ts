import { describe, expect, it } from 'vitest';
import { BRAND_COLOUR_NAME_MAX, BRAND_KIT_NAME_MAX, parseBrandKit } from './brand-kit';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a brand kit’s name', () => parseBrandKit({ name: over(BRAND_KIT_NAME_MAX) })?.name],
    [
      'a brand colour’s name',
      () =>
        parseBrandKit({ colours: [{ name: over(BRAND_COLOUR_NAME_MAX), hex: '#123456' }] })
          ?.colours[0]!.name,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
