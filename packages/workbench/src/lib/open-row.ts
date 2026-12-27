// Where an open row or cell went when somebody else changed the rows around it (liveworkspace/docs/specs/
// 011-workbench/label-editor.md "Someone else's change under an open editor"). A table's cell and an entity's field are
// known by their place alone, so a row added above one being typed in would put the typing in its neighbour.

/** The place of row `i` of `before` in `after`, or null when that row was taken away. Rows are compared as text. */
export function followIndex(
  before: readonly string[],
  after: readonly string[],
  i: number,
): number | null {
  const grew = after.length - before.length;
  if (grew === 0) {
    if (before[i] === after[i]) return i;
    // The same number of rows: moved, when the row stands once elsewhere, else edited in place.
    const once = (rows: readonly string[]) =>
      rows.indexOf(before[i]!) === rows.lastIndexOf(before[i]!);
    const at = after.indexOf(before[i]!);
    return at >= 0 && once(before) && once(after) ? at : i;
  }
  const shorter = Math.min(before.length, after.length);
  let head = 0;
  while (head < shorter && before[head] === after[head]) head++;
  if (i < head) return i;
  let tail = 0;
  while (
    tail < shorter - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  )
    tail++;
  if (grew > 0 || i >= before.length - tail) return i + grew;
  return null;
}

type Cells = readonly (readonly string[])[];
type CellAt = { r: number; c: number };

const rowsOf = (cells: Cells) => cells.map((row) => JSON.stringify(row));
const colsOf = (cells: Cells) =>
  (cells[0] ?? []).map((_, c) => JSON.stringify(cells.map((row) => row[c] ?? '')));

/** The place of a table's cell after its rows or columns changed, or null when its row or column was taken away. */
export function followCell(before: Cells, after: Cells, at: CellAt): CellAt | null {
  const sameRows = before.length === after.length;
  const sameCols = before[0]?.length === after[0]?.length;
  if (sameRows && sameCols) {
    const r = followIndex(rowsOf(before), rowsOf(after), at.r) ?? at.r;
    if (r !== at.r) return { r, c: at.c };
    if (JSON.stringify(before[at.r]) === JSON.stringify(after[at.r])) return at;
    return { r, c: followIndex(colsOf(before), colsOf(after), at.c) ?? at.c };
  }
  if (sameCols) {
    const r = followIndex(rowsOf(before), rowsOf(after), at.r);
    return r === null ? null : { r, c: at.c };
  }
  if (sameRows) {
    const c = followIndex(colsOf(before), colsOf(after), at.c);
    return c === null ? null : { r: at.r, c };
  }
  // Both at once (a big paste, an undo of one): nothing says where the cell went.
  return at.r < after.length && at.c < (after[0]?.length ?? 0) ? at : null;
}
