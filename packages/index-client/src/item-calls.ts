// Start a Call Here (liveworkspace/docs/specs/004-index/item-calls.md, its blueprint): a livehuddle call about any item,
// in a new browser tab. The shapes every side shares: the index's routes, livehuddle's room push and door, and the
// editors' button, pill and Meetings.

import { cutText } from '@liveworkspace/model-core/text-cut';
import { readAttempt } from './attempt';
import { callRoomOf, type CallRoom } from './call-rooms';
import type { App } from './constants';

/** How often a Space's room tells the index who is in its call: one push per settle of changes. */
export const ITEM_CALL_SETTLE_MS = 1_500;
/** Names a meeting keeps: everyone who joined, first come. */
export const ITEM_CALL_NAMES_MAX = 50;
/** A name's longest. */
export const ITEM_CALL_NAME_MAX = 80;
/** Meetings an item's read answers, newest first. */
export const ITEM_CALLS_READ_MAX = 20;
/** Knowledgebases and plans one read checks the reader's own access to. */
export const ITEM_CALL_CHECKS_MAX = 10;
/** People one Invite names. */
export const ITEM_CALL_INVITES_MAX = 10;
/** Days an invite stays in the Inbox. */
export const ITEM_CALL_INVITE_DAYS = 1;
/** A call nobody has joined yet is still the item's call for this long, so two quick presses never make two. A call
 *  that has been live and stood empty this long has ended, and a Space made by Call then goes to the Trash. */
export const ITEM_CALL_START_GRACE_MS = 120_000;
/** Spaces made by Call one quarter-hourly run of the index moves to the Trash (item-calls.md "When a call ends"). */
export const ITEM_CALL_SWEEP_MAX = 50;
/** The livehuddle template a call's Space is made from: the Document Room, its wall Screen showing the call's item. */
export const ITEM_CALL_TEMPLATE = 'document-room';
/** The apps whose items a Space's Screen can show (@liveworkspace/element-model LIVE_EMBED_APPS, restated: this package
 *  stays free of it). A call about any other app's item (a site) has the same room, its Screens left off. */
export const CALL_SCREEN_APPS: readonly App[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
];
/** The apps a site's link may be made on (one-explorer-contracts.md "A site's link"): those whose api answers one with
 *  content alone. The same five as show an item on a Screen. */
export const SITE_LINK_APPS: readonly App[] = CALL_SCREEN_APPS;
/** What a call's Space is called after its item's title. */
export const ITEM_CALL_NAME_SUFFIX = ' Call';
/** The summary page's longest body (CROSS_APP_BODY_MAX's bound) and title. */
export const ITEM_CALL_SUMMARY_MAX = 20_000;
export const ITEM_CALL_SUMMARY_TITLE_MAX = 200;
/** The app whose Spaces calls are. */
export const ITEM_CALL_APP = 'livehuddle' as const satisfies App;

// Your Calls Space (item-calls.md "Your Calls Space"): where a person's Call opens, when they chose one.
/** The `all` scope's key for it (@liveworkspace/settings ALL_SETTING_KEYS): a livehuddle Space's id, `@meeting`, `''`
 *  for A New Space, absent when never chosen. */
export const CALL_SPACE_SETTING = 'callSpace';
/** The setting's value for A New Meeting for Each Call (Work Tracker 1937), the default since Work Tracker 2032. No
 *  Space id can be it (an id has no `@`), so `readCallSpaceSetting` reads it as no Space. */
export const CALL_SPACE_MEETING = '@meeting';
/** The setting's value for A New Space for Each Call: an empty choice, never a deleted key, so it overwrites a Space an
 *  editor's own saved copy still holds. All that picking it has stored since the setting began (Work Tracker 1409), so it
 *  tells a person who chose a new Space from one who never chose. */
export const CALL_SPACE_NEW = '';
/** Where a call opens: A New Space (null), A New Meeting (`CALL_SPACE_MEETING`), or a livehuddle Space's id. */
export type CallPlace = string | null;
/** Spaces Settings › Calls lists to choose from. */
export const CALL_SPACES_LISTED = 200;
/** Days a Calls Space's call link works after its latest call started. */
export const CALL_SPACE_LINK_DAYS = 7;

/** A call as the item's readers see it: its Space, the link that lets them in, and who is in it now. */
export type ItemCall = {
  id: string;
  // Null once its Space is purged from the Trash: the meeting outlives it.
  spaceId: string | null;
  // The Space's Participant link, the way in; '' with no Space.
  link: string;
  people: number;
  names: string[];
  startedAt: number;
  endedAt: number | null;
  live: boolean;
};

/** A call as the item remembers it, with where its summary and actions went (each only for a reader who can open it). */
export type ItemMeeting = ItemCall & {
  summary: { title: string; link: string } | null;
  plan: { id: string; title: string; link: string } | null;
  // The reader started it.
  you: boolean;
  // Deleting it puts its Space, made by Call and not yet in the Trash, there (item-calls.md "Deleting a meeting").
  spaceGoes?: true;
};

export type ItemCallsRead = {
  live: ItemCall | null;
  meetings: ItemMeeting[];
  // The reader may delete the meetings that are over: an Editor of the whole item. An older index sends none.
  canDelete?: boolean;
};
/** Why a start skipped the person's Calls Space: it can't be chosen now, or it is in another item's live call. */
export type CallSpaceFallback = 'unavailable' | 'busy';
export type ItemCallStart = { call: ItemCall; started: boolean; fallback?: CallSpaceFallback };
/** A start's body: the person's Calls Space, when they chose one, or a new Meeting. Never both. */
// `room`: the room behind a new Meeting, the starter's choice (call-rooms.ts); absent from an older editor.
// `attempt`: this press's id, kept while the person tries again (attempt.ts).
export type ItemCallAsk = { space?: string; meeting?: true; room?: CallRoom; attempt?: string };

/** A Space's call, as livehuddle's editor shows it. `summaryDefault` is the host's alone. */
export type SpaceCall = {
  id: string;
  item: { app: App; id: string; title: string; link: string };
  host: boolean;
  // Held in the host's Calls Space (item-calls.md "Your Calls Space"): End Call is offered. An older index sends none.
  chosen?: boolean;
  live: boolean;
  startedAt: number;
  // Who came, first come: the summary's draft names them.
  names: string[];
  summary: { title: string; link: string } | null;
  summaryDefault: { id: string; title: string } | null;
};

/** livehuddle's room telling the index who is in a call. */
export type CallPeoplePush = { people: number; names: string[] };
// `attempt`: the same each time the host sends this summary again (attempt.ts).
export type CallSummaryAsk = {
  knowledgebase: string;
  title: string;
  body: string;
  attempt?: string;
};
export type CallInviteAsk = { people: string[] };

/** One invite in the reader's Inbox (`InboxResponse.calls`). */
export type InboxCallInvite = {
  id: string;
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  byName: string;
  at: number;
  live: boolean;
};

const ID = /^[A-Za-z0-9_:-]{1,128}$/;
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);

/** Names as a meeting keeps them: trimmed, cut, blanks and repeats dropped, at most ITEM_CALL_NAMES_MAX. */
export function callNames(raw: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const name = cutText(v.trim(), ITEM_CALL_NAME_MAX);
    if (!name || out.includes(name)) continue;
    out.push(name);
    if (out.length === ITEM_CALL_NAMES_MAX) break;
  }
  return out;
}

/** A start's body, or null when malformed. No body, or no `space` (or null), is a start with no Calls Space;
 *  `meeting: true` (and no Space) is a new Meeting, its `room` read as the setting is: one that has gone, or none, is
 *  the default, never a refused start. */
export function readItemCallAsk(raw: unknown): ItemCallAsk | null {
  if (raw === null || raw === undefined) return {};
  if (!isRecord(raw)) return null;
  const { space, meeting } = raw;
  const attempt = readAttempt(raw.attempt);
  if (attempt === null) return null;
  const named = attempt ? { attempt } : {};
  // '' is A New Space as the setting stores it (CALL_SPACE_NEW), so it asks for no Space.
  const none = space === undefined || space === null || space === '';
  if (meeting !== undefined && meeting !== null)
    return meeting === true && none ? { meeting, room: callRoomOf(raw.room), ...named } : null;
  if (none) return named;
  return isId(space) ? { space, ...named } : null;
}

/** The person's Calls Space from their preferences (the `all` scope's `callSpace`), or null for Default. */
export function readCallSpaceSetting(
  prefs: Readonly<Record<string, unknown>> | null,
): string | null {
  const value = prefs?.[CALL_SPACE_SETTING];
  return isId(value) ? value : null;
}

/** Where the person's Call opens, from their preferences: their Calls Space, null for A New Space (they stored `''`),
 *  else A New Meeting, the default (Work Tracker 2032): unset, `@meeting`, or any value that is none of these. */
export function readCallPlace(prefs: Readonly<Record<string, unknown>> | null): CallPlace {
  if (prefs?.[CALL_SPACE_SETTING] === CALL_SPACE_NEW) return null;
  return readCallSpaceSetting(prefs) ?? CALL_SPACE_MEETING;
}

/** Whether the person picked where their calls open (`''`, `@meeting` or a Space id), not left it at the default. */
export function isCallPlaceChosen(prefs: Readonly<Record<string, unknown>> | null): boolean {
  const value = prefs?.[CALL_SPACE_SETTING];
  return value === CALL_SPACE_NEW || value === CALL_SPACE_MEETING || isId(value);
}

/** A start's body for a place: `{meeting: true}` with the starter's room, `{space}`, or none for A New Space. */
export function itemCallAskFor(place: CallPlace, room?: CallRoom): ItemCallAsk {
  if (place === CALL_SPACE_MEETING) return room ? { meeting: true, room } : { meeting: true };
  return place ? { space: place } : {};
}

/** The toast a start that skipped the Calls Space answers with. */
export function callFallbackWords(fallback: CallSpaceFallback): string {
  return fallback === 'busy'
    ? 'Your Calls Space is in another call, so this call has a Space of its own.'
    : 'Your Calls Space isn’t available, so this call has a new Space. Choose another in Settings › Calls.';
}

/** The room's push, or null. */
export function readCallPeoplePush(raw: unknown): CallPeoplePush | null {
  if (!isRecord(raw)) return null;
  const { people, names } = raw;
  if (typeof people !== 'number' || !Number.isInteger(people) || people < 0 || people > 10_000)
    return null;
  if (!Array.isArray(names) || names.length > ITEM_CALL_NAMES_MAX * 4) return null;
  return { people, names: callNames(names) };
}

/** A Send Summary's body, or null. */
export function readCallSummaryAsk(raw: unknown): CallSummaryAsk | null {
  if (!isRecord(raw) || !isId(raw.knowledgebase)) return null;
  const { title, body } = raw;
  const attempt = readAttempt(raw.attempt);
  if (attempt === null) return null;
  if (typeof title !== 'string' || typeof body !== 'string') return null;
  const t = title.trim();
  if (!t || t.length > ITEM_CALL_SUMMARY_TITLE_MAX) return null;
  if (!body.trim() || body.length > ITEM_CALL_SUMMARY_MAX) return null;
  return { knowledgebase: raw.knowledgebase, title: t, body, ...(attempt ? { attempt } : {}) };
}

/** An Invite's body, or null: 1 to ITEM_CALL_INVITES_MAX people, each once. */
export function readCallInviteAsk(raw: unknown): CallInviteAsk | null {
  const people = isRecord(raw) ? raw.people : null;
  if (!Array.isArray(people) || people.length === 0 || people.length > ITEM_CALL_INVITES_MAX)
    return null;
  if (!people.every(isId)) return null;
  return { people: [...new Set(people as string[])] };
}

/** The call's tab, named for its item: Call and Join bring it back rather than open another. */
export const itemCallTabName = (itemId: string): string => `lw-call-${itemId}`;
/** The item's own tab, which Open Item in the call brings back. */
export const itemTabName = (itemId: string): string => `lw-item-${itemId}`;

/** The pill's words: "3 in Call". */
export const inCallWords = (people: number): string => `${people} in Call`;

/** The pill's hover card: "Call in progress, 3 people: Ana, Bo and Cy". */
export function callInProgressWords(call: Pick<ItemCall, 'people' | 'names'>): string {
  const head = `Call in progress, ${call.people} ${call.people === 1 ? 'person' : 'people'}`;
  const names = call.names.slice(0, 8);
  if (names.length === 0) return head;
  const more = call.names.length - names.length;
  const list =
    more > 0
      ? `${names.join(', ')} and ${more} more`
      : names.length === 1
        ? names[0]!
        : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${head}: ${list}`;
}
