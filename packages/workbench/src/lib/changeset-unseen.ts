// Whether an agent's changeset landed where this person could see it (docs/specs/024-agents/agent-changesets.md
// "In the editor"; liveworkspace/docs/specs/011-workbench/peer-activity.md "Whose changes"). One seen landing, on the
// tab in view while the page is visible and live, gets the highlight alone; anything else also raises the toast with
// Show and Undo: a changeset on another tab, one that arrived while the page was hidden, and the catch-up of changes
// made since the page loaded (the room's catch-up replay after a reconnect, and the join check's re-read).

import { noteRoomCaughtUp } from './away-edits';

let replaying = 0;

/** Runs the room's catch-up replay: every op it hands on meanwhile arrived late, not live. After it nothing is missing
 *  here any more (away-edits.ts). */
export function duringRoomCatchUp(run: () => void): void {
  replaying += 1;
  try {
    run();
  } finally {
    replaying -= 1;
    noteRoomCaughtUp();
  }
}

/** Whether the op being handled came in the room's catch-up replay. */
export const inRoomCatchUp = (): boolean => replaying > 0;

/** Whether the page is hidden or in the background now. */
export const pageHidden = (): boolean =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden';

/** Decided once per changeset: true when it touched the tab in view while the page was visible and live. */
export function changesetLandedInView(landing: {
  tabId: string;
  activeTabId: string | null;
  hidden: boolean;
  catchUp: boolean;
}): boolean {
  return !landing.hidden && !landing.catchUp && landing.tabId === landing.activeTabId;
}

/** A changeset as the list answers it, as far as a catch-up toast reads it. */
export type ChangesetListed = {
  id: string;
  tabId: string;
  rev: number;
  author: { name: string };
  // Written through a token: an agent's (CS49).
  agent?: boolean;
  summary: string | null;
  counts: { added: number; changed: number; removed: number };
  revertOf: string | null;
  createdAt: number;
};

/**
 * Who a changeset is from, as its reveal and its toast name it: one written through a token (an agent's, `agentKey` on
 * the relay, `agent` on the list) by the agent's own name, `nameAgent(owner)` (each product's agentRowName, "Webber's
 * Agent", agent-presence.md "Presence"); one made in an editor (an Undo) by the person.
 */
export function changesetAuthorName(
  changeset: { author: { name: string }; agentKey?: string; agent?: boolean },
  nameAgent: (ownerName: string) => string,
): string {
  return changeset.agentKey || changeset.agent
    ? nameAgent(changeset.author.name)
    : changeset.author.name;
}

/** One toast of the catch-up, shaped as a live burst's toast; `touched` is unknown, so Show is not offered. */
export type CatchUpToast = {
  key: string;
  changesetIds: string[];
  count: number;
  name: string;
  summary: string | null;
  lastAt: number;
  tabId: string;
  touched: string[];
};

/**
 * The toasts for the changesets the join check found this editor behind on (`behind`: a loaded tab past its seen
 * revision), one per author, oldest first inside it, so Undo reverts them newest first as a live burst's does. A
 * revert of one this editor is undoing raises none.
 */
export function catchUpToasts(
  listed: readonly ChangesetListed[],
  behind: (tabId: string, rev: number) => boolean,
  undoing: ReadonlySet<string> = new Set(),
  nameAgent: (ownerName: string) => string = (owner) => owner,
): CatchUpToast[] {
  const byAuthor = new Map<string, CatchUpToast>();
  const missed = listed
    .filter((c) => behind(c.tabId, c.rev) && !(c.revertOf && undoing.has(c.revertOf)))
    .sort((a, b) => a.createdAt - b.createdAt || a.rev - b.rev);
  for (const c of missed) {
    const name = changesetAuthorName(c, nameAgent);
    const key = `catch-up:${name}`;
    const count = c.counts.added + c.counts.changed + c.counts.removed;
    const open = byAuthor.get(key);
    byAuthor.set(
      key,
      open
        ? {
            ...open,
            changesetIds: [...open.changesetIds, c.id],
            count: open.count + count,
            summary: c.summary,
            lastAt: c.createdAt,
            tabId: c.tabId,
          }
        : {
            key,
            changesetIds: [c.id],
            count,
            name,
            summary: c.summary,
            lastAt: c.createdAt,
            tabId: c.tabId,
            touched: [],
          },
    );
  }
  return [...byAuthor.values()];
}
