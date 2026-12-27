import { describe, expect, it } from 'vitest';
import { bandOps } from './article-export';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

// A page 620 wide: each part has about 32 characters of room, one of them the ellipsis.
function headerText(left: string): string | undefined {
  const layout = {
    left: 0,
    right: 620,
    font: 'inter',
    header: { y: 0, parts: { left, center: '', right: '' } },
    footer: null,
  } as unknown as Parameters<typeof bandOps>[0];
  const [op] = bandOps(layout, { x: 0, y: 0, width: 620, height: 800 });
  return op?.k === 'text' ? op.text : undefined;
}

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a header’s part, exported', () => headerText(over(31))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});

describe('a header’s part in an export', () => {
  it('keeps to its third of the line in a script twice as wide', () => {
    // 620 / 3 - 8 is about 198 px: sixteen 12 px characters, the last the ellipsis.
    expect(headerText('漢'.repeat(40))).toMatch(/^漢{14,16}…$/);
    expect(headerText('漢'.repeat(16))).toBe('漢'.repeat(16));
    expect(headerText('a'.repeat(31))).toBe('a'.repeat(31));
  });
});
