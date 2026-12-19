'use client';

// The Ask AI row in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md "The tool"; footer-tools-menu.md),
// under Find after Search, in every app but liveknowledge (whose Ask is a tab of its own). It opens inside Tools, and
// Tools stays open beside the canvas while a source is looked at. This module is the row alone: the tool, its model
// and its popovers load when the row is first opened, so an editor's first load carries none of them.
import { useEffect, useMemo } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { prefetchWhenIdle } from '@liveworkspace/workbench/lib/idle-prefetch';
import { SparkleIcon } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { APP_ITEMS } from '@liveworkspace/sites';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import type { AskHost } from './host';

export type { AskHost } from './host';

export const ASK_TOOL_ID = 'ask-ai';

// A prefetched lazy panel (@liveworkspace/ui/lazy-panel): its code is fetched once the page is idle while the row is
// offered, so opening it (from Tools or its pinned button) draws the tool in its first commit at its own size, never
// its skeleton first (Work Tracker 1959). Opened before its code is in, the skeleton holds its place.
const AskTool = lazyPanel('AskTool', () => import('./AskTool').then((m) => m.AskTool), {
  onFail: 'throw',
  fallback: function Loading() {
    return <ToolSkeleton label="Loading Ask AI" />;
  },
});

/** The row, for an open item; null with none open (`host` null), or while the person has No AI on (ai-keys.md "No
 *  AI"), so it leaves Tools and comes back with AI. */
export function useAskToolsItem(host: AskHost | null): ChromeToolsItem | null {
  const aiEnabled = useAiEnabled();
  useEffect(
    () => (!!host && aiEnabled ? prefetchWhenIdle([AskTool.preload]) : undefined),
    [host, aiEnabled],
  );
  return useMemo<ChromeToolsItem | null>(() => {
    if (!host || !aiEnabled) return null;
    return {
      id: ASK_TOOL_ID,
      group: 'find',
      label: 'Ask AI',
      description: `Ask a question, get an answer from this ${APP_ITEMS[host.app].noun.toLowerCase()}.`,
      icon: <SparkleIcon size={16} />,
      onSelect: () => {},
      // Used alongside the canvas: going to a source leaves the chat open.
      keepOpen: true,
      ...(host.accountId ? {} : { badges: ['Sign In'] }),
      view: (ctx) => <AskTool host={host} ctx={ctx} />,
    };
  }, [host, aiEnabled]);
}
