// The sidebar's views (docs/specs/030-knowledgebase/sidebar-views.md) on the wire: For You's room-only parts and
// Recent's activity log. The api keeps the log in the knowledgebase's own SQLite (apps/api/src/knowledge/
// page-activity.ts) and answers both from the room; the editor draws them (components/sidebar-views).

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
  actor: { name: string; agent: boolean };
  /** Made by the caller (an agent acting for them counts as theirs only when `agent` is false). */
  mine: boolean;
  /** The page is in the Trash now. */
  trashed: boolean;
};

/** `GET activity`: newest first; `more` when older rows exist (ask again with `before` = the last row's `at`). */
export type ActivityResponse = { entries: ActivityEntry[]; more: boolean };

/** How many rows one read answers by default, and at most. */
export const ACTIVITY_PAGE = 40;
export const ACTIVITY_PAGE_MAX = 100;
/** How long the log keeps a row, and how many it keeps at most. */
export const ACTIVITY_KEPT_DAYS = 30;
export const ACTIVITY_ROWS_MAX = 2000;

/** A Required Reading page asked of the caller. */
export type ForYouReading = { tab: string; title: string; askedAt: number; readAt?: number };
/** A watched page that others changed in the last 14 days, one a page. */
export type ForYouWatched = {
  tab: string;
  title: string;
  kinds: string[];
  /** The names of who changed it, newest first, and how many did. */
  actors: string[];
  actorCount: number;
  latestAt: number;
};
export type ForYouSuggestions = { tab: string; title: string; count: number };
export type ForYouQuestion = { key: string; question: string; asked: number; lastAt: number };

/** `GET for-you`: what only the room knows of the caller's For You (approvals and due pages come from the page list). */
export type ForYouResponse = {
  reading: ForYouReading[];
  watching: ForYouWatched[];
  /** An Editor's; empty for anyone else. */
  suggestions: ForYouSuggestions[];
  /** An Editor's or a Participant's, the five asked most; empty for a Viewer. */
  questions: ForYouQuestion[];
};

/** For You's Watching looks back this far. */
export const FOR_YOU_WATCH_DAYS = 14;
/** At most this many unanswered questions. */
export const FOR_YOU_QUESTIONS_MAX = 5;
