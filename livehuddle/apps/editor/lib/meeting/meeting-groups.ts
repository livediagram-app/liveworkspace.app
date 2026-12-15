// The Meeting view's arithmetic (docs/specs/012-collaboration/meetings.md "The Meeting view", "Large meetings", "One
// screen at a time"): who is in your group, the grid's shape, the page shown with the speaker kept on it, and whose
// screen is on the main stage. Pure, so the view and the call read one answer.

/** The most tiles on a page: 3 by 3 on a desktop or a tablet, 3 by 2 on a phone. */
export const MEETING_PAGE_SIZE = 9;
export const MEETING_PAGE_SIZE_PHONE = 6;

/** How many tiles a page holds. */
export const pageSizeFor = (phone: boolean): number =>
  phone ? MEETING_PAGE_SIZE_PHONE : MEETING_PAGE_SIZE;

/** The grid's columns for `count` tiles: 1 for one, 2 up to four, else 3; on a phone 1 for two or fewer, else 2. */
export function gridColumns(count: number, phone: boolean): number {
  if (phone) return count <= 2 ? 1 : 2;
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  return 3;
}

/** How many pages `count` tiles fill. */
export const pageCount = (count: number, size: number): number =>
  Math.max(1, Math.ceil(count / size));

/**
 * The ids shown on page `index` (clamped) of `ordered`, `size` a page. The speaker, when not already on it, takes the
 * page's last place, so whoever speaks is always seen.
 */
export function pageOf(
  ordered: readonly string[],
  index: number,
  size: number,
  speaker: string | null,
): string[] {
  const pages = pageCount(ordered.length, size);
  const at = Math.min(Math.max(0, index), pages - 1);
  const shown = ordered.slice(at * size, at * size + size);
  if (speaker && ordered.includes(speaker) && !shown.includes(speaker)) {
    if (shown.length >= size) shown[shown.length - 1] = speaker;
    else shown.push(speaker);
  }
  return shown;
}

/** The members' tiles in order: you first, then everyone else by name, a tie by id. */
export function orderMembers<P extends { id: string; name: string }>(
  self: P | null,
  others: readonly P[],
): P[] {
  const rest = [...others].sort(
    (a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return self ? [self, ...rest] : rest;
}

/**
 * Who shares the Meeting's one screen: of the other members sharing, the one whose call session id sorts first (the
 * same tie-break the call uses to stop the second share), else you while you share, else nobody.
 */
export function meetingSharer(
  selfId: string,
  selfSharing: boolean,
  sharers: Iterable<{ id: string; sessionId: string }>,
): string | null {
  let first: { id: string; sessionId: string } | null = null;
  for (const s of sharers) if (!first || s.sessionId < first.sessionId) first = s;
  return first ? first.id : selfSharing ? selfId : null;
}
