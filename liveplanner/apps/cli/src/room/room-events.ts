// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33):
// @liveworkspace/cli-kit's, with a plan's own cards and their comments.

import { isRecord } from '@liveplanner/project';
import { quoted } from '@liveworkspace/cli-kit/item/item';
import { createRoomEvents, num, str, type Op } from '@liveworkspace/cli-kit/item/room-events';
import { oneLine } from '@liveworkspace/cli-kit/one-line';

export type CardEvent =
  // A comment in a card's thread (items.md "Comments"), which is on no tab.
  | {
      kind: 'card-comment';
      threadId: string;
      title: string;
      commentId: string;
      authorName: string;
      text: string;
    }
  // Cards written or deleted (items.md), whichever boards show them.
  | { kind: 'cards'; changed: { key: number; title: string }[]; removed: number }
  | { kind: 'card-types' };

function cardsEvent(op: Op): CardEvent[] {
  const upserts: unknown[] = Array.isArray(op.upserts) ? op.upserts : [];
  const changed = upserts.flatMap((item) =>
    isRecord(item)
      ? [
          {
            key: num(item, 'key'),
            title: isRecord(item.fields) ? (str(item.fields, 'title') ?? '') : '',
          },
        ]
      : [],
  );
  return [{ kind: 'cards', changed, removed: Array.isArray(op.removed) ? op.removed.length : 0 }];
}

/** The new comments a `threads` op brings, against the ids already `seen`, which it adds to: a thread is sent whole on
 *  every write (a resolve, a reaction, an edit), so only an id nobody saw is a comment just written. */
export function newCardComments(op: unknown, seen: Set<string>): CardEvent[] {
  if (!isRecord(op) || op.kind !== 'threads' || !Array.isArray(op.upserts)) return [];
  return op.upserts.flatMap((thread: unknown): CardEvent[] => {
    if (!isRecord(thread)) return [];
    const fresh = commentIdsOf(thread).filter((id) => !seen.has(id));
    fresh.forEach((id) => seen.add(id));
    const newest: unknown = Array.isArray(thread.comments) ? thread.comments.at(-1) : null;
    const threadId = str(thread, 'id');
    if (threadId === null || !isRecord(newest)) return [];
    const commentId = str(newest, 'id');
    // A thread new to this plan brings all its comments: its newest stands for them.
    if (commentId === null || !fresh.includes(commentId)) return [];
    return [
      {
        kind: 'card-comment',
        threadId,
        title: str(thread, 'title') ?? '',
        commentId,
        authorName: str(newest, 'authorName') ?? 'someone',
        text: str(newest, 'text') ?? '',
      },
    ];
  });
}

/** The ids of a card thread's comments. */
export function commentIdsOf(thread: { comments?: unknown }): string[] {
  const comments: unknown[] = Array.isArray(thread.comments) ? thread.comments : [];
  return comments.flatMap((c) => (isRecord(c) ? (str(c, 'id') ?? []) : []));
}

// The most cards one write names, a line each; past it their count alone (an import, a sprint closed).
const CARD_LINES_MAX = 10;
const cardCount = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

function cardLines({ changed, removed }: Extract<CardEvent, { kind: 'cards' }>): string[] {
  if (changed.length === 0 && removed === 0) return ['cards changed'];
  return [
    ...(changed.length > CARD_LINES_MAX
      ? [`${cardCount(changed.length)} changed`]
      : changed.map((c) => `card #${c.key} ${quoted(c.title)} changed`)),
    ...(removed > 0 ? [`${cardCount(removed)} deleted`] : []),
  ];
}

const cardCommentLine = (event: Extract<CardEvent, { kind: 'card-comment' }>): string =>
  `comment on card thread ${event.title ? quoted(event.title) : event.threadId} by ${oneLine(event.authorName)}: ${quoted(event.text)}`;

// The lines of an event on no tab, whatever is on screen.
export function cardEventLines(event: CardEvent): string[] {
  switch (event.kind) {
    case 'card-comment':
      return [cardCommentLine(event)];
    case 'cards':
      return cardLines(event);
    case 'card-types':
      return ['card types changed'];
  }
}

export const EVENTS = createRoomEvents<'project', CardEvent>({
  noun: 'project',
  elementOps: ['vote'],
  // A Sheet or a Dashboard written: its tab changed.
  tabOps: ['sheets', 'dashboard-delta'],
  ownEvents: (kind, op) => {
    if (kind === 'items') return cardsEvent(op);
    return kind === 'item-types' ? [{ kind: 'card-types' }] : null;
  },
  ownComments: ['card-comment'],
  ownLines: cardEventLines,
});
