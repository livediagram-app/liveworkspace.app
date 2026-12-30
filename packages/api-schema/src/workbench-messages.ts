// Workbench messages (each product's docs/specs/013-workspace/workbench-embeds.md "Workbench messages", blueprint
// "Workbench messages"): the `postMessage` vocabulary between the workbench page and the tool framing it. Every message
// is `{ type, v: 1, ... }`; every field is validated and bounded on arrival, so a workbench can parse what the page
// sends with the same function the page parses what it receives.
//
// `App` is the prefix a product's types carry (`livedocuments:hello`), `Item` what its fields call an item
// (`documentId`, `documentName`, `documentCount`).

import type { AccessLevel } from './access-levels';

/** `{ documentId: Id; documentName: Name }`, named for the product's item. */
type ItemFields<Item extends string, Id, Name = Id> = Record<`${Item}Id`, Id> &
  Record<`${Item}Name`, Name>;

type WorkbenchRole = AccessLevel;
export type WorkbenchEndReason = 'expired' | 'revoked' | 'trashed' | 'refused';
type WorkbenchColourScheme = 'light' | 'dark';

export type HelloMessage<App extends string> = { type: `${App}:hello`; v: 1 };
export type HelloAckMessage<App extends string> = { type: `${App}:hello-ack`; v: 1; name: string };
export type ItemReadyMessage<App extends string, Item extends string> = {
  type: `${App}:ready`;
  v: 1;
  tabId: string;
  tabName: string;
  role: WorkbenchRole;
} & ItemFields<Item, string>;
// A workspace frame is ready once its Explorer mounts: no item yet.
export type WorkspaceReadyMessage<App extends string> = {
  type: `${App}:ready`;
  v: 1;
  scope: 'workspace';
  role: WorkbenchRole;
};
export type TabMessage<App extends string> = {
  type: `${App}:tab`;
  v: 1;
  tabId: string;
  tabName: string;
};
export type SelectionMessage<App extends string, Item extends string> = {
  type: `${App}:selection`;
  v: 1;
  tabId: string;
  rev: number;
  // 0 when nothing is selected; `reference` then reads `whole tab` (blueprint WB28).
  count: number;
  reference: string;
} & ItemFields<Item, string>;
export type RenewMessage<App extends string> = { type: `${App}:renew`; v: 1 };
export type TicketMessage<App extends string> = { type: `${App}:ticket`; v: 1; ticket: string };
export type RevealMessage<App extends string> = { type: `${App}:reveal`; v: 1; refs: string[] };
export type ThemeMessage<App extends string> = {
  type: `${App}:theme`;
  v: 1;
  colourScheme: WorkbenchColourScheme;
};
export type EndedMessage<App extends string> = {
  type: `${App}:ended`;
  v: 1;
  reason: WorkbenchEndReason;
};
// Where a workspace frame is, sent on every move. `view` is the Explorer view's name, or the item's own word.
export type PlaceMessage<App extends string, Item extends string> = {
  type: `${App}:place`;
  v: 1;
  view: string;
  folderId: string | null;
  folderName: string | null;
  tabId: string | null;
  tabName: string | null;
  role: WorkbenchRole;
} & ItemFields<Item, string | null> &
  // The items directly in the folder shown; null on every other view.
  Record<`${Item}Count`, number | null>;
export type WorkbenchOpenTarget<Item extends string> =
  { view: 'home' } | { folderId: string } | (Record<`${Item}Id`, string> & { tabId?: string });
// The workbench moves a workspace frame.
export type OpenMessage<App extends string, Item extends string> = {
  type: `${App}:open`;
  v: 1;
  to: WorkbenchOpenTarget<Item>;
};

// What every product's page sends its workbench, and what the workbench sends the page.
export type PageToWorkbench<App extends string, Item extends string> =
  | HelloMessage<App>
  | ItemReadyMessage<App, Item>
  | WorkspaceReadyMessage<App>
  | TabMessage<App>
  | SelectionMessage<App, Item>
  | RenewMessage<App>
  | EndedMessage<App>
  | PlaceMessage<App, Item>;
export type WorkbenchToPage<App extends string, Item extends string> =
  | HelloAckMessage<App>
  | TicketMessage<App>
  | RevealMessage<App>
  | ThemeMessage<App>
  | OpenMessage<App, Item>;

const KINDS = [
  'hello',
  'hello-ack',
  'ready',
  'tab',
  'selection',
  'renew',
  'ticket',
  'reveal',
  'theme',
  'ended',
  'place',
  'open',
] as const;

/** Every type a product's messages carry, in the spec's order. */
export const workbenchMessageTypes = <App extends string>(app: App) =>
  KINDS.map((kind) => `${app}:${kind}` as const);

// Which side is parsing: the page reads `to-page` messages, a workbench `to-workbench` ones. A known
// type travelling the other way is not one this side takes, so it reads as ignored.
export type WorkbenchMessageDirection = 'to-page' | 'to-workbench';

// A ref the workbench asks to reveal: an element ref the agent printed (blueprint: 1 to 64 characters).
const REF_MAX_LENGTH = 64;
// How much of an ignored message's type reaches a log line.
const IGNORED_TYPE_MAX_LENGTH = 64;

export type ParsedWorkbenchMessage<M> = M | { ignored: string } | { invalid: string };

type Fields = Record<string, unknown>;
/** A message's fields as they are kept, or null when one is out of bounds. */
export type WorkbenchFieldsReader = (m: Fields) => Fields | null;

const isString = (v: unknown): v is string => typeof v === 'string';
const isStringOrNull = (v: unknown): v is string | null => v === null || isString(v);
// An item, folder or tab id the workbench names (1 to 64 characters, as a ref).
export const isWorkbenchId = (v: unknown): v is string =>
  isString(v) && v.length >= 1 && v.length <= REF_MAX_LENGTH;
export const isWorkbenchCount = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0;
const isCountOrNull = (v: unknown): v is number | null => v === null || isWorkbenchCount(v);
export const WORKBENCH_ROLES: readonly unknown[] = ['view', 'participate', 'edit'];
const REASONS: readonly unknown[] = ['expired', 'revoked', 'trashed', 'refused'];
const SCHEMES: readonly unknown[] = ['light', 'dark'];

/** What a product binds. */
type WorkbenchMessagesBinding<App extends string, Item extends string> = {
  app: App;
  item: Item;
  // The bounds of its workbench tickets, names and selections (its api-schema's `workbench`).
  ticketPattern: RegExp;
  maxRefs: number;
  normaliseName: (name: unknown) => string | null;
  // The messages only this product has, by kind.
  toPage?: Record<string, WorkbenchFieldsReader>;
  toWorkbench?: Record<string, WorkbenchFieldsReader>;
};

/** A product's `parseWorkbenchMessage`. `Page` and `Workbench` are what each side sends. */
export function createWorkbenchMessageParser<
  App extends string,
  Item extends string,
  Page = PageToWorkbench<App, Item>,
  Workbench = WorkbenchToPage<App, Item>,
>(f: WorkbenchMessagesBinding<App, Item>) {
  const [idKey, nameKey, countKey] = [`${f.item}Id`, `${f.item}Name`, `${f.item}Count`];

  const isRefList = (v: unknown): v is string[] =>
    Array.isArray(v) &&
    v.length >= 1 &&
    v.length <= f.maxRefs &&
    v.every((r) => isString(r) && r.length >= 1 && r.length <= REF_MAX_LENGTH);

  const toWorkbench: Record<string, WorkbenchFieldsReader> = {
    hello: () => ({}),
    ready: (m) => {
      if (m.scope !== undefined) {
        return m.scope === 'workspace' && WORKBENCH_ROLES.includes(m.role)
          ? { scope: 'workspace', role: m.role }
          : null;
      }
      return isString(m[idKey]) &&
        isString(m[nameKey]) &&
        isString(m.tabId) &&
        isString(m.tabName) &&
        WORKBENCH_ROLES.includes(m.role)
        ? {
            [idKey]: m[idKey],
            [nameKey]: m[nameKey],
            tabId: m.tabId,
            tabName: m.tabName,
            role: m.role,
          }
        : null;
    },
    place: (m) =>
      isString(m.view) &&
      m.view.length >= 1 &&
      m.view.length <= REF_MAX_LENGTH &&
      isStringOrNull(m.folderId) &&
      isStringOrNull(m.folderName) &&
      isCountOrNull(m[countKey]) &&
      isStringOrNull(m[idKey]) &&
      isStringOrNull(m[nameKey]) &&
      isStringOrNull(m.tabId) &&
      isStringOrNull(m.tabName) &&
      WORKBENCH_ROLES.includes(m.role)
        ? {
            view: m.view,
            folderId: m.folderId,
            folderName: m.folderName,
            [countKey]: m[countKey],
            [idKey]: m[idKey],
            [nameKey]: m[nameKey],
            tabId: m.tabId,
            tabName: m.tabName,
            role: m.role,
          }
        : null,
    tab: (m) =>
      isString(m.tabId) && isString(m.tabName) ? { tabId: m.tabId, tabName: m.tabName } : null,
    selection: (m) =>
      isString(m[idKey]) &&
      isString(m[nameKey]) &&
      isString(m.tabId) &&
      isWorkbenchCount(m.rev) &&
      isWorkbenchCount(m.count) &&
      isString(m.reference)
        ? {
            [idKey]: m[idKey],
            [nameKey]: m[nameKey],
            tabId: m.tabId,
            rev: m.rev,
            count: m.count,
            reference: m.reference,
          }
        : null,
    renew: () => ({}),
    ended: (m) => (REASONS.includes(m.reason) ? { reason: m.reason } : null),
    ...f.toWorkbench,
  };

  function openTargetOf(to: unknown): Fields | null {
    if (typeof to !== 'object' || to === null) return null;
    const t = to as Fields;
    if (t.view === 'home') return { view: 'home' };
    if (isWorkbenchId(t.folderId)) return { folderId: t.folderId };
    if (!isWorkbenchId(t[idKey])) return null;
    if (t.tabId === undefined) return { [idKey]: t[idKey] };
    return isWorkbenchId(t.tabId) ? { [idKey]: t[idKey], tabId: t.tabId } : null;
  }

  const toPage: Record<string, WorkbenchFieldsReader> = {
    open: (m) => {
      const to = openTargetOf(m.to);
      return to === null ? null : { to };
    },
    'hello-ack': (m) => {
      const name = f.normaliseName(m.name);
      return name === null ? null : { name };
    },
    ticket: (m) =>
      isString(m.ticket) && f.ticketPattern.test(m.ticket) ? { ticket: m.ticket } : null,
    reveal: (m) => (isRefList(m.refs) ? { refs: [...m.refs] } : null),
    theme: (m) => (SCHEMES.includes(m.colourScheme) ? { colourScheme: m.colourScheme } : null),
    ...f.toPage,
  };

  function parseWorkbenchMessage(
    data: unknown,
    direction: 'to-page',
  ): ParsedWorkbenchMessage<Workbench>;
  function parseWorkbenchMessage(
    data: unknown,
    direction: 'to-workbench',
  ): ParsedWorkbenchMessage<Page>;
  function parseWorkbenchMessage(
    data: unknown,
    direction: WorkbenchMessageDirection,
  ): ParsedWorkbenchMessage<Page | Workbench>;
  function parseWorkbenchMessage(
    data: unknown,
    direction: WorkbenchMessageDirection,
  ): ParsedWorkbenchMessage<Page | Workbench> {
    const fields: Fields = typeof data === 'object' && data !== null ? (data as Fields) : {};
    const type = String(fields.type).slice(0, IGNORED_TYPE_MAX_LENGTH);
    const readers = direction === 'to-page' ? toPage : toWorkbench;
    const kind = type.startsWith(`${f.app}:`) ? type.slice(f.app.length + 1) : '';
    const read = Object.hasOwn(readers, kind) ? readers[kind] : undefined;
    if (!read || fields.v !== 1) return { ignored: type };
    const kept = read(fields);
    // The readers above answer exactly the fields the type names.
    return kept ? ({ type, v: 1, ...kept } as Page | Workbench) : { invalid: type };
  }
  return parseWorkbenchMessage;
}
