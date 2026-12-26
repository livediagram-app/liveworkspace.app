// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { Fragment, Slice } from 'prosemirror-model';
import { EditorState, TextSelection } from 'prosemirror-state';
import { CellSelection } from 'prosemirror-tables';
import { EditorView } from 'prosemirror-view';
import {
  MAX_ARTICLE_CELL_TEXT,
  MAX_ARTICLE_TABLE_CHARS,
  newArticleTable,
  type ArticleTableBlock,
} from '@liveknowledge/document';
import { blocksToDoc, docToBlocks } from './article-convert';
import { articleCapsPlugin } from './article-caps';
import { tablePlugins } from './article-table-editor';
import { pasteIntoCell } from './article-table-paste';
import { tableStoredSize, trimPastedTables } from './article-table-size';

// docs/specs/007-editor/article-pages.md "Tables", Paste and Big tables stay bounded.
const table = (rows: number, cols: number, header: boolean, text = 'c'): ArticleTableBlock => {
  const t = newArticleTable('t', rows, cols, header);
  return {
    ...t,
    rows: t.rows.map((r, i) => ({
      ...r,
      cells: r.cells.map((_, j) => [{ text: `${text}${i}${j}` }]),
    })),
  };
};
const mount = (t: ArticleTableBlock) =>
  new EditorView(document.createElement('div'), {
    state: EditorState.create({
      doc: blocksToDoc([t]),
      plugins: [articleCapsPlugin(() => {}), ...tablePlugins()],
    }),
  });
const cellsAt = (view: EditorView) => {
  const at: number[] = [];
  view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'table_cell' || n.type.name === 'table_header') at.push(pos);
  });
  return at;
};
const caretIn = (view: EditorView, cell: number) =>
  view.dispatch(
    view.state.tr.setSelection(TextSelection.create(view.state.doc, cellsAt(view)[cell]! + 1)),
  );
const stored = (view: EditorView) => docToBlocks(view.state.doc)[0] as ArticleTableBlock;
const words = (t: ArticleTableBlock) =>
  t.rows.map((r) => r.cells.map((c) => c.map((run) => run.text).join('')).join('|'));
const copied = (rows: number, cols: number, header: boolean) =>
  new Slice(Fragment.from(blocksToDoc([table(rows, cols, header, 'p')]).firstChild!), 0, 0);

describe('cells pasted into a table', () => {
  it('keeps the header row on when ordinary cells land on it', () => {
    const view = mount(table(2, 3, true));
    caretIn(view, 0);
    expect(pasteIntoCell(view, copied(1, 2, false))).toBe(true);
    expect(stored(view).header).toBe(true);
    expect(words(stored(view))).toEqual(['p00|p01|c02', 'c10|c11|c12']);
  });

  it('keeps the header row off when header cells land on the first row', () => {
    const view = mount(table(2, 2, false));
    caretIn(view, 0);
    pasteIntoCell(view, copied(1, 2, true));
    expect(stored(view).header).toBeUndefined();
    expect(words(stored(view))).toEqual(['p00|p01', 'c10|c11']);
  });

  it('fills the selected cells, the header row kept', () => {
    const view = mount(table(2, 2, true));
    const at = cellsAt(view);
    view.dispatch(view.state.tr.setSelection(CellSelection.create(view.state.doc, at[0]!, at[3]!)));
    pasteIntoCell(view, copied(1, 1, false));
    expect(stored(view).header).toBe(true);
    expect(words(stored(view))).toEqual(['p00|p00', 'p00|p00']);
  });

  it('grows the table to its most columns and rows and no further', () => {
    const view = mount(table(1, 19, false));
    caretIn(view, 18);
    pasteIntoCell(view, copied(2, 3, false));
    expect(view.state.doc.firstChild!.firstChild!.childCount).toBe(20);
    expect(words(stored(view))[1]).toMatch(/p10\|p11$/);
    const tall = mount(table(499, 1, false));
    caretIn(tall, 498);
    pasteIntoCell(tall, copied(3, 1, false));
    expect(tall.state.doc.firstChild!.childCount).toBe(500);
    expect(words(stored(tall)).slice(498)).toEqual(['p00', 'p10']);
  });
});

describe('a table pasted past its size', () => {
  it('leaves out the rows past it, so what shows is what is kept', () => {
    const cell = 'x'.repeat(MAX_ARTICLE_CELL_TEXT);
    const row = blocksToDoc([
      {
        ...table(1, 5, false),
        rows: [{ id: 'r', cells: Array.from({ length: 5 }, () => [{ text: cell }]) }],
      },
    ]).firstChild!;
    const big = row.copy(Fragment.from(Array.from({ length: 30 }, () => row.firstChild!)));
    const slice = new Slice(Fragment.from(big), 0, 0);
    const kept = trimPastedTables(slice).content.firstChild!;
    expect(kept.childCount).toBe(14);
    expect(tableStoredSize(kept)).toBeLessThanOrEqual(MAX_ARTICLE_TABLE_CHARS);
    const small = copied(3, 3, true);
    expect(trimPastedTables(small)).toBe(small);
  });
});
