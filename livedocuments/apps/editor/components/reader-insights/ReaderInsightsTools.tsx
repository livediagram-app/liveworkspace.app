'use client';

// Reader Insights' icon in the footer's Tools, in Collaborate (docs/specs/012-collaboration/reader-insights.md "The
// tool", "Share roles"; liveworkspace/docs/specs/004-index/footer-tools-menu.md; blueprint RI15): offered to the owner
// and Editors of a document in the cloud, never to a Participant, a Viewer, a link visitor below Editor, a tab-scoped
// grant, a Community visit, an embed or a workbench frame. The api refuses everyone else anyway. Its panel's code
// loads the first time it opens. With Pro on, while the person's own subscription read says the owner's tier lacks
// it, the icon wears the Pro mark and its line says "Part of Pro.".
import { lazy, Suspense, useMemo } from 'react';
import { layOutPages, pageKindOf, pagesOf } from '@livedocuments/document';
import { lucideScanEye } from '@liveworkspace/icons/lucide';
import {
  ProBadge,
  proOn,
  useSubscription,
  type SubscriptionLoad,
} from '@liveworkspace/subscription-ui';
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

/** Whether the owner's tier has Reader Insights as the person's own subscription read holds it: their own summary
 *  for their document, the team's for a team's. Null while not known: no mark is drawn on a guess. */
export function insightsIncludedIn(load: SubscriptionLoad, owner: string | null): boolean | null {
  if (load.status !== 'ready' || !owner) return null;
  const { personal, teams } = load.me;
  const summary = personal.owner === owner ? personal : teams.find((t) => t.owner === owner);
  const included: unknown = summary?.limits.readerInsights;
  return typeof included === 'boolean' ? included : null;
}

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
  const teamId = useEditorChrome((s) => s.documentTeamId ?? null);
  const isOwner = useEditorChrome((s) => s.isOwner);
  const accountUserId = useEditorChrome((s) => s.accountUserId ?? null);
  const tab = useEditorChrome((s) => s.activeTab);
  const manyTabs = useEditorChrome((s) => s.tabs.length > 1);
  const offline = useIsOfflineDocument(documentId ?? null);
  const subscription = useSubscription();
  const offered = readerInsightsOffered({
    documentId,
    editor,
    tabScoped,
    embed,
    workbench,
    community,
    offline,
  });
  const ownerScope = teamId
    ? `t:${teamId}`
    : isOwner && accountUserId
      ? `p:${accountUserId}`
      : null;
  const needsPro = proOn() && insightsIncludedIn(subscription, ownerScope) === false;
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
              description: needsPro
                ? 'Who opened this document and how far they read. Part of Pro.'
                : 'Who opened this document and how far they read.',
              icon: <ReaderInsightsIcon />,
              ...(needsPro ? { aside: <ProBadge form="mark" size="sm" round decorative /> } : {}),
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
    [offered, documentId, needsPro, who, tab.id, tab.name, pageIds, noun, manyTabs],
  );
  usePublishToolsItems(READER_INSIGHTS_TOOL_ID, items);
  return null;
}
