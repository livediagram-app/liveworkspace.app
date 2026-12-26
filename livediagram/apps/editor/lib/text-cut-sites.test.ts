import { describe, expect, it } from 'vitest';
import { POLL_OPTION_MAX } from '@livediagram/api-schema';
import { pollCollaboratorOptions } from './poll-collaborators';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a person’s name on a ballot',
      () => pollCollaboratorOptions([{ id: 'a', name: over(POLL_OPTION_MAX) }])[0],
    ],
    [
      'a second person of that name',
      () =>
        pollCollaboratorOptions([
          { id: 'a', name: 'a'.repeat(POLL_OPTION_MAX) },
          { id: 'b', name: 'a'.repeat(POLL_OPTION_MAX) },
          { id: 'c', name: over(POLL_OPTION_MAX - 4) },
          { id: 'd', name: over(POLL_OPTION_MAX - 4) },
        ])[3],
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
