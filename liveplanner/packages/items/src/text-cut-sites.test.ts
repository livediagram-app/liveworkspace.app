import { describe, expect, it } from 'vitest';
import { FOLLOW_UP_TITLE_MAX, followUpTitle } from './session-review';
import { SESSION_REASON_MAX, sessionReason } from './session-triage';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a follow-up’s title', () => followUpTitle(over(FOLLOW_UP_TITLE_MAX))],
    ['a Close reason', () => sessionReason(over(SESSION_REASON_MAX))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
