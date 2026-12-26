// How much of a table's stored size (MAX_ARTICLE_TABLE_CHARS) the editor's table takes, so an edit past it is
// refused, and a paste past it trimmed, before the stored form's reading would drop the table's last rows
// (docs/specs/007-editor/article-pages.md "Tables", Big tables stay bounded).
import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import { MAX_ARTICLE_TABLE_CHARS } from '@livedocuments/document';
import { rowToStored } from './article-convert';

// A table's JSON but its columns and rows: its id (64 characters at most), type and header row.
const TABLE_CHARS = 160;
// A column's JSON at most (`{"id":"c-123abc","w":0.3333},`), and the id a new row is given a moment later.
const COL_CHARS = 32;
const ROW_ID_CHARS = 8;

// A row's stored size by its node: an edit replaces only the rows it touched, so a keystroke reads one row.
const rowSizes = new WeakMap<PMNode, number>();
function rowSize(row: PMNode): number {
  let size = rowSizes.get(row);
  if (size === undefined) {
    const stored = rowToStored(row);
    size = JSON.stringify(stored).length + 1 + (stored.id ? 0 : ROW_ID_CHARS);
    rowSizes.set(row, size);
  }
  return size;
}

const baseSize = (table: PMNode): number =>
  TABLE_CHARS +
  Math.max(
    JSON.stringify(table.attrs.cols ?? []).length,
    (table.firstChild?.childCount ?? 0) * COL_CHARS,
  );

/** The table's stored size, never under what the stored form's reading counts (parseArticleTable). */
export function tableStoredSize(table: PMNode): number {
  let size = baseSize(table);
  table.forEach((row) => {
    size += rowSize(row);
  });
  return size;
}

/** A pasted slice with the rows past a table's size left out, as a stored table keeps them; the same slice back
 *  when every table fits. */
export function trimPastedTables(slice: Slice): Slice {
  let trimmed = false;
  const blocks: PMNode[] = [];
  slice.content.forEach((node) => {
    if (node.type.spec.tableRole !== 'table' || tableStoredSize(node) <= MAX_ARTICLE_TABLE_CHARS) {
      blocks.push(node);
      return;
    }
    let size = baseSize(node);
    let full = false;
    const rows: PMNode[] = [];
    node.forEach((row) => {
      size += rowSize(row);
      full ||= size > MAX_ARTICLE_TABLE_CHARS;
      if (!full) rows.push(row);
    });
    trimmed = true;
    if (rows.length > 0) blocks.push(node.copy(Fragment.from(rows)));
  });
  return trimmed ? new Slice(Fragment.from(blocks), slice.openStart, slice.openEnd) : slice;
}
