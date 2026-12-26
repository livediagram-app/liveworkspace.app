import { describe, expect, it } from 'vitest';
import { cardMoveOf, cardSnapshotOf } from './card-notices';
import { clip } from './collab-parse';
import { diagramCaption } from './diagram-sends';
import { bodyFor } from './webhooks/messages';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

// A detail too long for the payload drops to the item's title, cut.
const titleSent = (title: string) => {
  const sent = JSON.parse(
    bodyFor('json', {
      eventId: 'e1',
      type: 'ping',
      app: 'liveworkspace',
      itemId: 'i1',
      title: `${title}${'b'.repeat(200_000)}`,
      actorId: null,
      actorName: null,
      detail: null,
      occurredAt: 0,
      url: null,
    }),
  ) as { item: { title: string } };
  return sent.item.title;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    [
      'who moved a card, in the Inbox',
      () =>
        cardMoveOf({ cardId: 'c1', from: 'todo', to: 'done', actorName: over(200), at: 1 })
          ?.actorName ?? undefined,
    ],
    [
      'the moved card’s title',
      () => cardSnapshotOf({ type: 'task', typeLabel: 'Task', title: over(200) })?.title,
    ],
    ['a comment’s words in the Inbox', () => clip(over(50), 50) ?? undefined],
    ['a sent diagram’s caption', () => diagramCaption(over(234), '')],
    ['a webhook’s title, shortened to fit', () => titleSent(over(199))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
