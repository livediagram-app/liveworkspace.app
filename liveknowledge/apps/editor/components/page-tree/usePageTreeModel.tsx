'use client';

// The page tree's props from the editor (docs/specs/030-knowledgebase/blueprints/page-tree.md "The sidebar"): the
// tabs as the tree reads them, who may change them, what is opened in this browser, and the actions, each read from
// the editor's chrome store one slice at a time. A typing commit changes none of them (`sameTabsForBar` compares the
// tabs without their writing), so it renders nothing here.
import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { pageParents, truncateName } from '@liveknowledge/document';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { sameTabsForBar } from '@/app/document/[id]/editor-view-bars';
import { TabPresenceStack } from '@/components/chrome/TabPresenceStack';
import { ROW_PRESENCE } from './page-tree-row-styles';
import { FolderAgentsMark } from './FolderAgentsMark';
import { agentsBeneathClosed, type TreeShape } from '@/lib/knowledge/agents-beneath';
import { useToast } from '@/hooks/ui/useToast';
import { track } from '@/lib/telemetry';
import { appHrefOfPlace } from '@/lib/workbench/workspace-place';
import { firstPageOf, openParentsOf } from '@/lib/page-tree-open';
import { labelFilterStore } from '@/lib/page-labels/label-selection-store';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { useReviewEvery } from '@/components/knowledge-settings/useReviewEvery';
import { useKnowledgeActions } from '@/components/knowledge/usePageKnowledge';
import { pageKnowledgeStore } from '@/lib/knowledge/page-knowledge-store';
import { pageTrust, trustMarks } from '@/lib/knowledge/page-trust';
import { approvalActionsOf, approvalMarks, approvalOfFields } from '@/lib/knowledge/approval-view';
import { useApprovalDoor } from '@/components/knowledge/approval/usePageApproval';
import { askApproval } from '@/lib/knowledge/approval-asked';
import { askReading, requireReadingOffered } from '@/lib/required-reading/reading-asked';
import { readingStore } from '@/lib/required-reading/reading-store';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { PageWatchMenuRows } from '@/components/page-watch/PageWatchMenuRows';
import { useRelativeNow } from '@/lib/relative-time';
import type { PageTreeActions, PageTreeKnowledge, PageTreeProps } from './PageTree';
import { selectPage } from './select-page';
import { useConnectedRows } from './useConnectedRows';
import { useOpenedPages } from './useOpenedPages';
import { useLabelFilterPages } from '@/components/page-labels/useLabelFilter';
import { bothKeep, quickFilterSets } from '@/lib/knowledge/pages-quick-filter';
import {
  sidebarViewStore,
  useSidebarViewState,
  type PagesFilter,
} from '@/lib/knowledge/sidebar-view-store';

/** The link to one page of a knowledgebase: the knowledgebase's address with the page pinned in its fragment, which
 *  is where the editor reads the page to open (seed-fetched-document.ts). */
export function pageLinkOf(
  origin: string,
  documentId: string,
  pageId: string,
  shareCode: string | null,
): string {
  const path = appHrefOfPlace({ kind: 'document', documentId, tabId: null, shareCode });
  return `${origin}${path}#t=${encodeURIComponent(pageId)}`;
}

/** The Pages view's quick filters (sidebar-views.md "Pages"): the one on, each one's count, and the choice. */
export type PagesQuick = {
  filter: PagesFilter;
  counts: Record<Exclude<PagesFilter, 'all'>, number>;
  onFilter: (filter: PagesFilter) => void;
};

type PageTreeModel = PageTreeProps & {
  /** The label filter's pages alone, for its heading's "no page matches" line. */
  labelOnly: ReadonlySet<string> | null;
  quick: PagesQuick;
  name: string;
  onRenameKnowledgebase: ((name: string) => void) | undefined;
  // The Connect File dialog while it is open (links-and-embeds.md "Connected files in the sidebar").
  connectDialog: ReactNode;
};

export function usePageTreeModel(): PageTreeModel {
  const chrome = useEditorChromeStore();
  const toast = useToast();
  const tabs = useEditorChrome((s) => s.tabs, sameTabsForBar);
  // Every page add reads the open knowledgebase's bound, the same on every tier (tiers.md "Pages").
  const activeId = useEditorChrome((s) => s.activeId);
  const name = useEditorChrome((s) => s.documentName);
  const documentId = useEditorChrome((s) => s.documentId);
  // A writer (an Editor or a Participant) on the whole knowledgebase: never a Viewer or a tab-scoped link
  // (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Share roles").
  const canEdit = useEditorChrome((s) => s.can.editPages && !s.isStructureReadOnly);
  const isOutOfScope = useEditorChrome((s) => s.isOutOfScope);
  const renameNonce = useEditorChrome((s) => s.renameTabNonce);
  const participantsByTab = useEditorChrome((s) => s.participantsByTab);
  const selfId = useEditorChrome((s) => s.selfParticipant.id);
  const sessionRole = useEditorChrome((s) => s.sessionRole);
  const followingId = useEditorChrome((s) => s.followMe.followingId);
  const followerCount = useEditorChrome((s) => s.followMe.followerCount);

  // What this reader has opened, per knowledgebase, in this browser: every page starts closed but the first, so its
  // subpages (the knowledgebase's categories) show until the reader closes it (Work Tracker 1489). The open page is
  // revealed as it opens, then the reader may close any branch, its own parent too (Work Tracker 1622).
  const first = useMemo(() => firstPageOf(tabs), [tabs]);
  const { opened, onSetOpen } = useOpenedPages(documentId, first, tabs, activeId);

  // The handlers read the newest view-model when they run, so the object keeps its identity and the rows stay put.
  const actions = useMemo<PageTreeActions>(
    () => ({
      onSelect: (id) => selectPage(chrome.get(), id),
      onRename: (id, next) => chrome.get().renameTab(id, next),
      onAdd: (parent) => chrome.get().addTab(parent),
      onDuplicate: (id) => chrome.get().duplicateTab(id),
      onDelete: (id, focus) => void chrome.get().deleteTab(id, focus),
      onMove: (id, to) => chrome.get().movePage(id, to),
      onStep: (id, by) => chrome.get().stepPage(id, by),
      onIndent: (id) => chrome.get().indentPage(id),
      onOutdent: (id) => chrome.get().outdentPage(id),
      onCopyLink: (id) => {
        const editor = chrome.get();
        if (!editor.documentId) return;
        const link = pageLinkOf(
          window.location.origin,
          editor.documentId,
          id,
          editor.sessionShareCode,
        );
        track('UI', 'Used', 'CopyPageLink');
        const page = toastName(editor.tabs.find((t) => t.id === id)?.name) ?? 'the page';
        navigator.clipboard.writeText(link).then(
          () => toast.success(`Link to ${page} copied`),
          () => toast.error(`Could not copy the link to ${page}.`),
        );
      },
    }),
    [chrome, toast],
  );

  // The agents at work under each closed page (knowledgebases-and-pages.md "The page tree", Work Tracker 1883): the
  // tree's shape once per change of the pages, the roll-up once per change of it, of what is opened or of the room's
  // presence, never per row.
  const shape = useMemo<TreeShape>(
    () => ({
      parents: pageParents(tabs),
      order: new Map(tabs.map((t, i) => [t.id, i])),
      names: new Map(tabs.map((t) => [t.id, t.name])),
    }),
    [tabs],
  );
  const beneath = useMemo(
    () => agentsBeneathClosed(shape, opened, participantsByTab),
    [shape, opened, participantsByTab],
  );

  const people = useCallback(
    (id: string): ReactNode => {
      const here = participantsByTab.get(id);
      const under = beneath.get(id);
      if ((!here || here.length === 0) && !under) return null;
      return (
        // In a tree row the faces stand apart, 4 px as the row's other marks do (its gap-1), rather than overlapping
        // as in the tab bar: a person and an agent's orange face read as two, not one blot. Every state alike, a
        // phone's too (the selector outranks the stack's own -mr-0.5 and pointer-coarse:mr-0).
        <span data-row-presence="" className={ROW_PRESENCE}>
          {here && here.length > 0 ? (
            <TabPresenceStack
              participants={here}
              selfId={selfId}
              selfRole={sessionRole}
              followingId={followingId}
              followerCount={followerCount}
              onOpenCollaborators={(...a) => chrome.get().openCollaborators(...a)}
            />
          ) : null}
          {/* After the row's own faces: the agents folded away beneath it. */}
          {under ? <FolderAgentsMark beneath={under} /> : null}
        </span>
      );
    },
    [chrome, participantsByTab, beneath, selfId, sessionRole, followingId, followerCount],
  );

  // Each page's verified state, from the tab list alone (the summaries carry every page's fields, and the room
  // patches them): one pass a change of the list, of a field just set here, or of the clock's 30 s tick, never a
  // request a row. A typing commit changes none of the three.
  const knowledgeActions = useKnowledgeActions();
  const knowledgeVersion = useSyncExternalStore(
    pageKnowledgeStore.subscribe,
    pageKnowledgeStore.version,
    pageKnowledgeStore.version,
  );
  const now = useRelativeNow();
  // The knowledgebase's Review Period: a change of it moves every row's tick or Due pill at once.
  const reviewEvery = useReviewEvery(documentId);
  const approvalCaller = useApprovalDoor().caller;
  // Required Reading needs the knowledgebase's room: never Offline or in an embed (required-reading.md).
  const offline = useIsOfflineDocument(documentId);
  const embedded = useEditorChrome((s) => !!s.embedMode);
  // Setting it up is an Editor's in person (signed in): the api's `manages`.
  const signedIn = useEditorChrome((s) => !!s.accountUserId);
  const readingReachable = !!documentId && !offline && !embedded && signedIn;
  const knowledge = useMemo<PageTreeKnowledge>(() => {
    // A field set here moves the version, not the tab list, so every read names it.
    const fieldsOf = (page: Parameters<typeof pageKnowledgeStore.fieldsOf>[0]) =>
      pageKnowledgeStore.fieldsOf(page, knowledgeVersion);
    const inContext = new Set<string>();
    for (const tab of tabs) {
      if (pageTrust(fieldsOf(tab), reviewEvery, now).fields.context) inContext.add(tab.id);
    }
    return {
      marks: trustMarks(tabs, reviewEvery, now, fieldsOf),
      approvalMarks: approvalMarks(tabs, fieldsOf),
      suggestionCounts: documentId
        ? pageKnowledgeStore.suggestionCountsOf(documentId, knowledgeVersion)
        : undefined,
      inContext,
      canVerify: knowledgeActions.rights.verify,
      canEditFields: knowledgeActions.rights.editFields,
      onVerify: knowledgeActions.verify,
      onSetContext: (id, on) => knowledgeActions.setFields(id, { context: on }, 'context'),
      // Request Approval starts here, in the page's menu (owner 2026-11-21): the page opens with Page Health's
      // request form showing.
      canRequestApproval: (id) => {
        const tab = tabs.find((t) => t.id === id);
        if (!tab) return false;
        const fields = pageKnowledgeStore.fieldsOf(tab) as { approval?: unknown } | undefined;
        return approvalActionsOf(approvalOfFields(fields), approvalCaller).includes('request');
      },
      onRequestApproval: (id) => {
        selectPage(chrome.get(), id);
        askApproval(id);
      },
      // Require Reading, in the page's menu while the page is not Required Reading (owner 2026-11-23: "require
      // reading should be in the page context menu until enabled, not always shown"): an Editor's, read when the menu
      // opens. A page not read yet this session offers it too; its modal shows the page as it stands.
      canRequireReading: (id) =>
        requireReadingOffered(
          knowledgeActions.rights.editFields,
          readingReachable,
          readingStore.entryOf(documentId ?? '', id),
        ),
      onRequireReading: (id) => {
        selectPage(chrome.get(), id);
        askReading(id);
      },
      watchRows: (id, onClose, separated) => (
        <PageWatchMenuRows id={id} onClose={onClose} separated={separated} />
      ),
    };
  }, [
    tabs,
    now,
    reviewEvery,
    knowledgeVersion,
    knowledgeActions,
    approvalCaller,
    chrome,
    documentId,
    readingReachable,
  ]);

  const onRenameKnowledgebase = useCallback(
    (next: string) => {
      const trimmed = truncateName(next);
      if (trimmed && trimmed !== chrome.get().documentName) chrome.get().nameDocument(trimmed);
    },
    [chrome],
  );

  const { connected, dialog: connectDialog } = useConnectedRows();
  // The label filter's pages (page-surface.md "The label filter"): one pass when the filter or the pages change.
  const labelOnly = useLabelFilterPages();
  // The quick filters, from the marks the rows already show; a filter left on whose pages are gone reads as none.
  const { pagesFilter } = useSidebarViewState(documentId);
  const sets = useMemo(
    () =>
      quickFilterSets({
        pages: tabs,
        marks: knowledge.marks ?? new Map(),
        approvalMarks: knowledge.approvalMarks ?? new Map(),
        suggestionCounts: knowledge.suggestionCounts,
      }),
    [tabs, knowledge],
  );
  const quickSet = pagesFilter === 'all' ? null : sets[pagesFilter];
  const filter: PagesFilter = quickSet && quickSet.size > 0 ? pagesFilter : 'all';
  const only = useMemo(
    () => bothKeep(labelOnly, filter === 'all' ? null : sets[filter]),
    [labelOnly, filter, sets],
  );
  const quick = useMemo<PagesQuick>(
    () => ({
      filter,
      counts: { due: sets.due.size, waiting: sets.waiting.size },
      onFilter: (next) => {
        if (!documentId) return;
        track('UI', 'Used', `PagesFilter${next[0]!.toUpperCase()}${next.slice(1)}`);
        sidebarViewStore.setPagesFilter(documentId, next);
      },
    }),
    [filter, sets, documentId],
  );

  const onRevealActive = useCallback(() => {
    if (!documentId) return;
    openParentsOf(documentId, chrome.get().tabs, [activeId]);
    if (labelOnly && !labelOnly.has(activeId)) labelFilterStore.clear(documentId);
    if (quickSet && !quickSet.has(activeId)) sidebarViewStore.setPagesFilter(documentId, 'all');
  }, [chrome, documentId, activeId, labelOnly, quickSet]);

  return {
    tabs,
    activeId,
    onRevealActive,
    connected,
    connectDialog,
    only,
    labelOnly,
    quick,
    opened,
    onSetOpen,
    canEdit,
    isOutOfScope,
    people: participantsByTab.size > 0 ? people : undefined,
    renameNonce,
    actions,
    knowledge,
    name,
    onRenameKnowledgebase: canEdit ? onRenameKnowledgebase : undefined,
  };
}
