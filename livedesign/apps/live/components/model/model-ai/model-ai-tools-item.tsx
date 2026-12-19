'use client';

// Edit with AI in the footer's Tools on a model tab (docs/specs/032-model/model-ai.md "In Tools"; Work Tracker 1843):
// Model AI, under Find right after Ask AI, named as liveplanner's is. It opens inside Tools, which stays open beside the
// model while AI works on it, and starts pinned to the bottom-right bar, where the model tab's Ask AI button was. This
// module is the row alone: the thread, the composer and the AI client load when it is first opened.
import { useEffect, useMemo } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { prefetchWhenIdle } from '@liveworkspace/workbench/lib/idle-prefetch';
import { EditWithAiIcon } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { CORNER_ORDER } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import type { ModelAiRole } from '@livedesign/api-schema';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { setModelAiHost } from './model-ai-host';
import { modelAiRoleOf } from './model-ai-role';

/** The same id as liveplanner's Edit with AI, so the one tool reads as one across the apps. */
export const MODEL_AI_TOOL_ID = 'edit-with-ai';

// A prefetched lazy panel (@liveworkspace/ui/lazy-panel): its code is fetched once the page is idle while the row is
// offered, so opening it (from Tools or its pinned button) draws the tool in its first commit at its own size, never
// its skeleton first (Work Tracker 1959). Opened before its code is in, the skeleton holds its place.
const ModelAiToolView = lazyPanel(
  'ModelAiToolView',
  () => import('./ModelAiPanel').then((m) => m.ModelAiToolView),
  {
    onFail: 'throw',
    fallback: function Loading() {
      return <ToolSkeleton label="Loading Edit with AI" />;
    },
  },
);

/** The row on a model tab, or null where Edit with AI is not offered: No AI on (ai-keys.md "No AI"), or any other kind
 *  of tab. Someone who may not change the model asks only, so the row says so; a guest gets it too, with Sign In, and
 *  its view asks them to. */
export function useModelAiToolsItem({
  aiEnabled,
  modelTab,
  role,
  signedIn,
}: {
  aiEnabled: boolean;
  modelTab: boolean;
  role: ModelAiRole;
  signedIn: boolean;
}): ChromeToolsItem | null {
  const asks = role !== 'edit';
  useEffect(
    () => (aiEnabled && modelTab ? prefetchWhenIdle([ModelAiToolView.preload]) : undefined),
    [aiEnabled, modelTab],
  );
  return useMemo<ChromeToolsItem | null>(() => {
    if (!aiEnabled || !modelTab) return null;
    return {
      id: MODEL_AI_TOOL_ID,
      group: 'find',
      // After Ask AI in Find.
      rank: 1,
      label: asks ? 'Ask AI About This Model' : 'Edit with AI',
      shortLabel: asks ? 'Ask This Model' : 'Edit with AI',
      description: asks ? 'Ask about this model.' : 'Ask for changes to this model.',
      // A pencil and a star, apart from Ask AI's sparkle beside it.
      icon: <EditWithAiIcon size={16} />,
      onSelect: () => {},
      // Used alongside the model: a press on it leaves Tools open while AI's change lands.
      keepOpen: true,
      // It was the model tab's own button, right after Undo and Redo: it starts pinned there, so nothing disappears.
      pinnedByDefault: true,
      cornerOrder: CORNER_ORDER.ai,
      ...(signedIn ? {} : { badges: ['Sign In'] }),
      view: () => <ModelAiToolView />,
    };
  }, [aiEnabled, modelTab, asks, signedIn]);
}

/** Puts Edit with AI in Tools on a model tab while the canvas chrome is mounted, and hands its view the model and the
 *  editor's Undo. Renders nothing. */
export function ModelAiToolsPublisher({
  model,
  onUndo,
}: {
  model: ModelEditorView | null | undefined;
  onUndo: () => void;
}) {
  const ctx = useEditorContext();
  const item = useModelAiToolsItem({
    aiEnabled: useAiEnabled(),
    modelTab: true,
    role: modelAiRoleOf(ctx.can.level),
    signedIn: !!ctx.accountUserId,
  });
  usePublishToolsItems(
    'model-ai',
    useMemo(() => (item ? [item] : NO_ITEMS), [item]),
  );
  useEffect(() => {
    if (!model) return;
    const mine = { view: model, onUndo };
    setModelAiHost(mine);
    return () => setModelAiHost(null);
  }, [model, onUndo]);
  return null;
}

const NO_ITEMS: ChromeToolsItem[] = [];
