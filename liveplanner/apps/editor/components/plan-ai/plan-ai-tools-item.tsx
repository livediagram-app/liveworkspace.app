'use client';

// Edit with AI in the footer's Tools (docs/specs/026-plan/plan-ai.md "In Tools"; Work Tracker 1838): Plan AI, under
// Find right after Ask AI, on a Board, Sheet, Form or Dashboard tab. It opens inside Tools, which stays open beside the
// canvas while AI works on it, and can be pinned to the bottom-right bar as any tool can. This module is the row
// alone: the thread, the composer and the AI client load when it is first opened.
import { useEffect, useMemo } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { prefetchWhenIdle } from '@liveworkspace/workbench/lib/idle-prefetch';
import { EditWithAiIcon } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { isPlanAiKind, type PlanAiRole } from '@liveplanner/items';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import { usePlanTabKind } from '@/hooks/plan/plan-cover-store';
import { planAiRoleOf } from './plan-ai-role';

export const PLAN_AI_TOOL_ID = 'edit-with-ai';

// A prefetched lazy panel (@liveworkspace/ui/lazy-panel): its code is fetched once the page is idle while the row is
// offered, so opening it (from Tools or its pinned button) draws the tool in its first commit at its own size, never
// its skeleton first (Work Tracker 1959). Opened before its code is in, the skeleton holds its place.
const PlanAiToolView = lazyPanel(
  'PlanAiToolView',
  () => import('./PlanAiPanel').then((m) => m.PlanAiToolView),
  {
    onFail: 'throw',
    fallback: function Loading() {
      return <ToolSkeleton label="Loading Edit with AI" />;
    },
  },
);

/** The row for the open tab, or null where Edit with AI is not offered: No AI on (ai-keys.md "No AI"), or a tab that
 *  is not a Board, Sheet, Form or Dashboard (a Session tab). A Viewer asks and changes nothing, so the row says so;
 *  a guest gets it too, with Sign In, and its view asks them to. */
export function usePlanAiToolsItem({
  aiEnabled,
  tabKind,
  role,
  signedIn,
}: {
  aiEnabled: boolean;
  tabKind: string | null;
  role: PlanAiRole;
  signedIn: boolean;
}): ChromeToolsItem | null {
  const kind = tabKind && isPlanAiKind(tabKind) ? tabKind : null;
  const viewer = role === 'view';
  useEffect(
    () => (aiEnabled && !!kind ? prefetchWhenIdle([PlanAiToolView.preload]) : undefined),
    [aiEnabled, kind],
  );
  return useMemo<ChromeToolsItem | null>(() => {
    if (!aiEnabled || !kind) return null;
    return {
      id: PLAN_AI_TOOL_ID,
      group: 'find',
      // After Ask AI in Find.
      rank: 1,
      label: viewer ? 'Ask AI About This Tab' : 'Edit with AI',
      shortLabel: viewer ? 'Ask This Tab' : 'Edit with AI',
      description: viewer ? `Ask about this ${kind}.` : `Ask for changes to this ${kind}.`,
      // A pencil and a star, apart from Ask AI's sparkle beside it.
      icon: <EditWithAiIcon size={16} />,
      onSelect: () => {},
      // Used alongside the canvas: a press on it leaves Tools open while AI's changes land.
      keepOpen: true,
      ...(signedIn ? {} : { badges: ['Sign In'] }),
      view: () => <PlanAiToolView />,
    };
  }, [aiEnabled, kind, viewer, signedIn]);
}

/** Puts Edit with AI in Tools while the editor's canvas chrome is mounted (CanvasChrome draws it, so it goes with the
 *  chrome). Renders nothing. */
export function PlanAiToolsPublisher() {
  const ctx = useEditorContext();
  const plan = usePlan();
  const item = usePlanAiToolsItem({
    aiEnabled: useAiEnabled(),
    tabKind: usePlanTabKind(),
    role: planAiRoleOf(ctx.isReadOnly, !!plan?.canEditCards),
    signedIn: !!ctx.accountUserId,
  });
  usePublishToolsItems(
    'plan-ai',
    useMemo(() => (item ? [item] : NO_ITEMS), [item]),
  );
  return null;
}

const NO_ITEMS: ChromeToolsItem[] = [];
