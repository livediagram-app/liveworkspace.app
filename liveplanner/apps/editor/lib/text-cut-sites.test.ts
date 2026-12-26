import { describe, expect, it } from 'vitest';
import { FORM_HEADING_MAX } from '@liveplanner/forms';
import type { Tab } from '@liveplanner/project';
import { withFormHeading } from './form-tab';
import { HELD_TITLE_MAX, heldTitles } from './offline-queue/removal-held';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const FORM_TAB = { kind: 'form', form: { heading: 'Old', sections: [] } } as unknown as Tab;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'a form’s heading, from its tab’s name',
      () => withFormHeading(FORM_TAB, over(FORM_HEADING_MAX)).form?.heading,
    ],
    ['a held card’s title', () => heldTitles([over(HELD_TITLE_MAX - 1)])[0]],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
