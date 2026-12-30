// Workbench messages (docs/specs/013-workspace/workbench-embeds.md "Workbench messages", blueprint "Workbench
// messages"): the `postMessage` vocabulary between the workbench page and the tool framing it,
// @liveworkspace/api-schema's, under this product's name.

import {
  createWorkbenchMessageParser,
  isWorkbenchCount as isCount,
  isWorkbenchId as isId,
  WORKBENCH_ROLES,
  workbenchMessageTypes,
} from '@liveworkspace/api-schema/workbench-messages';
import type * as shared from '@liveworkspace/api-schema/workbench-messages';
import {
  normaliseWorkbenchName,
  WORKBENCH_TICKET_PATTERN,
  WORKBENCH_SELECTION_MAX_REFS,
  type WorkbenchRole,
} from './workbench';

export type {
  WorkbenchEndReason,
  WorkbenchMessageDirection,
} from '@liveworkspace/api-schema/workbench-messages';

type App = 'liveplanner';
type Item = 'project';
export type HelloAckMessage = shared.HelloAckMessage<App>;
export type PlaceMessage = shared.PlaceMessage<App, Item>;
export type WorkbenchOpenTarget = shared.WorkbenchOpenTarget<Item>;

// The Inbox's card page (`/embed/card`, docs/specs/013-workspace/workbench-embeds.md "The card page"): which card the
// Inbox shows and where on it to look, and what the page says back.
export type InboxCardFocus =
  | { kind: 'card' }
  | { kind: 'thread'; threadId: string }
  | { kind: 'field'; field: string }
  | { kind: 'due' }
  | { kind: 'status'; from: string | null; to: string; by: string | null; at: number };
export type InboxFocusMessage = {
  type: 'liveplanner:inbox-focus';
  v: 1;
  cardId: string;
  focus: InboxCardFocus;
};
// R pressed in the Inbox while its list had the keyboard: the card page puts the caret in the card's reply box.
export type InboxReplyMessage = { type: 'liveplanner:inbox-reply'; v: 1 };
export type CardReadyMessage = {
  type: 'liveplanner:card-ready';
  v: 1;
  cardId: string;
  role: WorkbenchRole;
};
export type CardGoneReason = 'deleted' | 'no-access';
export type CardGoneMessage = {
  type: 'liveplanner:card-gone';
  v: 1;
  cardId: string;
  reason: CardGoneReason;
};
export type CardActedVerb = 'reply' | 'resolve' | 'edit';
export type CardActedMessage = {
  type: 'liveplanner:card-acted';
  v: 1;
  cardId: string;
  verb: CardActedVerb;
};
// The Inbox's keys pressed in the page while no field of the card has the keyboard.
export const INBOX_CARD_KEYS = ['j', 'k', 'e', 'h', 'u', 'Enter', 'Escape'] as const;
export type InboxCardKey = (typeof INBOX_CARD_KEYS)[number];
export type CardKeysMessage = { type: 'liveplanner:card-keys'; v: 1; key: InboxCardKey };

// What the page sends its workbench, and what the workbench sends the page.
export type PageToWorkbenchMessage =
  | shared.PageToWorkbench<App, Item>
  | CardReadyMessage
  | CardGoneMessage
  | CardActedMessage
  | CardKeysMessage;
export type WorkbenchToPageMessage =
  shared.WorkbenchToPage<App, Item> | InboxFocusMessage | InboxReplyMessage;

export const WORKBENCH_MESSAGE_TYPES = [
  ...workbenchMessageTypes('liveplanner'),
  'liveplanner:inbox-focus',
  'liveplanner:inbox-reply',
  'liveplanner:card-ready',
  'liveplanner:card-gone',
  'liveplanner:card-acted',
  'liveplanner:card-keys',
] as const;

const GONE: readonly unknown[] = ['deleted', 'no-access'];
const VERBS: readonly unknown[] = ['reply', 'resolve', 'edit'];
const KEYS: readonly unknown[] = INBOX_CARD_KEYS;
// A status's name, as a column names it (bounded as a tab's name is).
const NAME_MAX_LENGTH = 200;
const isName = (v: unknown): v is string =>
  typeof v === 'string' && v.length >= 1 && v.length <= NAME_MAX_LENGTH;

// A focus the Inbox names, bounded; null for anything else.
function inboxFocusOf(focus: unknown): InboxCardFocus | null {
  if (typeof focus !== 'object' || focus === null) return null;
  const f = focus as Record<string, unknown>;
  switch (f.kind) {
    case 'card':
      return { kind: 'card' };
    case 'due':
      return { kind: 'due' };
    case 'thread':
      return isId(f.threadId) ? { kind: 'thread', threadId: f.threadId } : null;
    case 'field':
      return isId(f.field) ? { kind: 'field', field: f.field } : null;
    case 'status':
      return isName(f.to) &&
        (f.from === null || isName(f.from)) &&
        (f.by === null || isName(f.by)) &&
        isCount(f.at)
        ? { kind: 'status', from: f.from, to: f.to, by: f.by, at: f.at }
        : null;
    default:
      return null;
  }
}

export const parseWorkbenchMessage = createWorkbenchMessageParser<
  App,
  Item,
  PageToWorkbenchMessage,
  WorkbenchToPageMessage
>({
  app: 'liveplanner',
  item: 'project',
  ticketPattern: WORKBENCH_TICKET_PATTERN,
  maxRefs: WORKBENCH_SELECTION_MAX_REFS,
  normaliseName: normaliseWorkbenchName,
  toPage: {
    'inbox-reply': () => ({}),
    'inbox-focus': (m) => {
      const focus = inboxFocusOf(m.focus);
      return isId(m.cardId) && focus ? { cardId: m.cardId, focus } : null;
    },
  },
  toWorkbench: {
    'card-ready': (m) =>
      isId(m.cardId) && WORKBENCH_ROLES.includes(m.role)
        ? { cardId: m.cardId, role: m.role }
        : null,
    'card-gone': (m) =>
      isId(m.cardId) && GONE.includes(m.reason) ? { cardId: m.cardId, reason: m.reason } : null,
    'card-acted': (m) =>
      isId(m.cardId) && VERBS.includes(m.verb) ? { cardId: m.cardId, verb: m.verb } : null,
    'card-keys': (m) => (KEYS.includes(m.key) ? { key: m.key } : null),
  },
});
