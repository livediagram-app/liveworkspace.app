// The new tab's Due Today (extension.md "New tab"): the person's open cards due today or before, from the Inbox's
// assigned cards (one read, the same the Explorer's My Cards reads), the most overdue first.
import type { InboxAction } from '@liveworkspace/index-client';
import { dueDayOf } from '@liveworkspace/index-client/action-due';
import { isAppName, type AppName } from '@liveworkspace/sites';
import { itemUrl } from '../shared/apps';
import { fromIndex, type Api } from './api';

export const DUE_MAX = 6;

export type DueCard = {
  key: string;
  app: AppName;
  itemId: string;
  itemTitle: string;
  title: string;
  /** The card's number as its plan shows it ("WI-100"), when known. */
  ref: string | null;
  column: { name: string; color: string | null } | null;
  overdue: boolean;
  url: string;
};

/** The card's own place in its plan, as the Explorer's My Cards opens it: over the board that shows it, or alone when
 *  no board does. */
function cardHash(card: NonNullable<InboxAction['card']>, elementId: string): string {
  const hash = new URLSearchParams();
  if (card.board) hash.set('t', card.board.tabId);
  hash.set('item', card.id ?? elementId);
  return `#${hash}`;
}

/** The viewer's open cards due on or before `now`'s day, oldest due first. Linear in the Inbox's actions. */
export function dueToday(
  actions: readonly InboxAction[],
  viewer: string,
  now = Date.now(),
): DueCard[] {
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  const today = end.getTime();
  const due: { card: DueCard; at: number }[] = [];
  for (const a of actions) {
    const card = a.card;
    if (
      !card ||
      a.status !== 'open' ||
      a.assigneeId !== viewer ||
      card.column?.done ||
      !isAppName(a.app)
    )
      continue;
    const day = dueDayOf(card.due)?.getTime();
    if (day === undefined || day > today) continue;
    due.push({
      at: day,
      card: {
        key: `${a.itemId}:${a.actionId}`,
        app: a.app,
        itemId: a.itemId,
        itemTitle: a.itemTitle,
        title: card.title,
        ref: card.ref ?? null,
        column: card.column ? { name: card.column.name, color: card.column.color ?? null } : null,
        overdue: day < today,
        url: `${itemUrl(a.app, a.itemId)}${cardHash(card, a.elementId)}`,
      },
    });
  }
  return due
    .sort((x, y) => x.at - y.at)
    .slice(0, DUE_MAX)
    .map((d) => d.card);
}

export function createDue(api: Api) {
  return {
    /** The person's cards due today; `viewer` is their account id (the session's `sub`). */
    async dueCards(arg: { viewer: string }): Promise<DueCard[]> {
      const data = await api.index.inbox({ limit: 100 }).catch(fromIndex);
      return dueToday(data.actions, arg.viewer);
    },
  };
}
