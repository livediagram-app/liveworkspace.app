// A margin note put on words that may carry one already (docs/specs/007-editor/article-pages.md "Comments and
// actions" in livedocuments and liveknowledge). A stretch of the writing carries one note, and a note goes when the
// last of its words does, taking its thread with it, so a new note never takes all of another's: it goes on the
// words picked that are free, and where none are, the note already there is the answer.
import type { Mark, Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';

export type HeldNote = { id: string; kind: 'comment' | 'action' };

const isNote = (mark: Mark): boolean => mark.type.name === 'note';
const noteOf = (node: PMNode): Mark | undefined => node.marks.find(isNote);

/** `mark` (a `note` mark) put on the words from `from` to `to`, or the note those words already belong to when it
 *  holds nowhere of its own. Null when no words there can carry one (code, an object). */
export function placeNote(
  state: EditorState,
  from: number,
  to: number,
  mark: Mark,
): { tr: Transaction } | { held: HeldNote } | null {
  const { doc } = state;
  // The notes within the words picked, and which of them have words outside.
  const within: { from: number; to: number; note: Mark }[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    const note = node.isInline ? noteOf(node) : undefined;
    if (note)
      within.push({ from: Math.max(from, pos), to: Math.min(to, pos + node.nodeSize), note });
  });
  const outside = new Set<unknown>();
  if (within.length > 0)
    doc.descendants((node, pos) => {
      const note = node.isInline ? noteOf(node) : undefined;
      if (note && (pos < from || pos + node.nodeSize > to)) outside.add(note.attrs.id);
    });
  const tr = state.tr.addMark(from, to, mark);
  const kept = within.filter(({ note }) => !outside.has(note.attrs.id));
  for (const { from: a, to: b, note } of kept) tr.addMark(a, b, note);
  let placed = false;
  tr.doc.nodesBetween(from, to, (node) => {
    if (node.isInline && node.text?.trim() && noteOf(node)?.eq(mark)) placed = true;
  });
  if (placed) return { tr };
  const held = kept[0]?.note.attrs;
  return held
    ? { held: { id: String(held.id), kind: held.kind === 'action' ? 'action' : 'comment' } }
    : null;
}
