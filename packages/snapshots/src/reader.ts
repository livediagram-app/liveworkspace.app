// A snapshot as one reader may see it (each product's docs/specs/013-workspace/snapshots.md "Whose ids a reader sees"):
// the item's owner reads it as it is stored, and anyone else without other people's ids, as the live item's own reads
// already leave them out. Only what is sent changes: the stored text keeps every id, so a revert, which reads the
// store and never a reader's copy, puts each comment back under its author.

import { AUTOMATION_AUTHOR_ID, type SnapshotSummary } from './wire';

/** Who a snapshot is read out to: their own id, and whether the item is theirs. */
export type SnapshotReader = { id: string | null; ownsItem: boolean };

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null;

// Comments sit in a list called `comments`, whatever holds the thread: an element, a table's or a Sheet's cell, a
// component's main. So one walk over the file covers every product's, without knowing its shape. The parsed copy is
// this call's own, so it is changed in place; a list of what is left to visit keeps a deep file off the stack.
function hideCommentAuthors(file: unknown, readerId: string | null): void {
  const left = [file].filter(isObject);
  for (let value = left.pop(); value; value = left.pop()) {
    if (Array.isArray(value.comments)) {
      for (const comment of value.comments as unknown[]) {
        if (!isObject(comment)) continue;
        if (readerId !== null && comment.authorId === readerId) continue;
        delete comment.authorId;
        delete comment.tokenId;
      }
    }
    left.push(...Object.values(value).filter(isObject));
  }
}

/** The snapshot's text for this reader; null when it does not parse, so what could not be checked is never sent. */
export function snapshotTextFor(text: string, reader: SnapshotReader): string | null {
  if (reader.ownsItem) return text;
  if (!text.includes('"authorId"') && !text.includes('"tokenId"')) return text;
  try {
    const file: unknown = JSON.parse(text);
    hideCommentAuthors(file, reader.id);
    return JSON.stringify(file);
  } catch {
    return null;
  }
}

/** The summary for this reader: who took it by name and colour, with the id only where it is the reader's own (what
 *  "You" is read from) or a rule's, which names nobody. */
export function snapshotSummaryFor(
  snapshot: SnapshotSummary,
  reader: SnapshotReader,
): SnapshotSummary {
  const { author } = snapshot;
  if (reader.ownsItem || author === null) return snapshot;
  if (author.id === reader.id || author.id === AUTOMATION_AUTHOR_ID) return snapshot;
  return { ...snapshot, author: { ...author, id: '' } };
}
