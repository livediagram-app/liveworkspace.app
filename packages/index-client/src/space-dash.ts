// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", contracts "A space's
// dashboard"): what `GET /space-dash` answers for My Work or one team, in one bounded read. Shared by the index (which
// answers it) and the Explorer (which draws it).

import type { ItemEditor } from './home-dash';
import type { Item } from './types';

/** How far a count goes: past it the answer says `more` ("999+"). */
export const SPACE_DASH_COUNT_CAP = 999;

/** The most items Recently Changed lists. */
export const SPACE_DASH_RECENT_MAX = 8;

/** The most events Activity lists. */
export const SPACE_DASH_ACTIVITY_MAX = 12;

/** How many of the last changed items Activity reads events from, and how many of each one's newest. */
export const SPACE_DASH_ACTIVITY_ITEMS = 16;
export const SPACE_DASH_EVENTS_PER_ITEM = 3;

/** "This week": the past seven days. */
export const SPACE_DASH_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** "Today", for the Changed This Week card: the past day. */
export const SPACE_DASH_DAY_MS = 24 * 60 * 60 * 1000;

/** The events a space's Activity shows: what every member may read of a team's item. Never a visitor's open or copy
 *  (the owner's History alone), nor a team's account events. */
export const SPACE_ACTIVITY_TYPES = [
  'created',
  'renamed',
  'moved',
  'restored',
  'shared',
  'unshared',
  'edited',
  'commented',
  'comment_resolved',
  'action_assigned',
  'action_done',
  'synced',
  'approval_requested',
  'approval_approved',
  'approval_changes_requested',
] as const;
export type SpaceActivityType = (typeof SPACE_ACTIVITY_TYPES)[number];

export const isSpaceActivityType = (value: unknown): value is SpaceActivityType =>
  typeof value === 'string' && (SPACE_ACTIVITY_TYPES as readonly string[]).includes(value);

/** A count up to the cap, and whether there are more. */
export type SpaceDashCount = { count: number; more: boolean };

/** One of Recently Changed's rows: the item, when it changed, and who made its newest edit. */
export type SpaceDashChange = { item: Item; editedAt: number; editor: ItemEditor | null };

/** One of Activity's rows: the event's id, what happened, when, who (as Live Now names an editor) and to which item. */
export type SpaceDashEvent = {
  id: string;
  type: SpaceActivityType;
  at: number;
  editor: ItemEditor | null;
  item: Item;
};

export type SpaceDash = {
  /** The space's live items. */
  items: SpaceDashCount;
  /** Made in the past seven days. */
  added: SpaceDashCount;
  /** Changed in the past seven days. */
  changed: SpaceDashCount;
  /** Changed in the past day. */
  today: SpaceDashCount;
  recent: SpaceDashChange[];
  activity: SpaceDashEvent[];
};

/** A count read with one row past the cap, as the answer carries it. */
export function spaceDashCount(n: number): SpaceDashCount {
  return { count: Math.min(n, SPACE_DASH_COUNT_CAP), more: n > SPACE_DASH_COUNT_CAP };
}
