import { describe, expect, it } from 'vitest';
import { cutMarkdown } from './page-markdown';
import { describe as describePage } from './publish/publish-writing';
import { PUBLISHED_DESCRIPTION_MAX } from './publish/publish-writing';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a page’s Markdown, cut', () => cutMarkdown(over(50), 50).markdown],
    [
      'a published page’s description',
      () => describePage(over(PUBLISHED_DESCRIPTION_MAX - 1).replace(' ', 'x')),
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
