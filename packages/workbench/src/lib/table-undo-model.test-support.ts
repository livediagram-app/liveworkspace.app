// The exact answer for undo in a canvas table two people edit: the table with an id on every row and column, and each
// edit applied by those ids (remote-op-log.tables.test.ts holds the history to it). It says what
// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables" says, and shares no code with what it checks.
import type { GridFields, Match } from '@liveworkspace/element-model/table-tracks';

type Look = { bold: true } | { bg: string } | null;
type Cell = { text: string; look: Look };
type Axis = 'rows' | 'cols';

/** A table whose rows and columns have ids: their order, what each pair holds, and their sizes. */
export type Model = {
  rows: number[];
  cols: number[];
  cells: Map<string, Cell>;
  sizes: Map<number, number>;
};

/** One edit, by id. `order` is the whole new order of the axis. */
export type Edit =
  | { kind: 'text'; r: number; c: number; text: string }
  | { kind: 'look'; r: number; c: number; look: Look }
  | { kind: 'size'; id: number; size: number }
  | { kind: 'add' | 'remove' | 'move'; axis: Axis; id: number; order: number[] };

const BLANK: Cell = { text: '', look: null };
export const key = (r: number, c: number) => `${r}:${c}`;
export const cellAt = (m: Model, r: number, c: number): Cell => m.cells.get(key(r, c)) ?? BLANK;
const copy = (m: Model): Model => ({
  rows: [...m.rows],
  cols: [...m.cols],
  cells: new Map(m.cells),
  sizes: new Map(m.sizes),
});

/** The stored table: no ids. */
export function gridOf(m: Model): Required<GridFields> {
  return {
    cells: m.rows.map((r) => m.cols.map((c) => cellAt(m, r, c).text)),
    cellStyles: m.rows.map((r) => m.cols.map((c) => cellAt(m, r, c).look)),
    rowHeights: m.rows.map((r) => m.sizes.get(r) ?? null),
    colWidths: m.cols.map((c) => m.sizes.get(c) ?? null),
  };
}

/** The edit made to the table it was made in. */
export function edited(was: Model, e: Edit): Model {
  const m = copy(was);
  if (e.kind === 'text') m.cells.set(key(e.r, e.c), { ...cellAt(m, e.r, e.c), text: e.text });
  else if (e.kind === 'look') m.cells.set(key(e.r, e.c), { ...cellAt(m, e.r, e.c), look: e.look });
  else if (e.kind === 'size') m.sizes.set(e.id, e.size);
  else m[e.axis] = [...e.order];
  return m;
}

// `id` put into `list` after the nearest one before it in `order` that is there.
function slotIn(list: number[], id: number, order: number[]): void {
  const before = order.slice(0, order.indexOf(id)).filter((x) => list.includes(x));
  list.splice(before.length ? list.indexOf(before.at(-1)!) + 1 : 0, 0, id);
}

/** Someone else's edit as an older copy takes it; `now` is the table they left. */
export function taken(mine: Model, e: Edit, now: Model): Model {
  const m = copy(mine);
  const bring = (axis: Axis, id: number) => {
    slotIn(m[axis], id, now[axis]);
    // As it stands in the table they left: a row removed here since has nothing there.
    for (const other of axis === 'rows' ? m.cols : m.rows) {
      const [r, c] = axis === 'rows' ? [id, other] : [other, id];
      const there = now.rows.includes(r) && now.cols.includes(c);
      m.cells.set(key(r, c), there ? cellAt(now, r, c) : BLANK);
    }
    const size = now.sizes.get(id);
    if (size === undefined) m.sizes.delete(id);
    else m.sizes.set(id, size);
  };
  if (e.kind === 'text') {
    const [r, c] = [m.rows.includes(e.r), m.cols.includes(e.c)];
    if ((!r || !c) && e.text === '') return mine;
    // A row or column added here since: it stays, as they left it.
    if (!r) bring('rows', e.r);
    if (!c) bring('cols', e.c);
    return edited(m, e);
  }
  if (e.kind === 'look') return m.rows.includes(e.r) && m.cols.includes(e.c) ? edited(m, e) : mine;
  if (e.kind === 'size')
    return m.rows.includes(e.id) || m.cols.includes(e.id) ? edited(m, e) : mine;
  if (e.kind === 'add') bring(e.axis, e.id);
  else if (e.kind === 'remove') {
    m[e.axis] = m[e.axis].filter((id) => id !== e.id);
    if (m[e.axis].length === 0) return now;
  } else {
    const own = m[e.axis].filter((id) => !e.order.includes(id));
    const order = m[e.axis];
    m[e.axis] = e.order.filter((id) => order.includes(id));
    for (const id of own) slotIn(m[e.axis], id, order);
  }
  return m;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Their edit and the table it left, with the ids a reader of the two stored tables gives them (`read`: each row and
 *  column of `now` in `was`). Two blank rows are the same row to anyone who reads them, so another reading is as good
 *  as long as it explains the edit; one that does not throws. */
export function asRead(was: Model, e: Edit, now: Model, read: Match, newId: number): [Edit, Model] {
  const ids = (axis: Axis, places: readonly number[]) =>
    places.map((p) => (p < 0 ? newId : was[axis][p]!));
  const [rows, cols] = [ids('rows', read.rows), ids('cols', read.cols)];
  const grid = gridOf(now);
  const out: Model = { rows, cols, cells: new Map(was.cells), sizes: new Map(was.sizes) };
  rows.forEach((r, i) =>
    cols.forEach((c, j) =>
      out.cells.set(key(r, c), {
        text: grid.cells[i]![j]!,
        look: grid.cellStyles[i]![j] as Look,
      }),
    ),
  );
  for (const [list, sizes] of [
    [rows, grid.rowHeights],
    [cols, grid.colWidths],
  ] as const)
    list.forEach((id, i) => {
      if (sizes[i] === null) out.sizes.delete(id);
      else out.sizes.set(id, sizes[i]!);
    });
  let edit = e;
  if (e.kind === 'move') {
    // A small square can read as its rows moved or its columns.
    const axis = same(rows, was.rows) ? 'cols' : 'rows';
    edit = { ...e, axis, order: out[axis] };
  } else if ('axis' in e) {
    const order = out[e.axis];
    const gone = was[e.axis].filter((id) => !order.includes(id));
    edit = { ...e, order, id: e.kind === 'add' ? newId : gone[0]! };
  }
  if (
    !same(gridOf(edited(was, edit)), grid) ||
    !same(
      [out.rows, out.cols].map((l) => new Set(l).size),
      [rows.length, cols.length],
    )
  )
    throw new Error(
      `A reading that does not explain the edit: ${JSON.stringify({ was: gridOf(was), e, grid, read })}`,
    );
  const inOrder =
    'axis' in e && e.kind !== 'move' ? was[e.axis].filter((id) => out[e.axis].includes(id)) : null;
  if (
    inOrder &&
    !same(
      inOrder,
      out[(e as { axis: Axis }).axis].filter((id) => id !== newId),
    )
  )
    throw new Error('Rows that stayed changed their order');
  return [edit, out];
}

/** Whether someone else's edit `b` touched what the edit `a` did, so that taking `a` back can leave something. */
export function touches(b: Edit, a: Edit): boolean {
  if (b.kind === 'remove') {
    if (a.kind === 'text' || a.kind === 'look') return b.id === a.r || b.id === a.c;
    return a.kind !== 'move' && a.id === b.id;
  }
  if (b.kind === 'move') return a.kind === 'move' && a.axis === b.axis;
  if (b.kind === 'size') return a.kind === 'size' && a.id === b.id;
  if (b.kind === 'text' && (a.kind === 'add' || a.kind === 'remove'))
    return b.r === a.id || b.c === a.id;
  return (
    (b.kind === 'text' || b.kind === 'look') && a.kind === b.kind && a.r === b.r && a.c === b.c
  );
}
