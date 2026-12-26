import { describe, expect, it } from 'vitest';
import { cleanEntityFields } from './entity-fields';
import { ENTITY_MAX_TEXT } from './data-shapes';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['an entity field’s name', () => cleanEntityFields([{ name: over(ENTITY_MAX_TEXT) }])[0]!.name],
    ['its type', () => cleanEntityFields([{ name: 'id', type: over(ENTITY_MAX_TEXT) }])[0]!.type],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
