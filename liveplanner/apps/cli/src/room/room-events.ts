// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): each
// op the room relays becomes zero or more events, and each event one line. Pure: the names and refs a line needs
// are looked up by the caller.

import type { ChangesetCounts } from '@liveplanner/api-schema';
import { isRecord } from '@liveplanner/project';
import { oneLine } from '@liveworkspace/cli-kit/one-line';

export type RoomEvent =
  | { kind: 'comment'; tabId: string; elementId: string; authorName: string; text: string }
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
  | { kind: 'card-types' }
  | {
      kind: 'changeset';
      tabId: string;
      id: string;
      author: string;
      summary: string | null;
      counts: ChangesetCounts;
    }
  | { kind: 'element'; tabId: string; elementId: string; change: 'added' | 'changed' | 'removed' }
  | { kind: 'tab'; tabId: string }
  | { kind: 'project'; name: string; tabs: { id: string; name: string }[] };

const str = (record: Record<string, unknown>, key: string): string | null => {
  const value = record[key];
  return typeof value === 'string' ? value : null;
};

const num = (record: Record<string, unknown>, key: string): number =>
  typeof record[key] === 'number' ? record[key] : 0;

function changesetEvent(op: Record<string, unknown>, tabId: string): RoomEvent[] {
  const id = str(op, 'id');
  const author = isRecord(op.author) ? str(op.author, 'name') : null;
  const counts = isRecord(op.counts) ? op.counts : {};
  if (id === null) return [];
  return [
    {
      kind: 'changeset',
      tabId,
      id,
      author: author ?? 'someone',
      summary: str(op, 'summary'),
      counts: {
        added: num(counts, 'added'),
        changed: num(counts, 'changed'),
        removed: num(counts, 'removed'),
      },
    },
  ];
}

const ELEMENT_CHANGES = { add: 'added', update: 'changed', remove: 'removed' } as const;

function elementEvent(op: unknown, tabId: string): RoomEvent[] {
  if (!isRecord(op)) return [];
  const kind = str(op, 'kind');
  if (kind === 'reorder') return [{ kind: 'tab', tabId }];
  if (kind !== 'add' && kind !== 'update' && kind !== 'remove') return [];
  const elementId =
    kind === 'remove' ? str(op, 'id') : isRecord(op.element) ? str(op.element, 'id') : null;
  return elementId === null
    ? []
    : [{ kind: 'element', tabId, elementId, change: ELEMENT_CHANGES[kind] }];
}

// One comment change, an answer, an idea or a tick on one element. Only a new comment is a comment event; a comment
// removed, re-keyed, resolved or reopened is neither a comment nor a change (blueprint "The room stream").
function deltaEvent(op: Record<string, unknown>, tabId: string): RoomEvent[] {
  const elementId = str(op, 'elementId');
  const delta = isRecord(op.delta) ? op.delta : null;
  const kind = delta ? str(delta, 'kind') : null;
  if (elementId === null || delta === null || kind === null) return [];
  if (kind === 'comment-add') {
    const comment = isRecord(delta.comment) ? delta.comment : {};
    return [
      {
        kind: 'comment',
        tabId,
        elementId,
        authorName: str(comment, 'authorName') ?? 'someone',
        text: str(comment, 'text') ?? '',
      },
    ];
  }
  if (kind.startsWith('comment-')) return [];
  return [{ kind: 'element', tabId, elementId, change: 'changed' }];
}

// Cards one write changed or deleted. A session on one tab's link hears the write without its cards, so both may be
// empty: something changed all the same.
function cardsEvent(op: Record<string, unknown>): RoomEvent[] {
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
export function newCardComments(op: unknown, seen: Set<string>): RoomEvent[] {
  if (!isRecord(op) || op.kind !== 'threads' || !Array.isArray(op.upserts)) return [];
  return op.upserts.flatMap((thread: unknown): RoomEvent[] => {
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

function projectEvent(op: Record<string, unknown>): RoomEvent[] {
  const name = str(op, 'name');
  if (name === null || !Array.isArray(op.tabs)) return [];
  const tabs = op.tabs.flatMap((t: unknown) => {
    if (!isRecord(t)) return [];
    const id = str(t, 'id');
    const tabName = str(t, 'name');
    return id === null || tabName === null ? [] : [{ id, name: tabName }];
  });
  return [{ kind: 'project', name, tabs }];
}

export function classifyRoomOp(op: unknown): RoomEvent[] {
  if (!isRecord(op)) return [];
  const kind = str(op, 'kind');
  if (kind === 'project-meta') return projectEvent(op);
  if (kind === 'items') return cardsEvent(op);
  if (kind === 'item-types') return [{ kind: 'card-types' }];
  const tabId = str(op, 'tabId');
  if (tabId === null) return [];
  switch (kind) {
    case 'changeset':
      return changesetEvent(op, tabId);
    case 'el':
      return elementEvent(op.op, tabId);
    case 'el-delta':
      return deltaEvent(op, tabId);
    case 'vote': {
      const elementId = str(op, 'elementId');
      return elementId === null ? [] : [{ kind: 'element', tabId, elementId, change: 'changed' }];
    }
    case 'tab':
    case 'tab-meta':
    // A Sheet written: its tab changed.
    case 'sheets':
    case 'dashboard-delta':
      return [{ kind: 'tab', tabId }];
    default:
      return [];
  }
}

type CommentEvent = Extract<RoomEvent, { kind: 'comment' | 'card-comment' }>;
export type ChangeEvent = Exclude<RoomEvent, CommentEvent>;

export const isComment = (event: RoomEvent): event is CommentEvent =>
  event.kind === 'comment' || event.kind === 'card-comment';

// Whether an event is on the tab a command was narrowed to; a project's and a card's concern every tab.
export function onTab(event: RoomEvent, tabId: string | null): boolean {
  return tabId === null || !('tabId' in event) || event.tabId === tabId;
}

// What `watch` needs to name things: a tab's name, an element's ref on its tab, and the project's tabs as last
// seen (to tell a tab added, renamed or removed).
export type Names = {
  tabName(tabId: string): string;
  refOf(tabId: string, elementId: string): string;
  tabs: readonly { id: string; name: string }[];
  projectName: string;
};

const quoted = (text: string) => JSON.stringify(text);

// The most cards one write names, a line each; past it their count alone (an import, a sprint closed).
const CARD_LINES_MAX = 10;
const cardCount = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

export function cardLines({ changed, removed }: Extract<RoomEvent, { kind: 'cards' }>): string[] {
  if (changed.length === 0 && removed === 0) return ['cards changed'];
  return [
    ...(changed.length > CARD_LINES_MAX
      ? [`${cardCount(changed.length)} changed`]
      : changed.map((c) => `card #${c.key} ${quoted(c.title)} changed`)),
    ...(removed > 0 ? [`${cardCount(removed)} deleted`] : []),
  ];
}

export const cardCommentLine = (event: Extract<RoomEvent, { kind: 'card-comment' }>): string =>
  `comment on card thread ${event.title ? quoted(event.title) : event.threadId} by ${oneLine(event.authorName)}: ${quoted(event.text)}`;

function projectLines(event: Extract<RoomEvent, { kind: 'project' }>, names: Names): string[] {
  const before = new Map(names.tabs.map((t) => [t.id, t.name] as const));
  const after = new Map(event.tabs.map((t) => [t.id, t.name] as const));
  const lines: string[] = [];
  if (event.name !== names.projectName) lines.push(`project renamed ${quoted(event.name)}`);
  for (const [id, name] of after) {
    const was = before.get(id);
    if (was === undefined) lines.push(`tab ${quoted(name)} added`);
    else if (was !== name) lines.push(`tab ${quoted(name)} renamed`);
  }
  for (const [id, name] of before) if (!after.has(id)) lines.push(`tab ${quoted(name)} removed`);
  return lines;
}

// `watch`'s lines for one event (CLI33).
export function watchLines(event: RoomEvent, names: Names): string[] {
  switch (event.kind) {
    case 'changeset': {
      const { added, changed, removed } = event.counts;
      const summary = event.summary ? ` ${quoted(event.summary)}` : '';
      return [
        `changeset ${event.id} by ${oneLine(event.author)}:${summary} (+${added} ~${changed} -${removed})`,
      ];
    }
    case 'comment':
      return [
        `comment on ${names.refOf(event.tabId, event.elementId)} by ${oneLine(event.authorName)}: ${quoted(event.text)}`,
      ];
    case 'card-comment':
      return [cardCommentLine(event)];
    case 'cards':
      return cardLines(event);
    case 'card-types':
      return ['card types changed'];
    case 'element':
      return [`element ${names.refOf(event.tabId, event.elementId)} ${event.change}`];
    case 'tab':
      return [`tab ${quoted(names.tabName(event.tabId))} changed`];
    case 'project':
      return projectLines(event, names);
  }
}
