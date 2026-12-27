// What the background hands the surfaces: plain data, no tokens.
import type { AppName } from '@liveworkspace/sites';

/** One item as a card or a row shows it. */
export type ItemView = {
  id: string;
  app: AppName;
  title: string;
  url: string;
  teamId: string | null;
  updatedAt: number;
  /** When the person last opened it, where the read says; an answer kept by an older version has none. */
  openedAt?: number | null;
  summary: string | null;
  /** Who edited it within the last hour, by name, when the index knows (Home's Live Now). */
  editor: string | null;
  /** A call on it now: how many are in, and their names. */
  call: { people: number; names: string[]; link: string } | null;
};

export type Appearance = 'light' | 'dark';

/** One Inbox row as the popup and the new tab list it. */
export type InboxRowView = {
  key: string;
  kind: 'thread' | 'action' | 'call' | 'share' | 'update';
  app: AppName;
  itemId: string;
  itemTitle: string;
  tabId: string;
  elementId: string;
  who: string;
  colour: string | null;
  /** What they did, read before the item's title: "commented on", "assigned you Launch checklist on". */
  text: string;
  quote: string | null;
  at: number;
  unread: boolean;
  url: string;
  /** Reply in place: a thread whose app answers by the workspace token. */
  canReply: boolean;
  /** A call row that is still on. */
  live: boolean;
  /** The person's own move (a card they assigned themselves): listed and counted, never a browser notification. */
  own?: boolean;
};

export type InboxView = { count: number; rows: InboxRowView[] };

/** A call the person can join (extension.md "Calls from any tab"). */
export type LiveCall = {
  itemId: string;
  app: AppName;
  title: string;
  people: number;
  names: string[];
  link: string;
};

/** One line of an item's History in the side panel: who, what, any words it carried (a comment, the old name). */
export type ActivityView = {
  id: string;
  who: string;
  self: boolean;
  what: string;
  text: string | null;
  at: number;
};
