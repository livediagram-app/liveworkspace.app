import { actionNoteOpens } from '@liveworkspace/workbench/lib/action-note-open';
import { useMemo, useRef } from 'react';
import { isBoxed, elementActions } from '@liveknowledge/document';
import { useArticles } from '@/hooks/editor/useArticles';
import { useSentEmbed } from '@/hooks/editor/useSentEmbed';
import { usePageTitleFocus } from '@/hooks/editor/usePageTitleFocus';
import { useElementCreation } from '../useElementCreation';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import type { EditorDocument } from './useEditorDocument';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorCollaboration } from './useEditorCollaboration';
import type { EditorViewport } from './useEditorViewport';
import type { EditorComments } from './useEditorComments';
import type { EditorPages } from './useEditorPages';
import type { EditorHistory } from './useEditorUndoState';

// The article pages' writing (useArticles), folded into the Pages mode view.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorArticles({
  documentSlice,
  selectionSlice,
  sessionSlice,
  collaborationSlice,
  viewportSlice,
  commentsSlice,
  pagesSlice,
  historySlice,
}: {
  documentSlice: EditorDocument;
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  collaborationSlice: EditorCollaboration;
  viewportSlice: EditorViewport;
  commentsSlice: EditorComments;
  pagesSlice: EditorPages;
  historySlice: EditorHistory;
}) {
  // Unmemoised by the React Compiler, as the one hook it was cut from was (see ../useEditorState.ts).
  'use no memo';
  const { localEditSeqRef, tickTabs, commitTabs } = documentSlice;
  const { setSelectedId, setMultiSelectedIds } = selectionSlice;
  const { openComments, commentThreadOpenId, isReadOnly, participant } = sessionSlice;
  const { activeTab } = collaborationSlice;
  const { scrollIntoView } = viewportSlice;
  const { openActionPopover, openAssignActionDialog, assignActionFor } = commentsSlice;
  const { articleFocusRef, pagesMode, guardedCommitTabs, guardedTickTabs } = pagesSlice;
  const { undo, redo } = historySlice;
  // The writing of the active tab's article pages (docs/specs/007-editor/article-pages.md).
  const articles = useArticles({
    activeTab,
    on: true,
    pages: pagesMode.pages,
    localEditSeq: localEditSeqRef,
    placeAt: (intent, x, y, size) => placeIntentAtRef.current?.(intent, x, y, size),
    canEdit: !isReadOnly,
    // A Participant writes in an article too (docs/specs/013-workspace/share-roles.md), each commit through its guard.
    canWrite: participant.participating && participant.can.writeArticle,
    // A Title names its page and nothing else (usePageNameFromTitle): the knowledgebase keeps "Untitled Knowledgebase"
    // until a person names it (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "A knowledgebase").
    commitTabs: participant.participating ? guardedCommitTabs : commitTabs,
    tickTabs,
    joinTabs: participant.participating ? guardedTickTabs : tickTabs,
    settleTabs: documentSlice.settleTabs,
    undo,
    redo,
    clearSelection: () => {
      setSelectedId(null);
      setMultiSelectedIds(new Set());
    },
    openNote: (id, kind) => {
      if (kind === 'comment') return openComments(id);
      // An action already assigned shows in its popover; a new one opens the dialog to assign it, for an Editor
      // only (actionNoteOpens).
      const el = activeTab.elements.find((e) => e.id === id);
      const opens = actionNoteOpens(
        !!el && isBoxed(el) && elementActions(el).length > 0,
        isReadOnly,
      );
      if (opens === 'popover') openActionPopover(id);
      else if (opens === 'assign') openAssignActionDialog(id);
    },
    openNoteId: assignActionFor ?? commentThreadOpenId,
    // Not while the view glides to a page just added: that frame brings its writing into view (usePagesMode framing).
    reveal: (x, y, w, h) => {
      if (pagesMode.framing?.()) return;
      scrollIntoView(x, y, w, h);
    },
  });
  // What a send from the writing made, embedded under its words (links-and-embeds.md "What a send made").
  useSentEmbed({
    activeTab,
    canEdit: !isReadOnly,
    commitTabs: participant.participating ? guardedCommitTabs : commitTabs,
    ...(participant.participating ? {} : { commitStored: documentSlice.commitPastView }),
    history: { depth: documentSlice.historyDepth, branch: documentSlice.historyBranch },
  });
  useAssignRef(articleFocusRef, (flow: string) => articles?.requestFocus(flow, 'start'));
  // A page made here (New Page, Add Subpage, Create Page, a new knowledgebase's first) opens with the caret in its
  // Title (usePageTitleFocus).
  const requestArticleFocus = articles?.requestFocus;
  usePageTitleFocus({
    activeTab,
    editable: !isReadOnly,
    focusTitle: requestArticleFocus
      ? (flow, from) => requestArticleFocus(flow, 'title', from)
      : null,
  });
  // Set once element creation exists (below): an Insert at the caret places through it.
  const placeIntentAtRef = useRef<ReturnType<typeof useElementCreation>['placeIntentAt'] | null>(
    null,
  );
  const pagesModeView = useMemo(
    () => ({
      ...pagesMode,
      ...(articles ? { articles } : {}),
    }),
    [pagesMode, articles],
  );

  return { placeIntentAtRef, pagesModeView };
}

export type EditorArticles = ReturnType<typeof useEditorArticles>;
