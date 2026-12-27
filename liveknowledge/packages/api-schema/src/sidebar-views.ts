// The sidebar's views (docs/specs/030-knowledgebase/sidebar-views.md) on the wire: Recent's activity log. The api keeps
// the log in the knowledgebase's own SQLite (apps/api/src/knowledge/page-activity.ts) and answers from the room; the
// editor draws it (components/sidebar-views). For You's types went with it (Work Tracker 1893).

/** What a row of the activity log says happened to a page. */
export const ACTIVITY_KINDS = [
  'saved',
  'verified',
  'suggested',
  'approved',
  'rejected',
  'moved',
  'deleted',
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const isActivityKind = (value: unknown): value is ActivityKind =>
  typeof value === 'string' && (ACTIVITY_KINDS as readonly string[]).includes(value);

/** One row of Recent: a change, or a person's saves of one page within an hour folded into one. */
export type ActivityEntry = {
  id: string;
  tab: string;
  /** The page's name now, else the name it had when the change was made. */
  title: string;
  kind: ActivityKind;
  /** How many changes the row folds (saves within the hour, edits suggested); 1 for most. */
  count: number;
  /** When the latest of them was made (ms). */
  at: number;
  /** Who made it, by the name they had then; an agent by its own name. No person's id is sent. */
  actor: {
    name: string;
    agent: boolean;
    /** For an agent, the name of the person it acted for, where anybody can name them (Work Tracker 1900). */
    owner?: string;
    /** The person's colour preference, an agent's its owner's, where they set one. */
    color?: string;
  };
  /** Made by the caller (an agent acting for them counts as theirs only when `agent` is false). */
  mine: boolean;
  /** The page is in the Trash now. */
  trashed: boolean;
};

/** `GET activity`: newest first; `more` when older rows exist (ask again with `before` = the last row's `at` and
 *  `beforeId` its `id`: many rows may share one moment). */
export type ActivityResponse = { entries: ActivityEntry[]; more: boolean };

/** How many rows one read answers by default, and at most. */
export const ACTIVITY_PAGE = 40;
export const ACTIVITY_PAGE_MAX = 100;
/** How long the log keeps a row, and how many it keeps at most. */
export const ACTIVITY_KEPT_DAYS = 30;
export const ACTIVITY_ROWS_MAX = 2000;
