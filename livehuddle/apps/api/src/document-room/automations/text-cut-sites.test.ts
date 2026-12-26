import { describe, expect, it } from 'vitest';
import { NOTE_AUTHOR_MAX, NOTE_TEXT_MAX, NOTE_TITLE_MAX } from '@livehuddle/document';
import { postNote } from './cross-app-door';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a posted note’s title',
      () => postNote('Hi', over(NOTE_TITLE_MAX - 'Automation · '.length), 'Ada', 1, 'n').title,
    ],
    ['its text', () => postNote(over(NOTE_TEXT_MAX), 'Rule', 'Ada', 1, 'n').text],
    ['its author', () => postNote('Hi', 'Rule', over(NOTE_AUTHOR_MAX), 1, 'n').author],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
