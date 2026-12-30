import { connectionOf } from '@liveworkspace/workbench/components/connect/tab-connection';
import { deriveTabLoadState } from '../editor-page-helpers';
import { useCollabDeepLink } from '../useCollabDeepLink';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorCollaboration } from './useEditorCollaboration';
import type { EditorViewport } from './useEditorViewport';
import type { EditorComments } from './useEditorComments';

// The edit gates: whether the active tab is locked, connected, loading or read-only, and the Inbox deep link that
// waits for it to be ready.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorGates({
  selectionSlice,
  sessionSlice,
  collaborationSlice,
  viewportSlice,
  commentsSlice,
}: {
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  collaborationSlice: EditorCollaboration;
  viewportSlice: EditorViewport;
  commentsSlice: EditorComments;
}) {
  const { activeId, setSelectedId, setMultiSelectedIds } = selectionSlice;
  const {
    openComments,
    loadedTabIds,
    warmTabId,
    tabLoadErrors,
    siteId,
    hydrated,
    isReadOnly,
    participant,
  } = sessionSlice;
  const { activeTab } = collaborationSlice;
  const { scrollIntoView, collabDeepLink } = viewportSlice;
  const { openActionPopover } = commentsSlice;
  // A locked tab refuses every change, undo and redo included.
  const activeTabLocked = activeTab.locked === true;
  // A connected tab (liveworkspace/docs/specs/004-index/connected-tabs.md) holds no content: every edit is shut on it.
  const activeTabConnected = connectionOf(activeTab) !== null;
  // Lazy per-tab load gate (docs/specs/006-site/per-tab-storage.md). Until the active tab's content has
  // landed it's an empty placeholder, NOT its real server row: an edit landing on it would make the lazy fetch
  // discard the real content as "user already edited" and re-arm the autosave to PUT the near-empty body over the
  // real row. The overlay the canvas shows only stops the pointer, so the gate stops the rest.
  const activeTabLoadState = deriveTabLoadState({
    hydrated,
    hasSiteItem: !!siteId,
    loaded: loadedTabIds.has(activeId),
    errored: tabLoadErrors.has(activeId),
    elementsLength: activeTab.elements.length,
    templateChosen: activeTab.templateChosen === true,
    warmWithoutBody: !hydrated && warmTabId !== null && activeId !== warmTabId,
  });
  // A view-only session, or a Participant's, is read-only in the same way a locked tab is. A Participant undoes its
  // own changes (docs/specs/013-workspace/share-roles.md).
  const editsBlocked =
    activeTabLocked ||
    activeTabConnected ||
    (isReadOnly && !participant.participating) ||
    activeTabLoadState !== 'ready';
  // An Inbox row opened this site at one element (docs/specs/013-workspace/inbox.md
  // §1): once the pinned tab is ready, select it, bring it into view and
  // open its popover. See useCollabDeepLink.
  useCollabDeepLink({
    link: collabDeepLink,
    hydrated,
    activeId,
    activeTabLoadState,
    elements: activeTab.elements,
    select: (id) => {
      setSelectedId(id);
      setMultiSelectedIds(new Set());
    },
    scrollIntoView,
    openActionPopover,
    openComments,
  });

  return { activeTabLocked, activeTabConnected, activeTabLoadState, editsBlocked };
}

export type EditorGates = ReturnType<typeof useEditorGates>;
