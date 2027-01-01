// What someone else changed in a table, and that change put onto an older copy of it
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables"; blueprint "Tables").
//
// An element op carries the whole table, so an undo snapshot that took it whole took back nothing. Here the change is
// told apart cell by cell, and applied to the snapshot: a cell they changed is as they left it, any other is as the
// snapshot has it. Which row and column is which comes from table-tracks.ts. Nothing the other person wrote is ever left
// out.
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { settled, slotsOf, type Places, type Slot } from '@liveworkspace/model-core/three-copies';
import { TABLE_CELLS_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX } from './table';
import {
  colsOf,
  followTracks,
  inPlace,
  joinTracks,
  matchGrids,
  styleAt,
  textAt,
  upTo,
  type GridFields,
  type Match,
} from './table-tracks';

export type { GridFields } from './table-tracks';

type Lists<T> = readonly (readonly T[])[];

export const GRID_FIELDS = ['cells', 'cellStyles', 'rowHeights', 'colWidths'] as const;

/** Told of each part where both changed the same thing: what it is, and what the older copy held there. */
export type LeaveMine = (what: string, mine: unknown) => void;

export type TableChange = {
  before: GridFields;
  after: GridFields;
  // `after`'s rows and columns in `before`.
  match: Match;
  // Where no row or column came, went or moved: the cells whose words or look changed.
  cells: readonly (readonly [number, number])[] | null;
};

/** What an older copy held where they changed the same: whether another copy, one step further from now, held nothing else
 *  there, so that the step between the two did nothing of it. */
export abstract class HeldPart {
  abstract covers(other: unknown): boolean;
}

/** The order of its rows or columns, by their places in the table before the change. A row one of two copies lacks is no
 *  change of order. */
export class HeldOrder extends HeldPart {
  private readonly places: Places;
  constructor(places: Places) {
    super();
    this.places = places;
  }
  covers(other: unknown): boolean {
    if (!(other instanceof HeldOrder)) return false;
    const both = (a: Places, b: Places) => {
      const has = new Set(b);
      return a.filter((p) => p >= 0 && has.has(p));
    };
    return sameJsonValue(both(this.places, other.places), both(other.places, this.places));
  }
}

/** What a row or column they removed held otherwise than everyone, cell by cell, and its size. */
export class HeldCells extends HeldPart {
  private readonly parts: ReadonlyMap<number | 'size', unknown>;
  constructor(parts: ReadonlyMap<number | 'size', unknown>) {
    super();
    this.parts = parts;
  }
  covers(other: unknown): boolean {
    return (
      other instanceof HeldCells &&
      [...other.parts].every(
        ([at, v]) => this.parts.has(at) && sameJsonValue(this.parts.get(at), v),
      )
    );
  }
}

/** What changed between two copies of a table's grid, or null when nothing did. */
export function tableChange(before: GridFields, after: GridFields): TableChange | null {
  followTracks(before, after);
  if (GRID_FIELDS.every((f) => sameJsonValue(before[f], after[f]))) return null;
  const match = matchGrids(after, before);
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
  const match = matchGrids(mine, before);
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
      () => leave('rows', new HeldOrder(match.rows)),
    );
    cols = slotsOf(
      match.cols,
      change.match.cols,
      bCols,
      (c) => after.cells.some((_, r) => writtenIn(r, c)),
      () => leave('cols', new HeldOrder(match.cols)),
    );
    leaveGone(mine, before, match, change.match, leave);
    for (const r of rows) if (r.mine < 0 && r.before >= 0) leave(`row:${r.before}`, null);
    for (const c of cols) if (c.mine < 0 && c.before >= 0) leave(`col:${c.before}`, null);
    // Both emptied the table of each other's rows, or together grew it past what a save takes: theirs as it stands.
    const fits =
      rows.length <= TABLE_ROWS_MAX &&
      cols.length <= TABLE_COLS_MAX &&
      rows.length * cols.length <= TABLE_CELLS_MAX;
    if (rows.length === 0 || cols.length === 0 || !fits) {
      leave('grid', mine.cells);
      return after;
    }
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
  // The same words in other rows (a blank one they took away, another they added) are not the same table.
  const own = cells === mine.cells || joinTracks(cells, { mine, before, after }, { rows, cols });
  const out = {
    cells: own ? held(cells, mine.cells) : cells,
    cellStyles: kept(looks, mine.cellStyles, (row) => (row as unknown[]).every(none)),
    rowHeights: kept(sizes(rows, 'rowHeights'), mine.rowHeights, none),
    colWidths: kept(sizes(cols, 'colWidths'), mine.colWidths, none),
  } as GridFields;
  return GRID_FIELDS.every((f) => out[f] === mine[f]) ? mine : out;
}

/** What a patch of a table does to the table as it is now (`now`), when it was made from the one last drawn (`drawn`):
 *  somebody else's edit can land between the two, and a patch carries every cell. The very patch when nothing did. */
export function tablePatchNow<P extends Partial<GridFields>>(
  now: GridFields,
  drawn: GridFields | undefined,
  patch: P,
): P {
  if (!drawn || GRID_FIELDS.every((f) => drawn[f] === now[f])) return patch;
  const change = tableChange(drawn, { ...drawn, ...patch });
  if (!change) return {} as P;
  followTracks(drawn, now);
  const next = withTableChange(now, change, () => {});
  return Object.fromEntries(
    GRID_FIELDS.filter((f) => next[f] !== now[f]).map((f) => [f, next[f]]),
  ) as P;
}

// Told of each row or column they removed that the older copy holds otherwise: what was done there cannot come back. By
// the places everyone had, so that two copies can be told apart there (HeldCells).
function leaveGone(
  mine: GridFields,
  before: GridFields,
  at: Match,
  theirs: Match,
  leave: LeaveMine,
): void {
  const gone = (
    what: string,
    [places, kept, across]: [Places, Places, Places],
    cell: (i: number, k: number) => [number, number],
    size: 'rowHeights' | 'colWidths',
  ) => {
    const stays = new Set(kept);
    places.forEach((b, i) => {
      if (b < 0 || stays.has(b)) return;
      const held = new Map<number | 'size', unknown>();
      across.forEach((to, k) => {
        if (to < 0) return;
        const [here, there] = [cell(i, k), cell(b, to)];
        const [text, look] = [textAt(mine, ...here), styleAt(mine, ...here)];
        if (text !== textAt(before, ...there) || !sameJsonValue(look, styleAt(before, ...there)))
          held.set(to, [text, look]);
      });
      const own = mine[size]?.[i] ?? null;
      if (own !== (before[size]?.[b] ?? null)) held.set('size', own);
      if (held.size > 0) leave(`${what}:${b}`, new HeldCells(held));
    });
  };
  gone('row', [at.rows, theirs.rows, at.cols], (r, c) => [r, c], 'rowHeights');
  gone('col', [at.cols, theirs.cols, at.rows], (c, r) => [r, c], 'colWidths');
}
