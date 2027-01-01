// The Trash (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "How long the Trash keeps an item"): a
// deleted item waits for as long as its space's owner's tier keeps it, 7 days on Free and 30 on Pro
// (Work Tracker 1582), and 30 for everyone with Pro off. The index stores each item's purge date as it goes in and
// sends it as `purgeAt`; these helpers read that date, and fall back to 30 days for an item that has none (one
// trashed before dates were stored, the Offline Mode Trash in a browser). Each product's api-schema adds what carries
// its own noun: the empty clean-up's window, the trashed error token and the room's close code.

import { DAY_MS } from './within-reach';

/** What Free keeps. The tier's number lives in `@liveworkspace/subscription`'s limits (`trashDays`), read from here. */
export const TRASH_DAYS_FREE = 7;
/** What Pro keep. */
export const TRASH_DAYS_PRO = 30;
/** The longest any tier keeps: what every Trash keeps with Pro off, while a tier cannot be learnt, in the Offline
 *  Mode Trash, and for an item trashed before purge dates were stored. */
export const TRASH_DAYS_MAX = TRASH_DAYS_PRO;
export const TRASH_RETENTION_MS = TRASH_DAYS_MAX * DAY_MS;

/** The header each app's delete door for API clients answers its `204` with: the purge date, epoch ms. */
export const TRASH_PURGE_AT_HEADER = 'X-Trash-Purge-At';

// Why a document is in the Trash: someone deleted it, or the clean-up moved it
// because it stayed empty. The database stores NULL for `deleted`.
export const TRASH_REASONS = ['deleted', 'empty'] as const;
export type TrashReason = (typeof TRASH_REASONS)[number];

// One row of `GET /api/trash`: a document the caller may restore or purge.
export type TrashedDocument = {
  id: string;
  name: string;
  // The team whose Trash holds it, or null for the caller's personal Trash.
  teamId: string | null;
  teamName: string | null;
  // When it was deleted, and when the daily purge becomes due (epoch ms): the index's date, by its space's tier.
  trashedAt: number;
  purgeAt: number;
  reason: TrashReason;
};

/** When the purge is due: the index's date where it gave one, else 30 days after the delete. */
export function trashPurgeDueAt(trashedAt: number, purgeAt?: number | null): number {
  return typeof purgeAt === 'number' && Number.isFinite(purgeAt)
    ? purgeAt
    : trashedAt + TRASH_RETENTION_MS;
}

/** Whether an item goes at the next clean-up: its purge date has come. The one rule for the Trash's "Removed at the next
 *  clean-up" and the count of them the index sends a space's Dashboard. */
export function isTrashExpired(trashedAt: number, now: number, purgeAt?: number | null): boolean {
  return now >= trashPurgeDueAt(trashedAt, purgeAt);
}

/** Everything a Trash orders an item by. */
export type TrashOrdered = {
  id: string;
  title: string | null;
  trashedAt: number | null;
  purgeAt?: number | null;
};

/** A Trash's order (one-explorer-contracts.md "How long the Trash keeps an item"): what goes soonest first, by each
 *  item's own purge date, then by name whatever its case, then by id. The index orders its pages so; this is for a
 *  Trash kept in the browser. */
export function compareTrashDue(a: TrashOrdered, b: TrashOrdered): number {
  const due = (i: TrashOrdered) => trashPurgeDueAt(i.trashedAt ?? 0, i.purgeAt);
  const name = (i: TrashOrdered) => (i.title ?? '').toLowerCase();
  const by = <T extends string | number>(x: T, y: T) => (x < y ? -1 : x > y ? 1 : 0);
  return by(due(a), due(b)) || by(name(a), name(b)) || by(a.id, b.id);
}

// Whole days until the purge is due, rounded up and never below zero: 30 (or 7 on Free) the moment a document is
// deleted, 1 on its last day.
export function trashDaysLeft(trashedAt: number, now: number, purgeAt?: number | null): number {
  return Math.max(0, Math.ceil((trashPurgeDueAt(trashedAt, purgeAt) - now) / DAY_MS));
}

/** What an item whose purge date has come says, wherever a Trash is drawn. */
export const TRASH_NEXT_CLEAN_UP = 'Removed at the next clean-up';

/** The days left as words count them: rounded down, so they never promise more time than is left. 0 is the last 24
 *  hours. In the first half day of its stay an item is `under` the whole stay: "under 7 days", not 6. For words alone: the order,
 *  the meter and the purge keep to the date itself. */
export function trashCountdown(
  trashedAt: number,
  now: number,
  purgeAt?: number | null,
): { days: number; under: boolean } {
  const left = Math.max(0, trashPurgeDueAt(trashedAt, purgeAt) - now) / DAY_MS;
  const stay = trashStayDays(trashedAt, purgeAt);
  const under = stay > 1 && left < stay && left > stay - 0.5;
  return { days: under ? stay : Math.floor(left), under };
}

/** "12 days left", "1 day left", "Less than a day left", "Under 7 days left" just after a delete, "Removed at the next clean-up". */
export function trashLeftWords(trashedAt: number, now: number, purgeAt?: number | null): string {
  if (isTrashExpired(trashedAt, now, purgeAt)) return TRASH_NEXT_CLEAN_UP;
  const { days, under } = trashCountdown(trashedAt, now, purgeAt);
  if (days === 0) return 'Less than a day left';
  return `${under ? 'Under ' : ''}${trashDaysWords(days)} left`;
}

/** "7 days", "1 day". */
export function trashDaysWords(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

/** The purge date a delete door's `X-Trash-Purge-At` names, or null without a usable one. */
export function purgeAtFromHeader(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** The header a delete door's 204 carries for a move into the Trash, or none for a purge. */
export function purgeAtHeaders(
  moved: { purgeAt: number } | undefined,
): Record<string, string> | undefined {
  return moved ? { [TRASH_PURGE_AT_HEADER]: String(moved.purgeAt) } : undefined;
}

/** Whole days from `now` until a purge date, never below zero: what a delete tells an agent it has to restore. */
export function daysUntilPurge(purgeAt: number, now: number): number {
  return Math.max(0, Math.ceil((purgeAt - now) / DAY_MS));
}

/** The days a delete door's answer says the item can be restored (the MCP's `restorableForDays`, the CLI's `rm`):
 *  from its `X-Trash-Purge-At`, or the longest any tier keeps from an api too old to send one. */
export function restorableDaysOf(
  headers: { get(name: string): string | null },
  now: number = Date.now(),
): number {
  const purgeAt = purgeAtFromHeader(headers.get(TRASH_PURGE_AT_HEADER));
  return purgeAt === null ? TRASH_DAYS_MAX : daysUntilPurge(purgeAt, now);
}

/** The words every agent surface gives a whole item's stay, where no single item's date is known (a tool's
 *  description): the tiers' days, in one phrase. */
export const TRASH_DAYS_PHRASE = `${TRASH_DAYS_FREE} days on Free, ${TRASH_DAYS_PRO} on Pro`;

/** The most days an item counts as leaving soon (its meter amber): a week, on Pro's 30. */
export const TRASH_SOON_DAYS_MAX = 7;

/** The whole stay an item was given, in days (at least 1): what its meter fills against. */
export function trashStayDays(trashedAt: number, purgeAt?: number | null): number {
  return Math.max(1, Math.round((trashPurgeDueAt(trashedAt, purgeAt) - trashedAt) / DAY_MS));
}

/** The days at the end of a stay in which an item is leaving soon: the last quarter, at least 1 day and at most a
 *  week. Free's 7 days give the last 2, so nothing turns amber the moment it is deleted; Pro's 30 the last 7. */
export function trashSoonWindow(stay: number): number {
  return Math.min(TRASH_SOON_DAYS_MAX, Math.max(1, Math.ceil(stay / 4)));
}

/** Whether an item is in the last part of its stay (`trashSoonWindow`): the Trash's amber, the Dashboard's "leaving
 *  soon", the same rule in the Explorer and the index. */
export function trashLeavingSoon(trashedAt: number, now: number, purgeAt?: number | null): boolean {
  return (
    trashDaysLeft(trashedAt, now, purgeAt) <= trashSoonWindow(trashStayDays(trashedAt, purgeAt))
  );
}
