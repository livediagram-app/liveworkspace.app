import { describe, expect, it, vi } from 'vitest';
import type { ArticleBlock, ArticleFlow } from './article-flow';
import { applyArticleOps, diffArticleFlow, type ArticleOp } from './article-flow-ops';
import { articleOpsOnSnapshot } from './article-peer-ops';
import { MAX_ARTICLE_TABLE_ROWS, type ArticleTableBlock } from './article-table';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Writing".

// A table from rows like `r1:a|b`, its columns `c1`, `c2`, ... unless named.
function table(rows: string[], cols?: string[], more: Partial<ArticleTableBlock> = {}) {
  const width = rows[0] ? rows[0].split(':')[1]!.split('|').length : 0;
  const ids = cols ?? Array.from({ length: width }, (_, i) => `c${i + 1}`);
  return {
    id: 't',
    type: 'table',
    cols: ids.map((id) => ({ id, w: 1 / ids.length })),
    rows: rows.map((row) => {
      const [id, cells] = row.split(':') as [string, string];
      return { id, cells: cells.split('|').map((t) => (t ? [{ text: t }] : [])) };
    }),
    ...more,
  } as ArticleTableBlock;
}
const para = (id: string, t: string): ArticleBlock => ({
  id,
  type: 'paragraph',
  runs: [{ text: t }],
});
const flow = (...blocks: ArticleBlock[]): ArticleFlow => ({ blocks });
const rowsOf = (b: ArticleBlock) =>
  (b as ArticleTableBlock).rows.map(
    (r) => `${r.id}:${r.cells.map((c) => c.map((x) => x.text).join('')).join('|')}`,
  );

function put(mine: ArticleFlow, before: ArticleFlow, after: ArticleFlow, ops?: ArticleOp[]) {
  const leave = vi.fn();
  const changed = articleOpsOnSnapshot(ops ?? diffArticleFlow(before, after), before, mine, leave);
  const out = applyArticleOps(mine, changed);
  return { out, left: leave.mock.calls.map(([what]) => what as string) };
}
const tables = (mine: ArticleTableBlock, before: ArticleTableBlock, after: ArticleTableBlock) => {
  const { out, left } = put(flow(mine), flow(before), flow(after));
  return { rows: rowsOf(out.blocks[0]!), left, table: out.blocks[0] as ArticleTableBlock };
};

describe('articleOpsOnSnapshot', () => {
  it('leaves the ops as they are where there is nothing to tell them against', () => {
    const ops: ArticleOp[] = [{ kind: 'style' }];
    expect(articleOpsOnSnapshot(ops, undefined, flow(), vi.fn())).toEqual(ops);
    expect(articleOpsOnSnapshot(ops, flow(), undefined, vi.fn())).toEqual(ops);
  });

  it('tells of a paragraph both changed or that they removed, and nothing else', () => {
    const [was, mine] = [para('p', 'was'), para('p', 'mine')];
    expect(put(flow(was), flow(mine), flow(para('p', 'theirs')))).toEqual({
      out: flow(para('p', 'theirs')),
      left: ['p'],
    });
    const q = para('q', 'q');
    expect(put(flow(was, q), flow(mine, q), flow(q)).left).toEqual(['p']);
    expect(put(flow(mine, q), flow(mine, q), flow(mine, para('q', 'Q'))).left).toEqual([]);
    expect(put(flow(q), flow(q), flow(q, para('n', 'new'))).left).toEqual([]);
    expect(put(flow(q), flow(q), flow(q), [{ kind: 'style' }]).out).toEqual(flow(q));
  });

  it('keeps my words in a block they only moved', () => {
    const [q, r] = [para('q', 'q'), para('r', 'r')];
    const moved: ArticleOp[] = [{ kind: 'put', block: para('p', 'mine'), after: 'r' }];
    const { out, left } = put(
      flow(para('p', 'was'), q, r),
      flow(para('p', 'mine'), q, r),
      flow(),
      moved,
    );
    expect(out).toEqual(flow(q, r, para('p', 'was')));
    expect(left).toEqual([]);
  });

  it('takes one cell, telling when both changed it', () => {
    const was = table(['r1:a|b']);
    expect(tables(was, table(['r1:mine|b']), table(['r1:mine|B']))).toMatchObject({
      rows: ['r1:a|B'],
      left: [],
    });
    expect(tables(was, table(['r1:mine|b']), table(['r1:theirs|b']))).toMatchObject({
      rows: ['r1:theirs|b'],
      left: ['t:cell:r1:c1'],
    });
    const lost: ArticleOp[] = [{ kind: 'cell', block: 'p', row: 'r1', col: 'c1', runs: [] }];
    expect(put(flow(para('p', 'a')), flow(para('p', 'a')), flow(), lost).left).toEqual([]);
  });

  it('takes back my cell and keeps the rows and columns they added or removed', () => {
    expect(
      tables(
        table(['r1:a|b', 'r2:c|d']),
        table(['r1:mine|b', 'r2:c|d']),
        table(['r1:mine||b', 'n:x||', 'r2:c||D'], ['c1', 'n', 'c2']),
      ),
    ).toMatchObject({ rows: ['r1:a||b', 'n:x||', 'r2:c||D'], left: [] });
    expect(
      tables(table(['r1:a|b', 'r2:c|d']), table(['r1:a|b', 'r2:mine|d']), table(['r1:a|b'])),
    ).toMatchObject({ rows: ['r1:a|b'], left: ['t:row:r2'] });
  });

  it('tells of a cell both changed when they also added a row', () => {
    expect(tables(table(['r1:a']), table(['r1:mine']), table(['r1:theirs', 'n:x']))).toMatchObject({
      rows: ['r1:theirs', 'n:x'],
      left: ['t:cell:0:0'],
    });
  });

  it('takes back a row or column I added, unless they wrote in it', () => {
    const was = table(['r1:a']);
    const added = table(['r1:a|', 'r2:|']);
    expect(tables(was, added, table(['r1:A|', 'r2:|'], undefined, { header: true }))).toMatchObject(
      {
        rows: ['r1:A'],
        left: [],
        table: { header: true, cols: [{ w: 1 }] },
      },
    );
    const wrote = tables(was, added, table(['r1:a|', 'r2:|new'], undefined, { header: true }));
    expect(wrote.rows).toEqual(['r1:a|', 'r2:|new']);
    expect(wrote.left).toEqual(['t:row:r2', 't:col:c2']);
    expect(wrote.table.cols.map((c) => c.w)).toEqual([0.5, 0.5]);
  });

  it('keeps a row or column I added once they write one cell in it, and takes back the rest', () => {
    const was = table(['r1:a|b']);
    const cell = (row: string, col: string, text: string): ArticleOp => ({
      kind: 'cell',
      block: 't',
      row,
      col,
      runs: text ? [{ text }] : [],
    });
    const write = (mine: ArticleTableBlock, before: ArticleTableBlock, ...ops: ArticleOp[]) => {
      const { out, left } = put(flow(mine), flow(before), flow(), ops);
      return { rows: rowsOf(out.blocks[0]!), left };
    };
    const row = table(['r1:a|b', 'r2:mine|']);
    // Two cells in one go, one of them elsewhere, in either order.
    expect(write(was, row, cell('r1', 'c1', 'A'), cell('r2', 'c2', 'new'))).toEqual({
      rows: ['r1:A|b', 'r2:mine|new'],
      left: ['t:row:r2'],
    });
    expect(write(was, row, cell('r2', 'c2', 'new'), cell('r2', 'c1', 'over')).rows).toEqual([
      'r1:a|b',
      'r2:over|new',
    ]);
    const wide = table(['r1:a|b|']);
    expect(write(was, wide, cell('r1', 'c3', 'new'))).toEqual({
      rows: ['r1:a|b|new'],
      left: ['t:col:c3'],
    });
    // Cleared, not written in: it still goes. Gone for everyone: nothing to keep.
    expect(write(was, row, cell('r2', 'c1', ''))).toEqual({ rows: ['r1:a|b'], left: [] });
    expect(write(was, was, cell('gone', 'c1', 'x'))).toEqual({ rows: ['r1:a|b'], left: [] });
  });

  it('takes a cell written after a change of shape in the same go', () => {
    const [was, mine] = [table(['r1:a']), table(['r1:mine'])];
    const shaped = table(['r1:mine', 'n:']);
    const ops: ArticleOp[] = [
      { kind: 'put', block: shaped },
      { kind: 'cell', block: 't', row: 'n', col: 'c1', runs: [{ text: 'x' }] },
    ];
    expect(rowsOf(put(flow(was), flow(mine), flow(), ops).out.blocks[0]!)).toEqual(['r1:a', 'n:x']);
  });

  it('brings back a row I removed', () => {
    expect(
      tables(table(['r1:a', 'r2:b']), table(['r2:b']), table(['r2:b', 'n:new'])),
    ).toMatchObject({ rows: ['r1:a', 'r2:b', 'n:new'], left: [] });
  });

  it('brings back a row and a column I removed beside ones they added', () => {
    const { rows, table: out } = tables(
      table(['r1:a|b', 'r2:c|d'], ['x', 'y']),
      table(['r2:d'], ['y']),
      table(['r2:d|', 'n:|e'], ['y', 'z']),
    );
    expect(rows).toEqual(['r1:a|b|', 'r2:c|d|', 'n:||e']);
    expect(out.cols.map((c) => c.id)).toEqual(['x', 'y', 'z']);
    expect(out.cols.reduce((sum, c) => sum + c.w, 0)).toBeCloseTo(1, 3);
  });

  it('tells of an order, a width or a header both changed', () => {
    const at = (rows: string[], cols: string[], w: number, header?: true) =>
      table(rows, cols, {
        cols: cols.map((id, i) => ({ id, w: i === 0 ? w : 1 - w })),
        ...(header ? { header } : {}),
      });
    const both = tables(
      at(['r1:a|b', 'r2:c|d'], ['c1', 'c2'], 0.5, true),
      at(['r2:d|c', 'r1:b|a'], ['c2', 'c1'], 0.4),
      at(['r1:b|a', 'r2:d|c', 'n:|'], ['c1', 'c2'], 0.7, true),
    );
    expect(both.left).toEqual(expect.arrayContaining(['t:width:1', 't:width:0']));
    const three = ['r1:1', 'r2:2', 'r3:3'];
    expect(
      tables(table(three), table([three[1]!, three[0]!, three[2]!]), table(three.toReversed()))
        .left,
    ).toEqual(['t:rows']);
    const wide = (ids: string[]) => table([`r1:${ids.join('|')}`], ids);
    expect(
      tables(wide(['a', 'b', 'c']), wide(['b', 'a', 'c']), wide(['c', 'b', 'a'])).left,
    ).toContain('t:cols');
    const headed = (h: boolean, rows: string[]) =>
      table(rows, undefined, h ? { header: true } : {});
    expect(
      tables(headed(true, ['r:a']), headed(false, ['r:a']), headed(true, ['r:a'])).left,
    ).toEqual([]);
  });

  it('takes theirs whole when together nothing, or too much, would be left', () => {
    expect(tables(table(['r1:a']), table(['r1:a', 'r2:b']), table(['r2:b']))).toMatchObject({
      rows: ['r2:b'],
      left: ['t:table'],
    });
    const many = (from: string) =>
      Array.from({ length: MAX_ARTICLE_TABLE_ROWS - 1 }, (_, i) => `${from}${i}:x`);
    const both = tables(table([...many('m'), 'k:k']), table(['k:k']), table(['k:k', ...many('t')]));
    expect(both.left).toEqual(['t:table']);
    expect(both.rows).toHaveLength(MAX_ARTICLE_TABLE_ROWS);
  });
});
