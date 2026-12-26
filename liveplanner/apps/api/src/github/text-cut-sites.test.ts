import { describe, expect, it } from 'vitest';
import { PULL_REQUEST_TITLE_MAX } from '@liveplanner/items';
import { readPullRequest } from './github-payloads';
import { prPayload } from './test-github-payloads';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a pull request’s title',
      () => readPullRequest(prPayload({ title: over(PULL_REQUEST_TITLE_MAX) }))?.title,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
