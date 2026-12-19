// Items and events for the Explorer's tests (./fakeClient.ts re-exports them): one made item or event, by number.

import type { Item, ItemEvent } from '@liveworkspace/index-client';

export function makeItem(i: number, over: Partial<Item> = {}): Item {
  return {
    id: `item-${i}`,
    app: 'liveplanner',
    kind: 'plan',
    title: `Item ${i}`,
    ownerId: 'user_me',
    teamId: null,
    folderId: null,
    source: null,
    intent: null,
    createdAt: 1_000_000 + i,
    updatedAt: 2_000_000 - i,
    trashedAt: null,
    trashReason: null,
    summary: {},
    access: 'edit',
    lastOpenedAt: null,
    sharedVia: null,
    ...over,
  };
}

/**
 * Items made after every other seeded one and never opened: what Home's New shows (four, by default). A test of Most
 * Used and Recent seeds them so its own items are not in New, which each item shows in first (one-explorer.md "Each
 * item shows once").
 */
export const madeLater = (count = 4): Item[] =>
  Array.from({ length: count }, (_, k) =>
    makeItem(900 + k, { createdAt: 9_000_000 + k, title: `Made ${k + 1}` }),
  );

export function makeEvent(
  i: number,
  over: Partial<ItemEvent> = {},
  item: Partial<Item> = {},
): ItemEvent & { item: Item; itemId: string } {
  const it = makeItem(i, item);
  return {
    id: `ev-${i}`,
    app: it.app,
    type: 'created',
    actorId: 'user_me',
    actorName: null,
    itemId: it.id,
    title: it.title,
    detail: null,
    occurredAt: Date.now() - i * 60_000,
    item: it,
    ...over,
  } as ItemEvent & { item: Item; itemId: string };
}
