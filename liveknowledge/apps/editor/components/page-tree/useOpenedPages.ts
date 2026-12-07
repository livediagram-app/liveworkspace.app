'use client';

// What this reader has opened in the page tree, per knowledgebase, in this browser
// (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree"). Every page starts closed but the first,
// so a knowledgebase loads with its top-level pages and the first one's subpages showing (Work Tracker 1486, 1489); a
// page the reader opens stays open across reloads, and the first page the reader closes stays closed. Read again when
// another knowledgebase opens, and when a page made or moved under a closed one opens its parents from outside the
// tree (openParentsOf). The open page is revealed once as it opens, never forced, so the reader may close any branch,
// the open page's own parent too (Work Tracker 1622; blueprints/page-tree.md "The open page is revealed once").
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TreePage } from '@liveknowledge/document';
import {
  openedWithFirst,
  pagesBelow,
  readOpenedPages,
  revealKeyOf,
  subscribeOpenedPages,
  withPageOpen,
  withParentsOpened,
  writeOpenedPages,
} from '@/lib/page-tree-open';

type OpenedState = {
  documentId: string | null;
  opened: ReadonlySet<string>;
  // The open page and its ancestors as last revealed (revealKeyOf), and the open page then: a new key reveals again.
  revealed: string;
  revealedId: string | null;
  // A reveal changed the set, so it is written to storage once committed; a chevron writes at once.
  unsaved: boolean;
};

const NO_PAGES: readonly TreePage[] = [];

const freshState = (documentId: string | null): OpenedState => ({
  documentId,
  opened: readOpenedPages(documentId),
  revealed: '',
  revealedId: null,
  unsaved: false,
});

/**
 * `state` with the open page revealed under its new reveal `key`: the pages above it opened, and, when another page
 * opened (not the first one a knowledgebase loads on, nor its ancestors arriving with the list), the page itself
 * opened one level deep, its direct subpages showing and every page below them closed.
 */
function revealed(
  state: OpenedState,
  key: string,
  pages: readonly TreePage[],
  activeId: string | null,
  first: string | null,
): OpenedState {
  const above = activeId ? withParentsOpened(state.opened, pages, [activeId]) : state.opened;
  const navigated = activeId !== null && state.revealedId !== null && activeId !== state.revealedId;
  const below = navigated ? pagesBelow(pages, activeId) : [];
  const opened = below.length > 0 ? withPageOpen(above, activeId!, true, first, below) : above;
  return {
    ...state,
    opened,
    revealed: key,
    revealedId: activeId ?? state.revealedId,
    unsaved: state.unsaved || opened !== state.opened,
  };
}

/**
 * `first` is the knowledgebase's first top-level page, open until the reader closes it; null for none. `pages` and
 * `activeId` are the knowledgebase's pages and the open one, which the tree reveals as it opens.
 */
export function useOpenedPages(
  documentId: string | null,
  first: string | null = null,
  pages: readonly TreePage[] = NO_PAGES,
  activeId: string | null = null,
): {
  opened: ReadonlySet<string>;
  onSetOpen: (id: string, open: boolean) => void;
} {
  const [state, setState] = useState(() => freshState(documentId));
  const own = state.documentId === documentId ? state : freshState(documentId);
  // One pass up the tree a change of the list or of the open page; a typing commit changes neither.
  const key = useMemo(() => revealKeyOf(pages, activeId), [pages, activeId]);
  const current = own.revealed === key ? own : revealed(own, key, pages, activeId, first);
  // Worked out while rendering, so the tree never draws a frame with the open page folded away.
  if (current !== state) setState(current);
  // A reveal is written once committed; the last set written keeps it from being written again.
  const written = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!state.unsaved || written.current === state.opened) return;
    written.current = state.opened;
    writeOpenedPages(state.documentId, state.opened);
  }, [state]);

  useEffect(
    () =>
      subscribeOpenedPages((changed, changedPages, ids) =>
        setState((s) => {
          if (s.documentId !== changed) return s;
          const opened = withParentsOpened(s.opened, changedPages, ids);
          return opened === s.opened ? s : { ...s, opened };
        }),
      ),
    [documentId],
  );
  // The newest pages, read when a chevron opens one: the handler keeps its identity as the list changes.
  const pagesNow = useRef(pages);
  useEffect(() => {
    pagesNow.current = pages;
  });
  const onSetOpen = useCallback(
    (id: string, open: boolean) =>
      setState((s) => {
        if (openedWithFirst(s.opened, first).has(id) === open) return s;
        const below = open ? pagesBelow(pagesNow.current, id) : [];
        const opened = withPageOpen(s.opened, id, open, first, below);
        writeOpenedPages(s.documentId, opened);
        return { ...s, opened, unsaved: false };
      }),
    [first],
  );
  // What shows open: what is stored, with the first page unless the reader closed it. One set a change of either.
  const opened = useMemo(() => openedWithFirst(current.opened, first), [current.opened, first]);
  return { opened, onSetOpen };
}
