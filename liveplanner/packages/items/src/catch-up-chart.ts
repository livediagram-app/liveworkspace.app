// Catch Up's chart (docs/specs/026-plan/catch-up.md "The chart"; blueprint catch-up.md C1a): the range cut into days,
// or hours when it covers under a day, in the viewer's own time, and each changed card put on the day of the change
// its kind comes from: above the line when it is moving along, below when it needs a look. Pure.

import {
  CATCH_UP_GROUPS,
  discussedRows,
  type CatchUp,
  type CatchUpComment,
  type CatchUpGroupId,
  type CatchUpRow,
} from './catch-up';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The most columns an hours chart draws: past it each column covers 2, 3 or 4 hours (DEFAULTS D196). */
export const CATCH_UP_HOUR_COLUMNS_MAX = 7;
/** The most rows of blocks a column stacks on each side of the line before a "+34" block (D197). */
export const CATCH_UP_BLOCK_ROWS_MAX = 8;
/** The same on a phone, so a busy day still leaves its cards in sight under the chart. */
export const CATCH_UP_BLOCK_ROWS_MAX_PHONE = 6;

/** What is moving along, from the line up; and what needs a look, from the line down. */
export const CATCH_UP_ABOVE = ['finished', 'new', 'other'] as const satisfies CatchUpGroupId[];
export const CATCH_UP_BELOW = ['back', 'overdue'] as const satisfies CatchUpGroupId[];

/** One column's time: `[start, end)`, a day or some hours, `last` the one now falls in. */
export type CatchUpSpan = { unit: 'day' | 'hour'; start: number; end: number; last: boolean };

/** A row with the kind it is drawn as. */
export type CatchUpKindRow = CatchUpRow & { kind: CatchUpGroupId };

export type CatchUpColumn = CatchUpSpan & {
  above: CatchUpKindRow[];
  below: CatchUpKindRow[];
  // How many comments were written in it.
  comments: number;
  // Its cards as the list under the chart shows them: overdue, back, finished, new, discussed, other.
  rows: CatchUpKindRow[];
};

const hourOf = (at: number) => new Date(at).setMinutes(0, 0, 0);

/** The chart's columns for a range, oldest first. */
export function catchUpSpans(since: number, now: number): CatchUpSpan[] {
  const out: CatchUpSpan[] = [];
  if (now - since < DAY_MS) {
    const last = hourOf(now);
    const hours = Math.max(1, Math.round((last - hourOf(since)) / HOUR_MS) + 1);
    const step = Math.ceil(hours / CATCH_UP_HOUR_COLUMNS_MAX);
    const count = Math.ceil(hours / step);
    // Counted back from now, so the last column always ends with this hour.
    for (let i = count - 1; i >= 0; i--) {
      const end = last + HOUR_MS - i * step * HOUR_MS;
      const start = Math.max(end - step * HOUR_MS, hourOf(since));
      out.push({ unit: 'hour', start, end, last: i === 0 });
    }
    return out;
  }
  const s = new Date(since);
  const midnight = (i: number) =>
    new Date(s.getFullYear(), s.getMonth(), s.getDate() + i).getTime();
  for (let i = 0; i === 0 || midnight(i) <= now; i++)
    out.push({
      unit: 'day',
      start: midnight(i),
      end: midnight(i + 1),
      last: midnight(i + 1) > now,
    });
  return out;
}

const RANK = new Map<CatchUpGroupId, number>(CATCH_UP_GROUPS.map((id, i) => [id, i]));

/** Every changed card, on the column its change falls in. A card has one block; a comment on a card whose block is on
 *  another day still lists the card, as discussed, on the day it was written. */
export function catchUpColumns(catchUp: CatchUp, since: number, now: number): CatchUpColumn[] {
  const columns = catchUpSpans(since, now).map((span): CatchUpColumn => ({
    ...span,
    above: [],
    below: [],
    comments: 0,
    rows: [],
  }));
  // A change stamped a little past now (the server's clock ahead) is the last column's.
  const at = (time: number) => columns.find((c) => time < c.end) ?? columns[columns.length - 1]!;
  const byKind = new Map(catchUp.groups.map((g) => [g.id, g.rows]));
  const place = (kinds: readonly CatchUpGroupId[], side: 'above' | 'below') => {
    for (const kind of kinds)
      for (const row of byKind.get(kind) ?? []) {
        const column = at(row.at);
        const placed = { ...row, kind };
        column[side].push(placed);
        column.rows.push(placed);
      }
  };
  place(CATCH_UP_ABOVE, 'above');
  place(CATCH_UP_BELOW, 'below');
  const said = new Map<CatchUpColumn, CatchUpComment[]>();
  for (const comment of catchUp.comments) {
    const column = at(comment.at);
    column.comments++;
    const held = said.get(column);
    if (held) held.push(comment);
    else said.set(column, [comment]);
  }
  for (const [column, comments] of said) {
    const listed = new Set(column.rows.map((r) => r.itemId));
    for (const row of discussedRows(comments))
      if (!listed.has(row.itemId)) column.rows.push({ ...row, kind: 'discussed' });
  }
  for (const column of columns)
    column.rows.sort((a, b) => RANK.get(a.kind)! - RANK.get(b.kind)! || b.at - a.at);
  return columns;
}

/** One kind's cards across every column, newest first; for Discussed, every card commented on, whatever its kind. */
export function catchUpKindRows(catchUp: CatchUp, kind: CatchUpGroupId): CatchUpKindRow[] {
  const rows =
    kind === 'discussed'
      ? discussedRows(catchUp.comments)
      : (catchUp.groups.find((g) => g.id === kind)?.rows ?? []);
  return rows.map((row) => ({ ...row, kind }));
}

/** How many of `count` blocks a side draws, `perRow` to a row, and how many its "+34" block stands for. */
export function catchUpBlocksShown(
  count: number,
  perRow: number,
  rowsMax: number = CATCH_UP_BLOCK_ROWS_MAX,
): { shown: number; more: number; rows: number } {
  const shown = Math.min(count, rowsMax * perRow);
  const more = count - shown;
  return { shown, more, rows: Math.ceil(shown / perRow) + (more ? 1 : 0) };
}
