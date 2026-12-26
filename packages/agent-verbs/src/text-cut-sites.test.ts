import { describe, expect, it } from 'vitest';
import { planTabFolders } from './tab-folders';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const refusalFor = (folder: string): string | undefined => {
  try {
    planTabFolders([{ id: 't', name: 'A' }], [{ op: 'move', tab: 'A', folder }]);
  } catch (error) {
    return (error as Error).message;
  }
  return undefined;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a refused folder name, quoted', () => refusalFor(`${over(20)}${'b'.repeat(80)}`)],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
