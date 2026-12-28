import { describe, expect, it } from 'vitest';
import { INBOX_CARD_VALUE_MAX, inboxCardPreviewOf } from './inbox-card-preview';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const cardOf = (value: string, title = 'Card') =>
  inboxCardPreviewOf({
    preview: {
      title,
      type: { label: 'Task', color: '#123456' },
      fields: [{ label: 'Team', value }],
    },
  });

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a card’s value in the Inbox', () => cardOf(over(INBOX_CARD_VALUE_MAX - 1))?.fields[0]!.value],
    ['a card’s title in the Inbox', () => cardOf('x', over(199))?.title],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
