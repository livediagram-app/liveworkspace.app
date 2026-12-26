import { describe, expect, it } from 'vitest';
import { AI_ALT_TEXT_MAX, altTextOf } from './ai-alt-text';
import { POLL_OPTION_MAX, POLL_QUESTION_MAX, sanitisePoll, type LivePoll } from './poll';
import { MAX_SHAPE_LIBRARY_NAME_CHARS, uniqueLibraryName } from './shape-libraries';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const POLL: LivePoll = {
  id: 'p',
  question: over(POLL_QUESTION_MAX),
  style: 'choice',
  options: [over(POLL_OPTION_MAX), 'No'],
  startedAt: 1,
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['an image’s alt text', () => altTextOf(over(AI_ALT_TEXT_MAX))],
    ['a poll’s question', () => sanitisePoll(POLL)?.question],
    ['a poll’s option', () => sanitisePoll(POLL)?.options[0]],
    [
      'a library’s second name',
      () =>
        uniqueLibraryName(over(MAX_SHAPE_LIBRARY_NAME_CHARS - 4), [
          over(MAX_SHAPE_LIBRARY_NAME_CHARS - 4),
        ]),
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
