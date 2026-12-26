import { describe, expect, it } from 'vitest';
import { forumTopicFixture } from '@liveworkspace/community/testing';
import { forumTopicHead } from './forum-head';
import { META_DESCRIPTION_MAX } from './post-head';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const SITE = {
  app: 'livediagram.app' as const,
  siteUrl: 'https://www.livediagram.app',
  product: 'livediagram',
  nouns: 'canvases',
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a topic’s description for search engines',
      () =>
        forumTopicHead(SITE, {
          topic: forumTopicFixture({ body: over(META_DESCRIPTION_MAX - 1) }),
          replies: [],
        })?.description,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
