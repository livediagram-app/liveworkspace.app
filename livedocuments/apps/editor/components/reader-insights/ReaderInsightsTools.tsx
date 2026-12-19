'use client';

// Reader Insights' icon in the footer's Tools, in Collaborate (docs/specs/012-collaboration/reader-insights.md "The
// tool", "Share roles"; liveworkspace/docs/specs/004-index/footer-tools-menu.md; blueprint RI15): offered to the owner
// and Editors of a document in the cloud, never to a Participant, a Viewer, a link visitor below Editor, a tab-scoped
// grant, a Community visit, an embed or a workbench frame. The api refuses everyone else anyway. Its panel's code
// loads the first time it opens. Every plan has it for the last 7 days (Work Tracker 1971), so the icon wears no Pro
// mark: the longer ranges carry it inside the panel.
import { lazy, Suspense, useMemo } from 'react';
import { layOutPages, pageKindOf, pagesOf } from '@livedocuments/document';
import { lucideScanEye } from '@liveworkspace/icons/lucide';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { lucideGlyph } from '@livedocuments/ui';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { track } from '@/lib/telemetry';
import { pageNoun } from './reader-insights-words';

export const READER_INSIGHTS_TOOL_ID = 'reader-insights';
const ReaderInsightsIcon = lucideGlyph(lucideScanEye, 16);
const NONE: readonly ChromeToolsItem[] = [];

const ReaderInsightsPanel = lazy(() =>
  import('./ReaderInsightsPanel').then((m) => ({ default: m.ReaderInsightsPanel })),
);

/** Whether this person is offered the tool here (RI15). */
export function readerInsightsOffered(s: {
  documentId: string | null;
  editor: boolean;
  tabScoped: boolean;
  embed: boolean;
  workbench: boolean;
  community: boolean;
  offline: boolean;
}): boolean {
  return (
    !!s.documentId &&
    s.editor &&
    !s.tabScoped &&
    !s.embed &&
    !s.workbench &&
    !s.community &&
    !s.offline
  );
}

export function ReaderInsightsTools() {
  const documentId = useEditorChrome((s) => s.documentId);
  const editor = useEditorChrome((s) => s.can.level === 'edit');
  const tabScoped = useEditorChrome((s) => s.sessionTabScope !== null);
  const embed = useEditorChrome((s) => s.embedMode);
  const workbench = useEditorChrome((s) => s.workbench !== null);
  const community = useEditorChrome((s) => s.sessionCommunity !== null);
  const ownerId = useEditorChrome((s) => s.selfParticipant.id);
  const shareCode = useEditorChrome((s) => s.sessionShareCode);
  const tab = useEditorChrome((s) => s.activeTab);
  const manyTabs = useEditorChrome((s) => s.tabs.length > 1);
  const offline = useIsOfflineDocument(documentId ?? null);
  const offered = readerInsightsOffered({
    documentId,
    editor,
    tabScoped,
    embed,
    workbench,
    community,
    offline,
  });
  // The open tab's pages in order, and what they are called.
  const pages = useMemo(() => layOutPages(pagesOf(tab)), [tab]);
  const pageIds = useMemo(() => pages.map((p) => p.id), [pages]);
  const noun = pageNoun(pages[0] ? pageKindOf(pages[0]) : null);
  const who = useMemo(() => ({ ownerId, shareCode }), [ownerId, shareCode]);
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered && documentId
        ? [
            {
              id: READER_INSIGHTS_TOOL_ID,
              group: 'collaborate',
              label: 'Reader Insights',
              shortLabel: 'Readers',
              description: 'Who opened this document and how far they read.',
              icon: <ReaderInsightsIcon />,
              help: <HelpArticleLink article="readerInsights" variant="header" />,
              onSelect: () => {},
              view: () => {
                track('UI', 'Opened', 'ReaderInsights');
                return (
                  <Suspense fallback={<ToolSkeleton label="Loading Reader Insights" />}>
                    <ReaderInsightsPanel
                      documentId={documentId}
                      who={who}
                      tabId={tab.id}
                      tabName={tab.name}
                      pageIds={pageIds}
                      noun={noun}
                      manyTabs={manyTabs}
                    />
                  </Suspense>
                );
              },
            },
          ]
        : NONE,
    [offered, documentId, who, tab.id, tab.name, pageIds, noun, manyTabs],
  );
  usePublishToolsItems(READER_INSIGHTS_TOOL_ID, items);
  return null;
}
