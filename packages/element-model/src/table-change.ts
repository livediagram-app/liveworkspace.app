// What someone else changed in a table, and that change put onto an older copy of it
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables"; blueprint "Tables").
//
// An element op carries the whole table, so an undo snapshot that took it whole took back nothing. Here the change is
// told apart cell by cell, and applied to the snapshot: a cell they changed is as they left it, any other is as the
// snapshot has it. Rows and columns have no ids, so where their number or order differs they are matched by what is
// written in them. Pure. Nothing the other person wrote is ever left out.
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { settled, slotsOf, type Places, type Slot } from '@liveworkspace/model-core/three-copies';
import { TABLE_CELLS_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX } from './table';

type Lists<T> = readonly (readonly T[])[];

/** The fields of a table this reads and writes: they describe one grid, so they go together. */
export type GridFields = {
  cells: Lists<string>;
  cellStyles?: Lists<unknown>;
  rowHeights?: readonly (number | null)[];
  colWidths?: readonly (number | null)[];
};
export const GRID_FIELDS = ['cells', 'cellStyles', 'rowHeights', 'colWidths'] as const;

/** Told of each part where both changed the same thing: what it is, and what the older copy held there. */
export type LeaveMine = (what: string, mine: unknown) => void;

type Match = { rows: Places; cols: Places };

export type TableChange = {
  before: GridFields;
  after: GridFields;
  // `after`'s rows and columns in `before`.
  match: Match;
  // Where no row or column came, went or moved: the cells whose words or look changed.
  cells: readonly (readonly [number, number])[] | null;
};

// Most pairs of unmatched rows compared word by word (safe range 1,000 to ~100,000); past it they pair by place.
const COMPARED_PAIRS_MAX = 10_000;

const colsOf = (cells: Lists<string>): number => cells[0]?.length ?? 0;
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const inPlace = (places: Places, n: number): boolean =>
  places.length === n && places.every((p, i) => p === i);
const styleAt = (g: GridFields, r: number, c: number): unknown => g.cellStyles?.[r]?.[c] ?? null;
const textAt = (g: GridFields, r: number, c: number): string => g.cells[r]?.[c] ?? '';

// Whether two grids of one size differ in at most one cell: the common edit, which moves nothing.
function oneCellApart(a: Lists<string>, b: Lists<string>): boolean {
  let apart = 0;
  for (let r = 0; r < a.length; r++) {
    const [x, y] = [a[r]!, b[r]!];
    if (x === y) continue;
    for (let c = 0; c < x.length; c++) if (x[c] !== y[c] && ++apart > 1) return false;
  }
  return true;
}

// A row or column as it is matched: its words, blanks left out, so a blank row or column added beside it changes
// nothing about it.
type Track = { key: string; words: readonly string[] };
const trackOf = (texts: readonly string[]): Track => {
  const words = texts.filter((t) => t !== '');
  return { key: words.join('\u0000'), words };
};

function sharedWords(a: Track, b: Track): number {
  const words = new Set(b.words);
  return a.words.filter((w) => words.has(w)).length;
}

function matchTracks(a: readonly Track[], b: readonly Track[]): number[] {
  const to = new Array<number>(a.length).fill(-1);
  const free = new Set(upTo(b.length));
  const pair = (i: number, j: number) => {
    to[i] = j;
    free.delete(j);
  };
  const rest = () => upTo(a.length).filter((i) => to[i]! < 0);
  const shorter = Math.min(a.length, b.length);
  let head = 0;
  for (; head < shorter && a[head]!.key === b[head]!.key; head++) pair(head, head);
  for (let k = 1; k <= shorter - head && a.at(-k)!.key === b.at(-k)!.key; k++)
    pair(a.length - k, b.length - k);
  const sameCount = a.length === b.length;
  if (sameCount) for (const i of rest()) if (a[i]!.key === b[i]!.key) pair(i, i);
  // The same words somewhere else: it moved.
  const byKey = new Map<string, number[]>();
  for (const j of free) {
    const key = b[j]!.key;
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), j]);
  }
  for (const i of rest()) {
    const j = byKey.get(a[i]!.key)?.shift();
    if (j !== undefined) pair(i, j);
  }
  if (sameCount) {
    // As many as before: what is left was rewritten where it stands.
    for (const i of rest()) if (free.has(i)) pair(i, i);
    for (const i of rest()) pair(i, [...free][0]!);
    return to;
  }
  // Rewritten in part: the one sharing most of its words.
  const left = rest();
  if (left.length * free.size <= COMPARED_PAIRS_MAX) {
    for (const i of left) {
      let [best, most] = [-1, 0];
      for (const j of free) {
        const n = sharedWords(a[i]!, b[j]!);
        if (n > most) [best, most] = [j, n];
      }
      if (best >= 0) pair(i, best);
    }
  }
  // Rewritten whole: the one in its place, beside the same neighbour.
  for (const i of rest()) {
    const after = i === 0 ? 0 : to[i - 1]! + 1;
    const before = i === a.length - 1 ? b.length - 1 : to[i + 1]! - 1;
    if (to[i - 1] !== -1 && free.has(after)) pair(i, after);
    else if (to[i + 1] !== -1 && free.has(before)) pair(i, before);
  }
  return to;
}

function matchGrids(a: Lists<string>, b: Lists<string>): Match {
  const cols = colsOf(a);
  if (a.length === b.length && cols === colsOf(b) && oneCellApart(a, b))
    return { rows: upTo(a.length), cols: upTo(cols) };
  const columns = (g: Lists<string>) =>
    upTo(colsOf(g)).map((c) => trackOf(g.map((row) => row[c] ?? '')));
  return {
    rows: matchTracks(a.map(trackOf), b.map(trackOf)),
    cols: matchTracks(columns(a), columns(b)),
  };
}

/** What changed between two copies of a table's grid, or null when nothing did. */
export function tableChange(before: GridFields, after: GridFields): TableChange | null {
  if (GRID_FIELDS.every((f) => sameJsonValue(before[f], after[f]))) return null;
  const match = matchGrids(after.cells, before.cells);
  const still =
    inPlace(match.rows, before.cells.length) && inPlace(match.cols, colsOf(before.cells));
  if (!still) return { before, after, match, cells: null };
  const cells: [number, number][] = [];
  after.cells.forEach((row, r) => {
    row.forEach((text, c) => {
      const look = styleAt(after, r, c);
      const was = styleAt(before, r, c);
      if (text !== textAt(before, r, c) || (look !== was && !sameJsonValue(look, was)))
        cells.push([r, c]);
    });
  });
  return { before, after, match, cells };
}

const held = (v: unknown, was: unknown) => (sameJsonValue(v, was) ? was : v);

/** `mine`, an older copy of the table, with the change: `mine` itself when it changes nothing there. */
export function withTableChange(
  mine: GridFields,
  change: TableChange,
  leave: LeaveMine,
): GridFields {
  const { before, after } = change;
  const match = matchGrids(mine.cells, before.cells);
  const [bRows, bCols] = [before.cells.length, colsOf(before.cells)];
  const still = inPlace(match.rows, bRows) && inPlace(match.cols, bCols);
  let rows: Slot[];
  let cols: Slot[];
  let cells = mine.cells;
  let looks: Lists<unknown> | undefined = mine.cellStyles;
  const textOf = (at: [Slot, Slot]) => {
    const [r, c] = at;
    return settled(
      r.mine < 0 || c.mine < 0 ? undefined : textAt(mine, r.mine, c.mine),
      r.before < 0 || c.before < 0 ? undefined : textAt(before, r.before, c.before),
      r.after < 0 || c.after < 0 ? undefined : textAt(after, r.after, c.after),
      (was) => leave(`cell:${r.before}:${c.before}`, was),
    );
  };
  const lookOf = (at: [Slot, Slot]) => {
    const [r, c] = at;
    return settled(
      r.mine < 0 || c.mine < 0 ? undefined : styleAt(mine, r.mine, c.mine),
      r.before < 0 || c.before < 0 ? undefined : styleAt(before, r.before, c.before),
      r.after < 0 || c.after < 0 ? undefined : styleAt(after, r.after, c.after),
      (was) => leave(`look:${r.before}:${c.before}`, was),
    );
  };
  const same = (i: number): Slot => ({ mine: i, before: i, after: i });
  if (change.cells && still) {
    // Nothing came, went or moved on either side: only the cells they changed are written.
    rows = upTo(bRows).map(same);
    cols = upTo(bCols).map(same);
    const textRows = new Map<number, string[]>();
    const lookRows = new Map<number, unknown[]>();
    for (const [r, c] of change.cells) {
      const at: [Slot, Slot] = [rows[r]!, cols[c]!];
      const text = textOf(at)!;
      if (text !== textAt(mine, r, c)) {
        if (!textRows.has(r)) textRows.set(r, [...mine.cells[r]!]);
        textRows.get(r)![c] = text;
      }
      const look = lookOf(at);
      if (!sameJsonValue(look, styleAt(mine, r, c))) {
        if (!lookRows.has(r))
          lookRows.set(
            r,
            cols.map((col) => styleAt(mine, r, col.mine)),
          );
        lookRows.get(r)![c] = look;
      }
    }
    if (textRows.size) cells = mine.cells.map((row, r) => textRows.get(r) ?? row);
    if (lookRows.size)
      looks = mine.cells.map(
        (_, r) => lookRows.get(r) ?? mine.cellStyles?.[r] ?? cols.map(() => null),
      );
  } else {
    const writtenIn = (r: number, c: number) => {
      const [br, bc] = [change.match.rows[r]!, change.match.cols[c]!];
      const was = br < 0 || bc < 0 ? '' : textAt(before, br, bc);
      const now = textAt(after, r, c);
      return now !== '' && now !== was;
    };
    rows = slotsOf(
      match.rows,
      change.match.rows,
      bRows,
      (r) => after.cells[r]!.some((_, c) => writtenIn(r, c)),
      () => leave('rows', match.rows),
    );
    cols = slotsOf(
      match.cols,
      change.match.cols,
      bCols,
      (c) => after.cells.some((_, r) => writtenIn(r, c)),
      () => leave('cols', match.cols),
    );
    // Both emptied the table of each other's rows, or together grew it past what a save takes: theirs as it stands.
    const fits =
      rows.length <= TABLE_ROWS_MAX &&
      cols.length <= TABLE_COLS_MAX &&
      rows.length * cols.length <= TABLE_CELLS_MAX;
    if (rows.length === 0 || cols.length === 0 || !fits) {
      leave('grid', mine.cells);
      return after;
    }
    leaveGone(mine, before, match, change.match, leave);
    for (const r of rows) if (r.mine < 0 && r.before >= 0) leave(`row:${r.before}`, null);
    for (const c of cols) if (c.mine < 0 && c.before >= 0) leave(`col:${c.before}`, null);
    cells = rows.map((r) => {
      const [m, b, a] = [mine.cells[r.mine], before.cells[r.before], after.cells[r.after]];
      // Most cells are ones they did not touch: this copy's own, without asking further.
      return cols.map((c) => {
        const own = m?.[c.mine];
        return own !== undefined && b?.[c.before] === a?.[c.after] ? own : (textOf([r, c]) ?? '');
      });
    });
    if ([mine, before, after].some((g) => g.cellStyles))
      looks = rows.map((r) => cols.map((c) => lookOf([r, c]) ?? null));
  }
  // A row's height follows its words, so one they wrote in is theirs without a word; a resize is told.
  const wroteIn = new Set(change.cells?.map(([r]) => r));
  const sizes = (
    list: readonly Slot[],
    field: 'rowHeights' | 'colWidths',
  ): readonly (number | null)[] =>
    list.map((s) => {
      const at = (g: GridFields, i: number) => (i < 0 ? undefined : (g[field]?.[i] ?? null));
      return settled(at(mine, s.mine), at(before, s.before), at(after, s.after), (was) => {
        if (field === 'colWidths' || !wroteIn.has(s.before)) leave(`${field}:${s.before}`, was);
      })!;
    });
  // A list the older copy does not have stays out while it says nothing.
  const kept = (
    list: readonly unknown[] | undefined,
    was: unknown,
    blank: (v: unknown) => boolean,
  ) => (was === undefined && list?.every(blank) ? undefined : held(list, was));
  const none = (v: unknown) => v === null;
  const out = {
    cells: held(cells, mine.cells),
    cellStyles: kept(looks, mine.cellStyles, (row) => (row as unknown[]).every(none)),
    rowHeights: kept(sizes(rows, 'rowHeights'), mine.rowHeights, none),
    colWidths: kept(sizes(cols, 'colWidths'), mine.colWidths, none),
  } as GridFields;
  return GRID_FIELDS.every((f) => out[f] === mine[f]) ? mine : out;
}

// Told of each row or column they removed that the older copy has other words in: what was done there cannot come back.
function leaveGone(
  mine: GridFields,
  before: GridFields,
  at: Match,
  theirs: Match,
  leave: LeaveMine,
): void {
  const [keptRows, keptCols] = [new Set(theirs.rows), new Set(theirs.cols)];
  at.rows.forEach((b, r) => {
    if (b < 0 || keptRows.has(b)) return;
    const row = mine.cells[r]!;
    if (row.some((text, c) => at.cols[c]! >= 0 && text !== textAt(before, b, at.cols[c]!)))
      leave(`row:${b}`, row);
  });
  at.cols.forEach((b, c) => {
    if (b < 0 || keptCols.has(b)) return;
    const col = mine.cells.map((row) => row[c] ?? '');
    if (col.some((text, r) => at.rows[r]! >= 0 && text !== textAt(before, at.rows[r]!, b)))
      leave(`col:${b}`, col);
  });
}
