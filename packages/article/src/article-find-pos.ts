// Where one of Find's searched texts sits in an article editor's document (livedocuments' and liveknowledge's
// docs/specs/007-editor/find-and-replace.md "What is searched"; blueprint "Highlights"): a top-level block's text, or
// one cell of a table block, found by its row's and column's ids. Its characters and line breaks are one position
// each, so a match's offsets map 1:1.
import type { Node as PMNode } from 'prosemirror-model';

export type FindCellAt = { row: string; col: string };

/** The position the text's first character is at and its size, or null when the cell is gone. `node` is a
 *  top-level block of the document, at `offset`. */
export function findTextAt(
  node: PMNode,
  offset: number,
  cell?: FindCellAt,
): { start: number; size: number } | null {
  if (!cell) return { start: offset + 1, size: node.content.size };
  if (node.type.name !== 'table') return null;
  const cols = node.attrs.cols as unknown;
  const c = Array.isArray(cols)
    ? cols.findIndex((col) => (col as { id?: unknown } | null)?.id === cell.col)
    : -1;
  if (c < 0) return null;
  let at: { start: number; size: number } | null = null;
  node.forEach((row, rowOffset) => {
    if (at || row.attrs.id !== cell.row || c >= row.childCount) return;
    // The row's content starts past the table's and the row's own opening.
    let pos = offset + 1 + rowOffset + 1;
    for (let i = 0; i < c; i++) pos += row.child(i).nodeSize;
    at = { start: pos + 1, size: row.child(c).content.size };
  });
  return at;
}
