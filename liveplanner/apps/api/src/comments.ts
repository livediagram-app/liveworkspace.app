import type { CommentListStatus, ProjectCommentThread } from '@liveplanner/api-schema';
import {
  elementThreads,
  withThreadAt,
  type CommentThread,
  type Element,
  type Tab,
} from '@liveplanner/project';
import { buildViewModel, commentHosts } from '@liveplanner/project-views';
import { createItemComments } from '@liveworkspace/api-core/comments';

// The comments this app's elements hold (@liveworkspace/api-core/comments): an element's own thread and, on a Sheet, its cells'
// (docs/specs/029-sheets/sheet.md "Cell comments").
const comments = createItemComments<Element, Tab>({
  places: { threadsOf: elementThreads, withThread: withThreadAt },
  keepsEmptyProfile: true,
  // An element's own thread is retired (docs/specs/026-plan/plan-mode.md "No comment thread on any canvas element"), so
  // only a cell's notifies anyone.
  announces: ({ cell }) => cell !== undefined,
  hostsOf: (tab) => commentHosts(buildViewModel(tab)),
});

export const rewriteCommentAuthors = comments.rewriteCommentAuthors;
export const redactCommentAuthorIds = comments.redactCommentAuthorIds;
export const elementsForReader = comments.elementsForReader;
export const redactTabDataAuthors = comments.redactTabDataAuthors;
export const removeComment = comments.removeComment;
export const findCommentHost = comments.findCommentHost;
export const newCommentsBy = comments.newCommentsBy;

// docs/specs/026-plan/plan-mode.md "No comment thread on any canvas element" (Work Tracker 878): the comments a save or a
// changeset adds to an element's OWN thread, dropped, so the retired path is closed at the server whatever an older
// editor or a hand-made body sends. The comments already stored on it stay (resolve, reopen and delete still work on
// them), as does a resolved flag the save changed; a thread left with no comment goes, as removeComment does. A Sheet
// cell's thread is untouched. The SAME array when nothing is dropped, so an untouched save allocates nothing.
export function withoutNewElementComments(
  nextElements: Element[],
  prevElements: Element[],
): Element[] {
  let stored: Set<string> | null = null;
  const storedIds = (): Set<string> => {
    if (stored) return stored;
    const ids = new Set<string>();
    for (const { thread } of prevElements.flatMap(elementThreads)) {
      for (const c of thread?.comments ?? []) ids.add(c.id);
    }
    stored = ids;
    return ids;
  };
  let changed = false;
  const out = nextElements.map((el) => {
    const own = (el as { commentThread?: CommentThread }).commentThread;
    if (!own?.comments?.length) return el;
    const ids = storedIds();
    const kept = own.comments.filter((c) => ids.has(c.id));
    if (kept.length === own.comments.length) return el;
    changed = true;
    return withThreadAt(el, undefined, kept.length ? { ...own, comments: kept } : undefined);
  });
  return changed ? out : nextElements;
}

// One tab's threads as the project listing serves them. A Sheet's cell threads follow its own, each with its cell and,
// from `cellRefOf` (the sheet's layout, when the caller read it), its A1.
export function threadsOfTab(
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
  cellRefOf: (el: Element, cell: string) => string | null = () => null,
): ProjectCommentThread[] {
  return comments.threadsOfTab(tab, status, viewerId, (el, cell) => {
    if (cell === undefined) return {};
    const cellRef = cellRefOf(el, cell);
    return { cell, ...(cellRef ? { cellRef } : {}) };
  });
}
