import { describe, expect, it, vi } from 'vitest';
import type { ArticleBlock, ArticleFlow } from './article-flow';
import { applyArticleOps, diffArticleFlow, type ArticleOp } from './article-flow-ops';
import { articleOpsAsSaved, articleOpsOnSnapshot, rebaseArticleFlow } from './article-peer-ops';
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

// Each product's docs/specs/012-collaboration/resync-without-reload.md "Fault 2".
describe('rebaseArticleFlow: an article two people wrote in since the copy both had', () => {
  const merged = (
    was: ArticleFlow | undefined,
    mine: ArticleFlow,
    theirs: ArticleFlow | undefined,
    keep: 'mine' | 'theirs' = 'mine',
  ) => {
    const leave = vi.fn();
    const out = rebaseArticleFlow(theirs, mine, was, { keep, leave });
    return { out, left: leave.mock.calls.map(([what]) => what as string) };
  };
  const words = (f: ArticleFlow) =>
    f.blocks.map((b) => `${b.id}:${'runs' in b ? b.runs.map((r) => r.text).join('') : b.type}`);
  const base = flow(para('p', 'one'), para('q', 'two'), para('r', 'three'));

  it('keeps different blocks of both, whoever stands', () => {
    const mine = flow(para('p', 'mine'), para('q', 'two'), para('new', 'n'), para('r', 'three'));
    const theirs = flow(para('p', 'one'), para('q', 'two'), para('r', 'theirs'));
    for (const keep of ['mine', 'theirs'] as const) {
      const { out, left } = merged(base, mine, theirs, keep);
      expect(words(out)).toEqual(['p:mine', 'q:two', 'new:n', 'r:theirs']);
      expect(left).toEqual([]);
    }
  });

  it('gives the same block to the side kept, telling only of mine given up', () => {
    const [mine, theirs] = [flow(para('p', 'mine')), flow(para('p', 'theirs'))];
    const was = flow(para('p', 'one'));
    expect(merged(was, mine, theirs)).toEqual({ out: mine, left: [] });
    expect(merged(was, mine, theirs, 'theirs')).toEqual({ out: theirs, left: ['p'] });
    expect(merged(was, mine, mine, 'theirs')).toEqual({ out: mine, left: [] });
  });

  it('brings back a block they removed and I wrote in, in its place, or says it went', () => {
    const mine = flow(para('p', 'one'), para('q', 'mine'), para('r', 'three'));
    const theirs = flow(para('p', 'one'), para('r', 'three'));
    expect(words(merged(base, mine, theirs).out)).toEqual(['p:one', 'q:mine', 'r:three']);
    const { out, left } = merged(base, mine, theirs, 'theirs');
    expect([words(out), left]).toEqual([['p:one', 'r:three'], ['q']]);
    // The first of the page, and one only moved here.
    const first = flow(para('p', 'mine'), para('q', 'two'));
    expect(words(merged(base, first, flow(para('q', 'two'))).out)).toEqual(['p:mine', 'q:two']);
    const moved = flow(para('r', 'three'), para('p', 'one'), para('q', 'two'));
    expect(words(merged(base, moved, flow(para('p', 'one'), para('q', 'two'))).out)).toEqual([
      'p:one',
      'q:two',
    ]);
  });

  it('removes what I removed, unless theirs stands and they wrote in it', () => {
    const mine = flow(para('p', 'one'), para('r', 'three'));
    const theirs = flow(para('p', 'one'), para('q', 'theirs'), para('r', 'three'));
    expect(words(merged(base, mine, theirs).out)).toEqual(['p:one', 'r:three']);
    expect(words(merged(base, mine, base, 'theirs').out)).toEqual(['p:one', 'r:three']);
    const { out, left } = merged(base, mine, theirs, 'theirs');
    expect([words(out), left]).toEqual([words(theirs), ['q']]);
  });

  it('moves a block here and keeps their words in it', () => {
    const mine = flow(para('r', 'three'), para('p', 'one'), para('q', 'two'));
    const theirs = flow(para('p', 'one'), para('q', 'two'), para('r', 'theirs'));
    for (const keep of ['mine', 'theirs'] as const) {
      const { out, left } = merged(base, mine, theirs, keep);
      expect([words(out), left]).toEqual([['r:theirs', 'p:one', 'q:two'], []]);
    }
  });

  it('merges a table cell by cell, however each changed its shape', () => {
    const was = flow(table(['r1:a|', 'r2:b|']));
    const mine = flow(table(['r1:mine|x', 'r2:b|']));
    const theirs = flow(table(['r1:a|', 'n:new|', 'r2:B|']));
    for (const keep of ['mine', 'theirs'] as const)
      expect(rowsOf(merged(was, mine, theirs, keep).out.blocks[0]!)).toEqual([
        'r1:mine|x',
        'n:new|',
        'r2:B|',
      ]);
    // The same cell.
    const same = flow(table(['r1:theirs|', 'r2:b|']));
    expect(rowsOf(merged(was, mine, same).out.blocks[0]!)[0]).toBe('r1:mine|x');
    const { out, left } = merged(was, mine, same, 'theirs');
    expect([rowsOf(out.blocks[0]!)[0], left]).toEqual(['r1:theirs|x', ['t:cell:0:0']]);
  });

  it('brings back a table they removed once, or says once that it went', () => {
    const was = flow(para('p', 'one'), table(['r1:a|b']));
    const mine = flow(para('p', 'one'), table(['r1:A|B']));
    const gone = flow(para('p', 'one'));
    expect(merged(was, mine, gone).out).toEqual(mine);
    expect(merged(was, mine, gone, 'theirs')).toEqual({ out: gone, left: ['t'] });
  });

  it('keeps the style of whoever changed it', () => {
    const styled = (font?: string) => (font ? { ...base, style: { font } } : base) as ArticleFlow;
    expect(merged(base, styled('serif'), base).out.style).toEqual({ font: 'serif' });
    expect(merged(base, styled('serif'), base, 'theirs').out.style).toEqual({ font: 'serif' });
    const { out, left } = merged(base, styled('serif'), styled('mono'), 'theirs');
    expect([out.style, left]).toEqual([{ font: 'mono' }, ['style']]);
    expect(merged(base, styled('mono'), styled('mono'), 'theirs').left).toEqual([]);
  });

  it('puts an article with no copy to tell it against over theirs, and is mine where they have none', () => {
    const mine = flow(para('p', 'mine'));
    expect(merged(undefined, mine, flow(para('q', 'theirs'))).out.blocks).toHaveLength(2);
    expect(merged(base, mine, undefined).out).toBe(mine);
  });
});

describe('articleOpsAsSaved: ops that came while the article was read', () => {
  it('says each as the article was last saved here', () => {
    const saved: ArticleFlow = {
      blocks: [para('p', 'later'), table(['r1:now'])],
      style: { font: 'serif' } as never,
    };
    const cell = { kind: 'cell' as const, row: 'r1', col: 'c1', runs: [] };
    const ops: ArticleOp[] = [
      { kind: 'put', block: para('p', 'then'), after: null },
      { kind: 'put', block: para('gone', 'then') },
      { kind: 'remove', id: 'p' },
      { kind: 'remove', id: 'gone' },
      { ...cell, block: 't' },
      { ...cell, block: 'gone' },
      { kind: 'style' },
    ];
    expect(articleOpsAsSaved(ops, saved)).toEqual([
      { kind: 'put', block: para('p', 'later'), after: null },
      { kind: 'remove', id: 'gone' },
      { kind: 'remove', id: 'gone' },
      { kind: 'put', block: saved.blocks[1] },
      { kind: 'style', style: saved.style },
    ]);
    expect(articleOpsAsSaved(ops, undefined)).toEqual(ops);
  });
});
