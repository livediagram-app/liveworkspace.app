// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", contracts "A space's
// dashboard"): what `GET /space-dash` answers for My Work or one team, in one bounded read. Shared by the index (which
// answers it) and the Explorer (which draws it).

import type { ItemEditor, ItemPresence, LiveNowItem } from './home-dash';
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

/** The most of the Trash's items the Trash card lists, the soonest due first (Work Tracker 1687). */
export const SPACE_DASH_TRASH_MAX = 4;
/** How many of a space's trashed items the due order and "leaving soon" walk, the longest there first. */
export const SPACE_DASH_TRASH_SCAN = 2000;
/** How far a space's archived items are counted: its Archive tab only asks whether there are any, and keeps the number
 *  right as the Explorer brings a few back (blueprints/archive.md "The tab"). */
export const SPACE_DASH_ARCHIVED_CAP = 20;
/** The most Most Used rows a space's Dashboard lists. */
export const SPACE_DASH_USED_MAX = 6;

/** The most items with a share link the Shared by Link card holds (five shown, the rest unfolded in place). */
export const SPACE_DASH_LINKS_MAX = 20;
/** How many of a space's last changed items the share links are looked for on. */
export const SPACE_DASH_LINK_SCAN = 5000;
/** A link expiring within this long is one to look at. */
export const SPACE_DASH_LINK_EXPIRING_MS = 7 * 24 * 60 * 60 * 1000;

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

/** The space's Trash, as its Trash tab lists it (Work Tracker 1687). */
export type SpaceDashTrash = {
  count: SpaceDashCount;
  /** How many go at the next clean-up (`isTrashExpired`), counted over the whole Trash, `more` past the most the index
   *  walks (Work Tracker 2090). Absent from an older index. */
  due?: SpaceDashCount;
  /** How many are leaving soon (the Trash's amber rule), and when the last of those is due (epoch ms). */
  soon: number;
  soonBy: number | null;
  /** When the next goes (epoch ms), or null for an empty Trash. */
  nextAt: number | null;
  /** The next to go, the soonest first. */
  items: Item[];
};

/** A share link's level, as the Shared by Link card counts an item: its most open link. */
export type SpaceDashLinkLevel = 'edit' | 'participate' | 'view';

/** One of Shared by Link's rows: the item, its most open link and its soonest expiry. */
export type SpaceDashLink = {
  item: Item;
  level: SpaceDashLinkLevel;
  /** Any of its links is a Community post's public one. */
  public: boolean;
  expiresAt: number | null;
};

/** The space's items open by a live share link, each counted once by its most open link (Work Tracker 1687). */
export type SpaceDashLinks = {
  files: number;
  edit: number;
  participate: number;
  view: number;
  public: number;
  items: SpaceDashLink[];
};

/** The space's own files, which its File Storage counts beside its pictures: every one still kept, so its Trash's and
 *  Archive's too (006-media/files.md "Size and storage"). */
export type SpaceDashFiles = { count: number; bytes: number };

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
  /** Absent from an index older than Work Tracker 1687. */
  trash?: SpaceDashTrash;
  links?: SpaceDashLinks;
  /** What is in the space's Archive, for its Archive tab (blueprints/archive.md). Absent from an older index. */
  archived?: SpaceDashCount;
  /** Live Now on a space's Dashboard: its items changed in the past hour. Absent from an older index. */
  live?: LiveNowItem[];
  /** The person's pins in this space, in their order; absent from an older index. */
  pins?: Item[];
  /** The person's most opened items in this space over the past 14 days; absent from an older index. */
  used?: { item: Item; opens: number }[];
  /** The live calls on the answer's items, by item id; absent from an older index. */
  calls?: Record<string, ItemPresence>;
  /** Absent from an index older than files. */
  files?: SpaceDashFiles;
};

/** A count read with one row past the cap, as the answer carries it. */
export function spaceDashCount(n: number, cap = SPACE_DASH_COUNT_CAP): SpaceDashCount {
  return { count: Math.min(n, cap), more: n > cap };
}
