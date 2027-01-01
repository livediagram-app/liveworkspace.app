// Which row and column is which between two copies of a canvas table (liveworkspace/docs/specs/011-workbench/
// undo-with-others.md "Tables"). The stored table has no ids for them, so each copy held in memory is given some here,
// beside it: a copy made from another keeps its ids, and one in which a row came, went or moved says so. Any two copies
// of one table are then told apart exactly, however many edits lie between them, with nothing read from the words.
//
// The table helpers (table.ts) note what they did. Any other edit, and a peer's op, is one step from the copy before it
// and is read by a strict rule (`placesAfter`). Never stored, never sent, and gone with the copy.
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import type { Places } from '@liveworkspace/model-core/three-copies';

type Lists<T> = readonly (readonly T[])[];

/** The fields of a table that describe its grid, so they go together. */
export type GridFields = {
  cells: Lists<string>;
  cellStyles?: Lists<unknown>;
  rowHeights?: readonly (number | null)[];
  colWidths?: readonly (number | null)[];
};

/** For each row and each column of one copy, its place in another, -1 where it has none. */
export type Match = { rows: Places; cols: Places };

// `of`: the copies these ids were handed down through. Ids of two families say nothing about each other.
type Tracks = { of: object; rows: readonly number[]; cols: readonly number[] };

// By the `cells` of a copy, which every edit of a row, a column or a word makes anew.
const tracksBy = new WeakMap<object, Tracks>();
let lastId = 0;

// Most cells compared to line up rows or columns that came or went (safe range 10,000 to ~1,000,000: about 10 ns each).
// Past it, equal ends are set aside first, and what is then still too much pairs by place.
const COMPARED_CELLS_MAX = 100_000;

export const colsOf = (cells: Lists<string>): number => cells[0]?.length ?? 0;
export const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
export const styleAt = (g: GridFields, r: number, c: number): unknown =>
  g.cellStyles?.[r]?.[c] ?? null;
export const textAt = (g: GridFields, r: number, c: number): string => g.cells[r]?.[c] ?? '';
export const inPlace = (places: Places, n: number): boolean =>
  places.length === n && places.every((p, i) => p === i);

const fresh = (n: number) => Array.from({ length: n }, () => ++lastId);

function tracksOf(cells: Lists<string>): Tracks {
  let tracks = tracksBy.get(cells);
  if (!tracks) {
    tracks = { of: {}, rows: fresh(cells.length), cols: fresh(colsOf(cells)) };
    tracksBy.set(cells, tracks);
  }
  return tracks;
}

const handedDown = (ids: readonly number[], places: Places | undefined) =>
  places ? places.map((p) => (p < 0 ? ++lastId : ids[p]!)) : ids;

/** Notes that `to` was made from `from`: for each of its rows and columns the place it had there, -1 for a new one.
 *  Left out, they are the same ones. */
export function keepTracks(
  from: Lists<string>,
  to: Lists<string>,
  rows?: Places,
  cols?: Places,
): void {
  const was = tracksOf(from);
  tracksBy.set(to, {
    of: was.of,
    rows: handedDown(was.rows, rows),
    cols: handedDown(was.cols, cols),
  });
}

/** Notes what one step made of a table, unless that is known already. */
export function followTracks(from: GridFields, to: GridFields): void {
  if (from.cells === to.cells || tracksBy.get(to.cells)?.of === tracksOf(from.cells).of) return;
  const { rows, cols } = placesAfter(from, to);
  const same = (places: Places, n: number) => (inPlace(places, n) ? undefined : places);
  keepTracks(from.cells, to.cells, same(rows, from.cells.length), same(cols, colsOf(from.cells)));
}

function placesIn(ids: readonly number[], others: readonly number[]): Places {
  if (ids === others) return upTo(ids.length);
  const at = new Map(others.map((id, i) => [id, i] as const));
  return ids.map((id) => at.get(id) ?? -1);
}

function inverse(places: Places, n: number): number[] {
  const out = new Array<number>(n).fill(-1);
  places.forEach((p, i) => {
    if (p >= 0) out[p] = i;
  });
  return out;
}

/** The rows and columns of `mine` in `other`. Copies that were never one step apart here are read as if they were. */
export function matchGrids(mine: GridFields, other: GridFields): Match {
  const [a, b] = [tracksOf(mine.cells), tracksOf(other.cells)];
  if (a.of === b.of) return { rows: placesIn(a.rows, b.rows), cols: placesIn(a.cols, b.cols) };
  const { rows, cols } = placesAfter(mine, other);
  return {
    rows: inverse(rows, mine.cells.length),
    cols: inverse(cols, colsOf(mine.cells)),
  };
}

/** One row or column of a copy put together from others: its place in `mine`, or -1, and in `before` and `after`. */
type Slot = { mine: number; before: number; after: number };

/** Gives `to`, put together from three copies, its ids: the ones everyone had (`before`), else its own or theirs.
 *  Hands back whether they are `mine`'s as they stand. */
export function joinTracks(
  to: Lists<string>,
  copies: { mine: GridFields; before: GridFields; after: GridFields },
  slots: { rows: readonly Slot[]; cols: readonly Slot[] },
): boolean {
  const [mine, before, after] = [copies.mine, copies.before, copies.after].map((g) =>
    tracksOf(g.cells),
  ) as [Tracks, Tracks, Tracks];
  const ids = (list: readonly Slot[], of: 'rows' | 'cols') =>
    list.map((s) =>
      s.before >= 0 ? before[of][s.before]! : s.mine >= 0 ? mine[of][s.mine]! : after[of][s.after]!,
    );
  const [rows, cols] = [ids(slots.rows, 'rows'), ids(slots.cols, 'cols')];
  tracksBy.set(to, { of: before.of, rows, cols });
  const kept = (a: readonly number[], b: readonly number[]) =>
    a.length === b.length && a.every((id, i) => id === b[i]);
  return mine.of === before.of && kept(rows, mine.rows) && kept(cols, mine.cols);
}

// What one step made of a table's rows and columns: for each of `now`'s, its place in `was`. As many as before and no
// plain reorder: all stand in place, whatever was written in them. Another count: some came or went, the rest in order.
function placesAfter(was: GridFields, now: GridFields): Match {
  const [rowsWas, rowsNow] = [was.cells.length, now.cells.length];
  const [colsWas, colsNow] = [colsOf(was.cells), colsOf(now.cells)];
  if (rowsWas === rowsNow && colsWas === colsNow) {
    const [rows, cols] = [upTo(rowsWas), upTo(colsWas)];
    if (!couldBeReordered(was, now, rowsWas, colsWas)) return { rows, cols };
    const keys = (key: (g: GridFields, i: number) => string, list: readonly number[]) =>
      [was, now].map((g) => list.map((i) => key(g, i))) as [string[], string[]];
    const byRow =
      sameSizes(was.colWidths, now.colWidths, colsWas) &&
      keys((g, r) => rowKey(g, r, colsWas), rows);
    const byCol = sameSizes(was.rowHeights, now.rowHeights, rowsWas) && keys(colKey, cols);
    for (const read of [oneMoved, reordered]) {
      const moved = byRow && read(...byRow);
      if (moved) return { rows: moved, cols };
      const across = byCol && read(...byCol);
      if (across) return { rows, cols: across };
    }
    return { rows, cols };
  }
  const cellApart = (r: number, c: number, r2: number, c2: number) =>
    textAt(was, r, c) !== textAt(now, r2, c2) ||
    !sameJsonValue(styleAt(was, r, c), styleAt(now, r2, c2));
  const filled = (r: number, c: number) =>
    textAt(now, r, c) !== '' || styleAt(now, r, c) !== null ? 1 : 0;
  const size = (list: readonly (number | null)[] | undefined, i: number) => list?.[i] ?? null;
  const count = (n: number, is: (i: number) => boolean) => {
    let k = 0;
    for (let i = 0; i < n; i++) if (is(i)) k++;
    return k;
  };
  let rows: Places = upTo(rowsNow);
  if (rowsWas !== rowsNow) {
    const words = (g: GridFields) => g.cells.map((row) => new Set(row.filter((t) => t !== '')));
    const [wordsWas, wordsNow] = colsWas === colsNow ? [[], []] : [words(was), words(now)];
    const lacking = (a: Set<string>, b: Set<string>) => [...a].filter((w) => !b.has(w)).length;
    rows = linedUp(rowsWas, rowsNow, colsNow, {
      // Where columns came or went too, a row is known by its words alone.
      apart: (r, r2) =>
        colsWas === colsNow
          ? count(colsNow, (c) => cellApart(r, c, r2, c)) +
            (size(was.rowHeights, r) === size(now.rowHeights, r2) ? 0 : 1)
          : lacking(wordsWas[r]!, wordsNow[r2]!) + lacking(wordsNow[r2]!, wordsWas[r]!),
      filled: (r) => count(colsNow, (c) => filled(r, c) > 0),
    });
  }
  if (colsWas === colsNow) return { rows, cols: upTo(colsNow) };
  const kept = rows.flatMap((r, r2) => (r < 0 ? [] : [[r, r2] as const]));
  const cols = linedUp(colsWas, colsNow, kept.length, {
    apart: (c, c2) =>
      count(kept.length, (i) => cellApart(kept[i]![0], c, kept[i]![1], c2)) +
      (size(was.colWidths, c) === size(now.colWidths, c2) ? 0 : 1),
    filled: (c) => count(kept.length, (i) => filled(kept[i]![1], c) > 0),
  });
  return { rows, cols };
}

const sameSizes = (
  a: readonly (number | null)[] | undefined,
  b: readonly (number | null)[] | undefined,
  n: number,
) => a === b || upTo(n).every((i) => (a?.[i] ?? null) === (b?.[i] ?? null));

// A move changes two rows or two columns at the least: one typed cell, the common edit, is settled here.
function couldBeReordered(was: GridFields, now: GridFields, rows: number, cols: number): boolean {
  let [row, col] = [-1, -1];
  for (let r = 0; r < rows; r++) {
    if (was.cells[r] === now.cells[r] && was.cellStyles?.[r] === now.cellStyles?.[r]) continue;
    for (let c = 0; c < cols; c++) {
      const sameText = textAt(was, r, c) === textAt(now, r, c);
      if (sameText && sameJsonValue(styleAt(was, r, c), styleAt(now, r, c))) continue;
      if ((row >= 0 && row !== r) || (col >= 0 && col !== c)) return true;
      [row, col] = [r, c];
    }
  }
  return (
    row < 0 &&
    !(
      sameSizes(was.rowHeights, now.rowHeights, rows) &&
      sameSizes(was.colWidths, now.colWidths, cols)
    )
  );
}

// Everything a row or a column holds, its look and size included.
const rowKey = (g: GridFields, r: number, cols: number): string =>
  JSON.stringify([
    upTo(cols).map((c) => [textAt(g, r, c), styleAt(g, r, c)]),
    g.rowHeights?.[r] ?? null,
  ]);
const colKey = (g: GridFields, c: number): string =>
  JSON.stringify([
    g.cells.map((_, r) => [textAt(g, r, c), styleAt(g, r, c)]),
    g.colWidths?.[c] ?? null,
  ]);

// The places that differ, from the first to the last, or null where fewer than two do.
function placesApart(was: readonly string[], now: readonly string[]): number[] | null {
  const apart = upTo(was.length).filter((i) => was[i] !== now[i]);
  return apart.length < 2 ? null : apart;
}

// For each of `now` its place in `was` when `now` is `was` with one moved past others, by the shortest way; else null.
function oneMoved(was: readonly string[], now: readonly string[]): number[] | null {
  const apart = placesApart(was, now);
  if (!apart) return null;
  const [first, last] = [apart[0]!, apart.at(-1)!];
  const between = upTo(last - first).map((k) => first + k);
  const places = upTo(was.length);
  if (was[first] === now[last] && between.every((i) => was[i + 1] === now[i])) {
    for (const i of between) places[i] = i + 1;
    places[last] = first;
    return places;
  }
  if (was[last] === now[first] && between.every((i) => was[i] === now[i + 1])) {
    for (const i of between) places[i + 1] = i;
    places[first] = last;
    return places;
  }
  return null;
}

// The same for any other order of the same ones, as many as can be left in place; else null.
function reordered(was: readonly string[], now: readonly string[]): number[] | null {
  const apart = placesApart(was, now);
  if (!apart) return null;
  const places = upTo(was.length);
  const left = new Map<string, number[]>();
  for (const i of apart) left.set(was[i]!, [...(left.get(was[i]!) ?? []), i]);
  for (const i of apart) {
    const from = left.get(now[i]!)?.shift();
    if (from === undefined) return null;
    places[i] = from;
  }
  return places;
}

// Two lists of another length lined up in order, by the fewest edits that make the one of the other: one that came or
// went is one, each cell written in one that came is one, and so is each cell changed in one that stayed. Where two
// readings cost the same, the one that leaves more in place, from the start on. For each of `now`, its place in `was`.
function linedUp(
  was: number,
  now: number,
  across: number,
  by: { apart: (i: number, j: number) => number; filled: (j: number) => number },
): number[] {
  const places = new Array<number>(now).fill(-1);
  const shorter = Math.min(was, now);
  let head = 0;
  for (; head < shorter && by.apart(head, head) === 0; head++) places[head] = head;
  let [n, m] = [was - head, now - head];
  const tooMany = () => n * m * Math.max(1, across) > COMPARED_CELLS_MAX;
  if (tooMany())
    for (; n > 0 && m > 0 && by.apart(head + n - 1, head + m - 1) === 0; n--, m--)
      places[head + m - 1] = head + n - 1;
  if (tooMany()) {
    for (let k = 0; k < Math.min(n, m); k++) places[head + k] = head + k;
    return places;
  }
  // least[i][j]: the fewest edits from the i-th on to the j-th on.
  const wide = m + 1;
  const least = new Int32Array((n + 1) * wide);
  const apart = new Int32Array(n * wide);
  const came = upTo(m).map((j) => 1 + by.filled(head + j));
  for (let j = m - 1; j >= 0; j--) least[n * wide + j] = least[n * wide + j + 1]! + came[j]!;
  for (let i = n - 1; i >= 0; i--) {
    least[i * wide + m] = n - i;
    for (let j = m - 1; j >= 0; j--) {
      const d = by.apart(head + i, head + j);
      apart[i * wide + j] = d;
      least[i * wide + j] = Math.min(
        d + least[(i + 1) * wide + j + 1]!,
        1 + least[(i + 1) * wide + j]!,
        came[j]! + least[i * wide + j + 1]!,
      );
    }
  }
  for (let [i, j] = [0, 0]; i < n && j < m;) {
    const best = least[i * wide + j]!;
    if (best === apart[i * wide + j]! + least[(i + 1) * wide + j + 1]!) {
      places[head + j++] = head + i++;
    } else if (best === 1 + least[(i + 1) * wide + j]!) i++;
    else j++;
  }
  return places;
}
