import { describe, expect, it } from 'vitest';
import { CARD_TAG_MAX, clampCardTag } from '@liveworkspace/element-model/card';
import { THREAD_TITLE_MAX, autoThreadTitle } from './card-thread-shape';
import { DASHBOARD_SLOT_NAME_MAX, readSlotName } from './slot-name';

// Capped names are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('capped names', () => {
  it('never keep half an emoji at the cap', () => {
    expect(clampCardTag(over(CARD_TAG_MAX))).toBe('a'.repeat(CARD_TAG_MAX - 1));
    expect(clampCardTag(over(CARD_TAG_MAX))).not.toMatch(LONE);
    expect(readSlotName(over(DASHBOARD_SLOT_NAME_MAX))).toBe(
      'a'.repeat(DASHBOARD_SLOT_NAME_MAX - 1),
    );
    expect(autoThreadTitle(over(THREAD_TITLE_MAX - 1), '')).not.toMatch(LONE);
  });
});
