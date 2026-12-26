import { describe, expect, it } from 'vitest';
import { PAGE_TEXT_SAMPLE_MAX, withLaidOutTexts } from './laid-out-texts';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a page’s text, quoted to an agent',
      () =>
        withLaidOutTexts(
          [{ id: 'p1' }],
          new Map([['p1', [{ id: 'a', slot: 'title' }]]]),
          [{ id: 'a', label: over(PAGE_TEXT_SAMPLE_MAX - 1) }],
          (id) => id,
        )[0]!.texts![0]!.text,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
