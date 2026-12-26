import { describe, expect, it } from 'vitest';
import { KNOWLEDGE_CHUNK_TITLE_MAX } from '@liveworkspace/index-client';
import { ChunkBudget } from './knowledge-text';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const titled = (title: string) => {
  const budget = new ChunkBudget();
  budget.add('t:0', title, 'Words', { tabId: 't' });
  return budget.chunks[0]?.title;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a knowledge source’s title', () => titled(over(KNOWLEDGE_CHUNK_TITLE_MAX))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
