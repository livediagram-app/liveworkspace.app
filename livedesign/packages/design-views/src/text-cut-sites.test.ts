import { describe, expect, it } from 'vitest';
import type { Element } from '@livedesign/design';
import { itemLines } from './pages';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const LIST = { id: 'e', type: 'shape', steps: [over(228), 'b'.repeat(20)] } as unknown as Element;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([['a list’s line', () => itemLines(LIST)[0]]])(
    'never keep half an emoji: %s',
    (_what, made) => {
      const kept = made();
      expect(kept).toContain('aaaa');
      expect(kept).not.toMatch(LONE);
    },
  );
});
