// The Trash's days and its space (TrashPane.tsx, the editor panel's TrashSection.tsx): plain helpers, kept apart from
// the Trash's view, which loads from its own chunk (lazy-panes.ts).
//
// How long an item waits is its space's owner's tier's (one-explorer-contracts.md "How long the Trash keeps an item",
// Work Tracker 1582): each row counts to the index's own `purgeAt`, and an item without one (an older index, the
// Offline Mode Trash in this browser) to 30 days after it went.

import type { ShownItem } from '../data/overlay';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import {
  TRASH_DAYS_FREE,
  TRASH_DAYS_MAX,
  TRASH_DAYS_PHRASE,
  TRASH_NEXT_CLEAN_UP,
  trashDaysLeft,
  trashLeavingSoon,
  trashLeftWords,
  trashSoonWindow,
  trashStayDays,
} from '@liveworkspace/api-schema/trash';
import type { Tier } from '@liveworkspace/subscription';
import { ownSpaceName } from '@liveworkspace/ui/own-space';

/** What the Offline Mode Trash keeps, on every tier: nothing in this browser knows one. */
export const TRASH_DAYS = TRASH_DAYS_MAX;

type Dated = Pick<ShownItem, 'trashedAt' | 'purgeAt'>;

/** Whose Trash a space's is, for its card's header: My Work's (`team` null) or a team's by name. */
export function trashSpace(
  team: string | null,
  teamName: (id: string | null) => string | null,
): { key: string; title: string } {
  if (team === null) return { key: 'mine', title: ownSpaceName() };
  return { key: `team:${team}`, title: teamName(team) ?? 'Team' };
}

/** "Deleted 3 Oct", or why an empty item was tidied away. */
export function trashedOnLabel(item: Pick<ShownItem, 'trashedAt' | 'trashReason'>): string {
  const on = DAY_MONTH.format(item.trashedAt ?? 0);
  return item.trashReason === 'empty' ? `Moved here ${on} because it was empty` : `Deleted ${on}`;
}

/** Whole days left before the daily clean-up removes it, rounded up for the meter, never below 0: to its own date where the index gave one. */
export function daysLeft(trashedAt: number, now: number, purgeAt?: number | null): number {
  return trashDaysLeft(trashedAt, now, purgeAt);
}

/** What an item whose date has come says, wherever the Trash is drawn. */
export const NEXT_CLEAN_UP = TRASH_NEXT_CLEAN_UP;

/** The days left as the Dashboard's card and Offline's Trash say them: the deleted card's words too. */
export const daysLeftLabel = trashLeftWords;

/** The whole stay an item was given, in days (at least 1): what its meter fills against. */
export function staySpan(item: Dated, now: number): number {
  return trashStayDays(item.trashedAt ?? now, item.purgeAt);
}

/**
 * How long this space's Trash keeps what is deleted now, for its box: the space's tier where it is known, else the stay
 * the newest item was given, else null (nothing says). Free keeps 7, every other tier 30.
 */
export function trashKeepDays(
  tier: Tier | null,
  items: readonly Dated[],
  now: number,
): number | null {
  if (tier !== null) return tier === 'free' ? TRASH_DAYS_FREE : TRASH_DAYS_MAX;
  let newest: Dated | null = null;
  for (const item of items) {
    if (item.trashedAt === null) continue;
    if (newest === null || item.trashedAt > (newest.trashedAt ?? 0)) newest = item;
  }
  return newest ? staySpan(newest, now) : null;
}

/** The days at the end of an item's stay in which it is leaving soon (the shared rule, `trashSoonWindow`). */
export const soonWindow = trashSoonWindow;

/** Whether an item is in the last part of its stay: the same rule the index counts the Dashboard's by. */
export function leavingSoon(item: Dated, now: number): boolean {
  return trashLeavingSoon(item.trashedAt ?? now, now, item.purgeAt);
}

/** "Kept for 7 days". */
export function keptForLabel(days: number): string {
  return `Kept for ${days === 1 ? '1 day' : `${days} days`}`;
}

/** The box's title, its days null while nothing says whose plan the space is on. */
export function trashTitle(days: number | null): string {
  if (days === null) return `Kept for ${TRASH_DAYS_PHRASE}`;
  return `Kept for ${days === 1 ? '1 Day' : `${days} Days`}`;
}
/** The box's line: what happens then, and what Restore does. */
export const TRASH_LINE = 'Then removed for good. Restoring an item puts it back where it was.';

/** Pro's offer inside the box, on Free. Its line over a Trash that holds something is what the index does when a space
 *  gets Pro: it moves what is already there out to 30 days (trash-retention.ts `extendTrashDates`). */
export const TRASH_OFFER_TITLE = `${TRASH_DAYS_MAX} Days With Pro`;
export const trashOfferLine = (empty: boolean): string =>
  empty ? 'Three more weeks to change your mind.' : 'What’s in here now gets the longer stay too.';

/** An empty Trash's line. */
export function trashEmptyLine(days: number | null): string {
  const stay = days === null ? TRASH_DAYS_PHRASE : days === 1 ? '1 day' : `${days} days`;
  return `Delete an item and it waits here for ${stay}, so you can restore it.`;
}

/** The list's header: how many the Trash holds ("12+ items" while more pages wait). */
export function trashCountLabel(count: number, more: boolean): string {
  return `${count.toLocaleString()}${more ? '+' : ''} ${count === 1 && !more ? 'item' : 'items'}`;
}

/** How many are in the last part of their stay, each by its own (soonWindow). */
export function trashSoonCount(items: readonly Dated[], now: number): number {
  let soon = 0;
  for (const item of items) if (leavingSoon(item, now)) soon += 1;
  return soon;
}
