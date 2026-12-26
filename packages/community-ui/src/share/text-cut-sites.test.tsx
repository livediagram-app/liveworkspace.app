import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { COMMUNITY_TITLE_MAX } from '@liveworkspace/community';
import { usePublishForm } from './usePublishForm';
import { COMMUNITY_APP_WORDS } from './words';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a post’s title, from its item’s name',
      () =>
        renderHook(() =>
          usePublishForm(null, over(COMMUNITY_TITLE_MAX), COMMUNITY_APP_WORDS['livediagram.app']),
        ).result.current.draft.title,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
