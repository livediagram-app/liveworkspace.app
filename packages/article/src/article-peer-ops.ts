// A peer's article ops as an undo snapshot takes them (liveworkspace/docs/specs/011-workbench/undo-with-others.md
// "Writing"). A block travels whole, so a table whose rows or columns someone changed carried the words typed here
// before it, and an undo snapshot that took it gave nothing back. A table's put is turned into what it changed there, by
// row and column id. Any other block is one thing: changed by both, it is theirs, and the undo says so. Pure.
import { slotsOf, settled } from '@liveworkspace/model-core/three-copies';
import {
  sameArticleValue,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleRun,
} from './article-flow';
import type { ArticleOp } from './article-flow-ops';
import {
  MAX_ARTICLE_TABLE_CHARS,
  MAX_ARTICLE_TABLE_COLS,
  MAX_ARTICLE_TABLE_ROWS,
  normaliseShares,
  withTableCell,
  type ArticleTableBlock,
} from './article-table';

type Leave = (what: string, mine: unknown) => void;

const placesIn = (list: readonly { id: string }[], other: readonly { id: string }[]): number[] => {
  const at = new Map(other.map((x, i) => [x.id, i] as const));
  return list.map((x) => at.get(x.id) ?? -1);
};
const cellAt = (t: ArticleTableBlock, r: number, c: number): ArticleRun[] | undefined =>
  r < 0 || c < 0 ? undefined : t.rows[r]!.cells[c];

/** `mine`, an older copy of a table, with what changed between `before` and `after`. */
function tableWithChange(
  mine: ArticleTableBlock,
  before: ArticleTableBlock,
  after: ArticleTableBlock,
  leave: Leave,
): ArticleTableBlock {
  const id = after.id;
  const [afterRows, afterCols] = [
    placesIn(after.rows, before.rows),
    placesIn(after.cols, before.cols),
  ];
  const writtenIn = (r: number, c: number) => {
    const now = cellAt(after, r, c)!;
    return now.length > 0 && !sameArticleValue(now, cellAt(before, afterRows[r]!, afterCols[c]!));
  };
  const rows = slotsOf(
    placesIn(mine.rows, before.rows),
    afterRows,
    before.rows.length,
    (r) => after.cols.some((_, c) => writtenIn(r, c)),
    () =>
      leave(
        `${id}:rows`,
        mine.rows.map((r) => r.id),
      ),
  );
  const cols = slotsOf(
    placesIn(mine.cols, before.cols),
    afterCols,
    before.cols.length,
    (c) => after.rows.some((_, r) => writtenIn(r, c)),
    () =>
      leave(
        `${id}:cols`,
        mine.cols.map((c) => c.id),
      ),
  );
  // A row or column they removed with words of this copy's own in it, and one added here that they wrote in.
  mine.rows.forEach((row) => {
    const was = before.rows.find((r) => r.id === row.id);
    if (was && !after.rows.some((r) => r.id === row.id) && !sameArticleValue(row, was))
      leave(`${id}:row:${row.id}`, row);
  });
  for (const r of rows)
    if (r.mine < 0 && r.before >= 0) leave(`${id}:row:${before.rows[r.before]!.id}`, null);
  for (const c of cols)
    if (c.mine < 0 && c.before >= 0) leave(`${id}:col:${before.cols[c.before]!.id}`, null);
  const shares = cols.map((c) =>
    settled(mine.cols[c.mine]?.w, before.cols[c.before]?.w, after.cols[c.after]?.w, (w) =>
      leave(`${id}:width:${c.before}`, w),
    )!,
  );
  // The same columns as one of the two copies keep that copy's shares; any other mix is evened out.
  const as = (side: 'mine' | 'after', n: number) =>
    cols.length === n && cols.every((c) => c[side] >= 0);
  const widths = as('mine', mine.cols.length)
    ? shares
    : as('after', after.cols.length)
      ? cols.map((c) => after.cols[c.after]!.w)
      : normaliseShares(shares);
  const header = !before.header === !after.header ? mine.header : after.header;
  const out: ArticleTableBlock = {
    id,
    type: 'table',
    ...(header ? { header: true as const } : {}),
    cols: cols.map((c, i) => ({
      id: (after.cols[c.after] ?? mine.cols[c.mine])!.id,
      w: widths[i]!,
    })),
    rows: rows.map((r) => ({
      id: (after.rows[r.after] ?? mine.rows[r.mine])!.id,
      cells: cols.map(
        (c) =>
          settled(
            cellAt(mine, r.mine, c.mine),
            cellAt(before, r.before, c.before),
            cellAt(after, r.after, c.after),
            (runs) => leave(`${id}:cell:${r.before}:${c.before}`, runs),
          ) ?? [],
      ),
    })),
  };
  // Nothing left of it, or more than a table may hold: theirs as it stands.
  if (
    rows.length === 0 ||
    cols.length === 0 ||
    rows.length > MAX_ARTICLE_TABLE_ROWS ||
    cols.length > MAX_ARTICLE_TABLE_COLS ||
    JSON.stringify(out).length > MAX_ARTICLE_TABLE_CHARS
  ) {
    leave(`${id}:table`, mine);
    return after;
  }
  return out;
}

/** `ops` for `mine`, an older copy of the article, told against `before`, the article as everyone had it: a table's put
 *  carries only what it changed. `leave` is told of each block or cell both changed. */
export function articleOpsOnSnapshot(
  ops: readonly ArticleOp[],
  before: ArticleFlow | undefined,
  mine: ArticleFlow | undefined,
  leave: Leave,
): ArticleOp[] {
  if (!before || !mine) return [...ops];
  const index = (flow: ArticleFlow) => new Map(flow.blocks.map((b) => [b.id, b] as const));
  const [was, here] = [index(before), index(mine)];
  const told = (id: string, now: ArticleBlock | undefined) => {
    const [w, m] = [was.get(id), here.get(id)];
    if (w && m && !sameArticleValue(m, w) && !sameArticleValue(m, now)) leave(id, m);
  };
  return ops.map((op) => {
    if (op.kind === 'remove') told(op.id, undefined);
    if (op.kind === 'cell') {
      const [table, own] = [was.get(op.block), here.get(op.block)];
      if (table?.type !== 'table' || own?.type !== 'table') return op;
      const at = (b: ArticleTableBlock) =>
        b.rows.find((row) => row.id === op.row)?.cells[b.cols.findIndex((c) => c.id === op.col)];
      const [w, m] = [at(table), at(own)];
      const after = withTableCell(table, op.row, op.col, op.runs);
      // In a row or column added here since this copy, which has nowhere to put it: that row or column stays.
      const block =
        w && !m
          ? tableWithChange(own, table, after, leave)
          : withTableCell(own, op.row, op.col, op.runs);
      if (w && m && !sameArticleValue(m, w) && !sameArticleValue(m, op.runs))
        leave(`${op.block}:cell:${op.row}:${op.col}`, m);
      was.set(op.block, after);
      here.set(op.block, block);
      return w && !m ? { kind: 'put', block } : op;
    }
    if (op.kind !== 'put') return op;
    const [w, m] = [was.get(op.block.id), here.get(op.block.id)];
    if (w?.type === 'table' && m?.type === 'table' && op.block.type === 'table') {
      const block = tableWithChange(m, w, op.block, leave);
      was.set(block.id, op.block);
      here.set(block.id, block);
      return { ...op, block };
    }
    // Only moved: this copy keeps its own words there.
    if (w && m && sameArticleValue(w, op.block)) return { ...op, block: m };
    told(op.block.id, op.block);
    return op;
  });
}
