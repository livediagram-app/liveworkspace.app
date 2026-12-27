// Tables pasted into the writing (docs/specs/007-editor/article-pages.md "Tables", Paste): a table copied
// from a spreadsheet, a web page, Word or Google Docs, and tab-separated text, become a table block; and
// what is pasted into a cell. Composed with the writing's own paste (article-paste.ts) by
// articleTablePasteProps, so neither knows the other.
import { parseClipboardTableText } from '@liveworkspace/model-core/table-clipboard';
import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import type { Transaction } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  __clipCells,
  __insertCells,
  __pastedCells,
  CellSelection,
  isInTable,
  selectionCell,
  TableMap,
} from 'prosemirror-tables';
import { parseInert } from '@liveknowledge/ui/trusted-types';
import {
  MAX_ARTICLE_TABLE_COLS,
  MAX_ARTICLE_TABLE_ROWS,
  tableFromGrid,
  type ArticleRun,
} from '@liveknowledge/document';
import { track } from '@/lib/telemetry';
import { blocksToDoc } from './article-convert';
import { articleSchema as S } from './article-schema';
import { inlineForCell } from './article-table-commands';

// The elements whose content a cell keeps as lines (a cell holds one stretch of text).
const CELL_BLOCKS =
  'p, div, h1, h2, h3, h4, h5, h6, li, blockquote, pre, ul, ol, dl, dt, dd, section';

/** Rows of cells from tab-separated text (a spreadsheet's plain text): at least two lines and two columns,
 *  every line holding a tab; else null. A quoted cell (Excel's, for a cell holding a line break or a
 *  tab) is read whole, and one that only starts with a quoted word keeps its quotes. */
export function tsvGrid(text: string): string[][] | null {
  if (!text.includes('\t') || !/\r?\n./.test(text.trimEnd())) return null;
  const rows = parseClipboardTableText(text);
  if (rows.length < 2 || rows.some((r) => r.length < 2)) return null;
  return rows;
}

/** Tab-separated text as a slice holding one table block (no header row), or null when it is not a grid. */
export function tsvSlice(text: string): Slice | null {
  const grid = tsvGrid(text);
  if (!grid) return null;
  const runs = grid.map((r) =>
    r.map((t): ArticleRun[] => (t ? [{ text: t.replace(/\t/g, ' ') }] : [])),
  );
  const table = tableFromGrid('', runs, false);
  if (!table) return null;
  return new Slice(Fragment.from(blocksToDoc([table]).firstChild), 0, 0);
}

// A cell's content as one stretch of text: a table inside it read as its text, each block in it a line.
function flattenCell(cell: Element): void {
  const doc = cell.ownerDocument;
  cell.querySelectorAll('table').forEach((t) => {
    if (!cell.contains(t)) return;
    const words = Array.from(t.querySelectorAll('td, th'), (c) => (c.textContent ?? '').trim());
    t.replaceWith(doc.createTextNode(words.filter(Boolean).join(' ').replace(/\s+/g, ' ')));
  });
  // Innermost first, so a list's items are lines before the list goes.
  Array.from(cell.querySelectorAll(CELL_BLOCKS))
    .reverse()
    .forEach((b) => {
      const frag = doc.createDocumentFragment();
      const before = b.previousSibling;
      if (
        before &&
        (before.nodeType !== 3 || before.textContent?.trim()) &&
        before.nodeName !== 'BR'
      )
        frag.append(doc.createElement('br'));
      frag.append(...Array.from(b.childNodes));
      b.replaceWith(frag);
    });
  while (cell.firstChild?.nodeName === 'BR') cell.firstChild.remove();
  while (cell.lastChild?.nodeName === 'BR') cell.lastChild.remove();
}

// A table's rows as a grid: merged cells read as one (the cells they covered left empty), every row as wide
// as the widest, within the table limits. Whether its first row is a header row.
function gridOf(table: HTMLTableElement): { grid: (Element | null)[][]; header: boolean } {
  const grid: (Element | null)[][] = [];
  const rows = Array.from(table.rows).slice(0, MAX_ARTICLE_TABLE_ROWS);
  rows.forEach((row, r) => {
    grid[r] ??= [];
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      while (grid[r][c] !== undefined) c++;
      const span = Math.min(MAX_ARTICLE_TABLE_COLS, Math.max(1, cell.colSpan));
      // A row span of 0 runs to the end of its row group (thead, tbody, tfoot), which no longer span passes.
      const left = rows.findLastIndex((other) => other.parentElement === row.parentElement) - r + 1;
      const down = cell.rowSpan === 0 ? left : Math.min(left, Math.max(1, cell.rowSpan));
      for (let dr = 0; dr < down; dr++)
        for (let dc = 0; dc < span; dc++) {
          grid[r + dr] ??= [];
          grid[r + dr]![c + dc] = dr === 0 && dc === 0 ? cell : null;
        }
      c += span;
    }
  });
  const width = Math.min(
    MAX_ARTICLE_TABLE_COLS,
    grid.reduce((n, r) => Math.max(n, r.length), 0),
  );
  const first = rows[0];
  const header =
    !!first &&
    (first.parentElement?.tagName === 'THEAD' ||
      (first.cells.length > 0 && Array.from(first.cells).every((c) => c.tagName === 'TH')));
  return {
    grid: grid.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null)),
    header,
  };
}

// A table rebuilt plain: its own element kept (with what a copy marked on it), its rows a grid of single
// cells, a header row of `th` when it had one.
function rebuildTable(table: HTMLTableElement, keepCaption: boolean): void {
  const doc = table.ownerDocument;
  // Its caption, which a table block has no place for: a paragraph above it.
  const caption = table.caption;
  if (keepCaption && caption?.textContent?.trim()) {
    flattenCell(caption);
    const p = doc.createElement('p');
    p.append(...Array.from(caption.childNodes));
    table.before(p);
  }
  const { grid, header } = gridOf(table);
  const body = doc.createElement('tbody');
  grid.forEach((cells, r) => {
    const tr = doc.createElement('tr');
    for (const cell of cells) {
      const out = doc.createElement(header && r === 0 ? 'th' : 'td');
      if (cell) {
        flattenCell(cell);
        out.append(...Array.from(cell.childNodes));
      }
      tr.appendChild(out);
    }
    body.appendChild(tr);
  });
  table.replaceChildren(body);
}

// A table whose rows are the writing's already: no merged cell, no caption, inside the limits. (Another ProseMirror
// editor's copy may have any of them, and the writing's table keeps none.)
const isPlainGrid = (table: HTMLTableElement): boolean =>
  !table.caption &&
  table.rows.length <= MAX_ARTICLE_TABLE_ROWS &&
  Array.from(table.rows).every(
    (row) =>
      row.cells.length <= MAX_ARTICLE_TABLE_COLS &&
      Array.from(row.cells).every((c) => c.colSpan <= 1 && c.rowSpan === 1),
  );

/** Pasted HTML with every table in it made one the writing reads as a table block: merged cells split into
 *  single cells, cells' paragraphs and lists made lines, a table in a cell read as text, rows and columns
 *  past the limits left out, a caption a paragraph above its table (left out with `intoTable`, a paste into a table's
 *  cells). HTML with no table comes back as it is. A plain grid copied from a ProseMirror editor (its own table
 *  cells) keeps its rows and only has its cells' blocks made lines. */
export function normalisePastedTables(html: string, intoTable = false): string {
  if (!/<table[\s>]/i.test(html)) return html;
  const doc = parseInert(html, 'text/html');
  const fromEditor = doc.querySelector('[data-pm-slice]') !== null;
  const tables = Array.from(doc.querySelectorAll('table')).filter(
    (t) => !t.parentElement?.closest('table'),
  );
  for (const t of tables) {
    if (fromEditor && isPlainGrid(t)) t.querySelectorAll('td, th').forEach(flattenCell);
    else rebuildTable(t, !intoTable);
  }
  return doc.body.innerHTML;
}

const hasTable = (slice: Slice): boolean => {
  let found = false;
  slice.content.descendants((n) => {
    if (n.type.spec.tableRole === 'table') found = true;
    return !found;
  });
  return found;
};

// Cells pasted over a table's own: into the selected cells (repeated or cut to fill them), else from the caret's
// cell, the table growing up to its most rows and columns. Each takes the kind of the row it lands in, so the
// header row stays on or off whatever was copied.
function pasteCells(view: EditorView, cells: NonNullable<ReturnType<typeof __pastedCells>>): void {
  const { state } = view;
  const { selection } = state;
  const $cell = selectionCell(state);
  const table = $cell.node(-1);
  const start = $cell.start(-1);
  const map = TableMap.get(table);
  const rect =
    selection instanceof CellSelection
      ? map.rectBetween(selection.$anchorCell.pos - start, selection.$headCell.pos - start)
      : map.findCell($cell.pos - start);
  const fit =
    selection instanceof CellSelection
      ? __clipCells(cells, rect.right - rect.left, rect.bottom - rect.top)
      : __clipCells(
          cells,
          Math.min(cells.width, MAX_ARTICLE_TABLE_COLS - rect.left),
          Math.min(cells.height, MAX_ARTICLE_TABLE_ROWS - rect.top),
        );
  const header = table.firstChild?.firstChild?.type === S.nodes.table_header;
  const rows = fit.rows.map((row, i) => {
    const type = header && rect.top + i === 0 ? S.nodes.table_header : S.nodes.table_cell;
    const out: PMNode[] = [];
    row.forEach((cell) => {
      out.push(cell.type === type ? cell : type.create(cell.attrs, cell.content, cell.marks));
    });
    return Fragment.from(out);
  });
  const dispatch = (tr: Transaction) =>
    view.dispatch(tr.scrollIntoView().setMeta('uiEvent', 'paste'));
  __insertCells(state, dispatch, start, rect, { ...fit, rows });
}

/** Paste into a cell: cells (copied from a table, or a pasted grid) fill the table from the caret's cell;
 *  anything else is flattened to the cell's text. False outside a table. */
export function pasteIntoCell(view: EditorView, slice: Slice): boolean {
  if (!isInTable(view.state)) return false;
  const cells = __pastedCells(slice);
  if (cells) {
    pasteCells(view, cells);
    return true;
  }
  const inline = inlineForCell(slice.content);
  const tr = view.state.tr.replaceSelection(new Slice(inline, 0, 0));
  view.dispatch(tr.scrollIntoView().setMeta('uiEvent', 'paste'));
  return true;
}

/** Whether a paste makes a table block (counted once it goes in). */
export function trackTablePaste(slice: Slice, inTable: boolean): void {
  if (!inTable && hasTable(slice)) track('Element', 'Changed', 'ArticleTablePaste');
}
