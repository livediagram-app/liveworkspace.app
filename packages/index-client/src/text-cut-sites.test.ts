import { describe, expect, it } from 'vitest';
import { ITEM_CALL_NAME_MAX, callNames } from './item-calls';
import { ITEM_AGENT_NAME_MAX } from './constants';
import { cleanItemAgentName } from './item-agent';
import { PLAN_RECORD_VALUE_MAX, recordText } from './plan-records';
import { OFFLINE_POINTER_TITLE_MAX, readOfflinePointerItems } from './offline-pointers';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a caller’s name', () => callNames([over(ITEM_CALL_NAME_MAX)])[0]],
    ['an agent’s name', () => cleanItemAgentName(over(ITEM_AGENT_NAME_MAX)) ?? undefined],
    ['a card’s value', () => recordText(over(PLAN_RECORD_VALUE_MAX))],
    [
      'an Offline pointer’s title',
      () =>
        readOfflinePointerItems(
          { items: [{ id: 'a', title: over(OFFLINE_POINTER_TITLE_MAX), updatedAt: 1 }] },
          'livediagram',
        )?.[0]?.title,
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
