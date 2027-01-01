// What a room op means to `wait` and `watch` (each product's docs/specs/015-api/blueprints/cli.md "The room stream",
// CLI33): each op the room relays becomes zero or more events, and each event one line. Pure: the names and refs a line
// needs are looked up by the caller. A product names its item and the ops only its room has.

import { isRecord } from '@liveworkspace/model-core/is-record';
import { oneLine } from '../one-line';
import { quoted } from './item';

// An event on one tab, as every product's room has them.
export type TabEvent =
  | { kind: 'comment'; tabId: string; elementId: string; authorName: string; text: string }
  | {
      kind: 'changeset';
      tabId: string;
      id: string;
      author: string;
      summary: string | null;
      counts: { added: number; changed: number; removed: number };
    }
  | { kind: 'element'; tabId: string; elementId: string; change: 'added' | 'changed' | 'removed' }
  | { kind: 'tab'; tabId: string };

// The item itself changed: its name or its tabs. `kind` is the product's noun, which `watch --json` prints.
export type ItemEvent<N extends string = string> = {
  kind: N;
  name: string;
  tabs: { id: string; name: string }[];
};

// An event only one product has; on a tab when it names one.
export type OwnEvent = { kind: string; tabId?: string };

export type RoomEvent<N extends string, Own extends OwnEvent = never> =
  TabEvent | ItemEvent<N> | Own;

// What `watch` needs to name things: a tab's name, an element's ref on its tab, and the item's tabs as last seen (to
// tell a tab added, renamed or removed).
export type Names = {
  tabName(tabId: string): string;
  refOf(tabId: string, elementId: string): string;
  tabs: readonly { id: string; name: string }[];
  itemName: string;
};

export type Op = Record<string, unknown>;

export const str = (record: Op, key: string): string | null => {
  const value = record[key];
  return typeof value === 'string' ? value : null;
};

export const num = (record: Op, key: string): number =>
  typeof record[key] === 'number' ? record[key] : 0;

function changesetEvent(op: Op, tabId: string): TabEvent[] {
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

function elementEvent(op: unknown, tabId: string): TabEvent[] {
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

// One comment change, or any other change, on one element. Only a new comment is a comment event; a comment
// removed, re-keyed, resolved or reopened is neither a comment nor a change (blueprint "The room stream").
function deltaEvent(op: Op, tabId: string): TabEvent[] {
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

// A main of the component library: every tab showing it changed.
export const componentEvents = (op: Op): TabEvent[] =>
  (Array.isArray(op.tabIds) ? op.tabIds : []).flatMap((id: unknown) =>
    typeof id === 'string' ? [{ kind: 'tab' as const, tabId: id }] : [],
  );

export type RoomEventsBinding<N extends string, Own extends OwnEvent> = {
  noun: N;
  // The product's own ops that change one element (a vote), and those that change a whole tab (a photo's layers).
  elementOps: readonly string[];
  tabOps: readonly string[];
  // Any other op of the product's own: its events, or null for an op it does not know. Null where its room has none.
  ownEvents: ((kind: string | null, op: Op) => (TabEvent | Own)[] | null) | null;
  // The kinds of its own events that are a comment, which `--for comment` waits for and `--for change` passes over.
  ownComments: readonly Own['kind'][];
  // Null for a product with no event of its own kind.
  ownLines: ((event: Own, names: Names) => string[]) | null;
};

export type RoomEvents<N extends string, Own extends OwnEvent> = ReturnType<
  typeof createRoomEvents<N, Own>
>;

const TAB_EVENTS = ['comment', 'changeset', 'element', 'tab'];

export function createRoomEvents<N extends string, Own extends OwnEvent = never>({
  noun,
  elementOps,
  tabOps,
  ownEvents,
  ownComments,
  ownLines,
}: RoomEventsBinding<N, Own>) {
  type Event = RoomEvent<N, Own>;

  // An event as the kind of thing it is, or null: TypeScript cannot tell a product's noun from another event's kind.
  const asItem = (event: Event): ItemEvent<N> | null =>
    event.kind === noun ? (event as ItemEvent<N>) : null;
  const asTab = (event: Event): TabEvent | null =>
    TAB_EVENTS.includes(event.kind) ? (event as TabEvent) : null;
  const tabOf = (event: Event): string | undefined => ('tabId' in event ? event.tabId : undefined);
  const isComment = (event: Event): boolean =>
    event.kind === 'comment' || ownComments.some((kind) => kind === event.kind);

  function itemEvent(op: Op): ItemEvent<N>[] {
    const name = str(op, 'name');
    if (name === null || !Array.isArray(op.tabs)) return [];
    const tabs = op.tabs.flatMap((t: unknown) => {
      if (!isRecord(t)) return [];
      const id = str(t, 'id');
      const tabName = str(t, 'name');
      return id === null || tabName === null ? [] : [{ id, name: tabName }];
    });
    return [{ kind: noun, name, tabs }];
  }

  function classifyRoomOp(op: unknown): Event[] {
    if (!isRecord(op)) return [];
    const kind = str(op, 'kind');
    if (kind === `${noun}-meta`) return itemEvent(op);
    const own = ownEvents?.(kind, op);
    if (own) return own;
    const tabId = str(op, 'tabId');
    if (kind === null || tabId === null) return [];
    if (kind === 'changeset') return changesetEvent(op, tabId);
    if (kind === 'el') return elementEvent(op.op, tabId);
    if (kind === 'el-delta') return deltaEvent(op, tabId);
    if (kind === 'tab' || kind === 'tab-meta' || tabOps.includes(kind))
      return [{ kind: 'tab', tabId }];
    const elementId = elementOps.includes(kind) ? str(op, 'elementId') : null;
    return elementId === null ? [] : [{ kind: 'element', tabId, elementId, change: 'changed' }];
  }

  // Whether an event is on the tab a command was narrowed to; one that names no tab concerns every tab.
  function onTab(event: Event, tabId: string | null): boolean {
    const on = tabOf(event);
    return tabId === null || on === undefined || on === tabId;
  }

  function itemLines(event: ItemEvent<N>, names: Names): string[] {
    const before = new Map(names.tabs.map((t) => [t.id, t.name] as const));
    const after = new Map(event.tabs.map((t) => [t.id, t.name] as const));
    const lines: string[] = [];
    if (event.name !== names.itemName) lines.push(`${noun} renamed ${quoted(event.name)}`);
    for (const [id, name] of after) {
      const was = before.get(id);
      if (was === undefined) lines.push(`tab ${quoted(name)} added`);
      else if (was !== name) lines.push(`tab ${quoted(name)} renamed`);
    }
    for (const [id, name] of before) if (!after.has(id)) lines.push(`tab ${quoted(name)} removed`);
    return lines;
  }

  function tabLines(event: TabEvent, names: Names): string[] {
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
      case 'element':
        return [`element ${names.refOf(event.tabId, event.elementId)} ${event.change}`];
      case 'tab':
        return [`tab ${quoted(names.tabName(event.tabId))} changed`];
    }
  }

  // `watch`'s lines for one event (CLI33).
  function watchLines(event: Event, names: Names): string[] {
    const itself = asItem(event);
    if (itself) return itemLines(itself, names);
    const onOne = asTab(event);
    return onOne ? tabLines(onOne, names) : ownLines!(event as Own, names);
  }

  return { classifyRoomOp, onTab, watchLines, isComment, asItem, asTab, tabOf };
}
