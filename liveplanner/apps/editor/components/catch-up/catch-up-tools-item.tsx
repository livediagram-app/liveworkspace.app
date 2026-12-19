'use client';

// Catch Up in the footer's Tools, leading Collaborate (docs/specs/026-plan/catch-up.md; liveworkspace/docs/specs/
// 004-index/footer-tools-menu.md): offered wherever the plan's cards are loaded, to everyone who can see the plan,
// Viewers included, as it only reads. Its icon counts the cards others changed since the reader's last visit, read
// once as the plan opens. The publisher also keeps the last visit, set as the plan closes. The view loads lazily.
import { lazy, Suspense, useMemo, useState } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideNewspaper } from '@liveworkspace/icons/lucide';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type {
  ChromeToolsItem,
  ToolCount,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import { catchUpSince } from '@liveplanner/items';
import { useLastVisit, useLastVisitOnClose } from './catch-up-visit';
import { useCatchUp } from './useCatchUp';

export const CATCH_UP_TOOL_ID = 'catch-up';

const CatchUpIcon = lucideGlyph(lucideNewspaper, 16);
const CatchUpToolView = lazy(() =>
  import('./CatchUpToolView').then((m) => ({ default: m.CatchUpToolView })),
);

/** The row, with the badge's count when there is one. */
export function catchUpToolsItem(count: number): ChromeToolsItem {
  const badge: ToolCount | undefined =
    count > 0 ? { value: count, one: 'card changed', many: 'cards changed' } : undefined;
  return {
    id: CATCH_UP_TOOL_ID,
    group: 'collaborate',
    // First in Collaborate: what others did, before the tools to work with them.
    rank: -1,
    label: 'Catch Up',
    description: 'What changed since you last looked.',
    icon: <CatchUpIcon />,
    onSelect: () => {},
    ...(badge ? { count: badge } : {}),
    view: (tools) => (
      <Suspense fallback={<ToolSkeleton label="Loading Catch Up" />}>
        <CatchUpToolView tools={tools} />
      </Suspense>
    ),
  };
}

/** Puts Catch Up in Tools while the editor's canvas chrome is mounted with a plan, keeps the last visit, and reads the
 *  badge's count once. Renders nothing. */
export function CatchUpToolsPublisher() {
  const ctx = useEditorContext();
  const plan = usePlan();
  const personId = plan?.self?.id ?? null;
  const planId = plan?.itemsScope?.projectId ?? null;
  useLastVisitOnClose(personId, planId);
  const lastVisit = useLastVisit(personId, planId);
  // The badge counts from the last visit to the moment the plan opened (or Mark All Seen was pressed).
  const [opened] = useState(() => Date.now());
  const now = Math.max(opened, lastVisit ?? 0);
  const since = lastVisit === null ? null : catchUpSince('last-visit', lastVisit, now).since;
  const state = useCatchUp({
    plan,
    tabs: ctx.tabs,
    threads: ctx.cardThreads?.threads,
    since,
    now,
  });
  const count = state.status === 'ready' ? state.catchUp.cards : 0;
  const hasPlan = !!plan;
  const item = useMemo(() => (hasPlan ? catchUpToolsItem(count) : null), [hasPlan, count]);
  usePublishToolsItems(
    'catch-up',
    useMemo(() => (item ? [item] : NO_ITEMS), [item]),
  );
  return null;
}

const NO_ITEMS: ChromeToolsItem[] = [];
