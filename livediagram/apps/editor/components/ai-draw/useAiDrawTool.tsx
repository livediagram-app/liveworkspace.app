'use client';

// Draw with AI's row in the footer's Tools (docs/specs/024-agents/ai-drawing.md "The tool", "Share roles"): for an
// Editor of the canvas, and for someone not signed in (the row wears Sign In and the tool asks them to); never for a
// Participant, a Viewer, an embed, the Community or a one-tab link's frame. Its view is loaded when first opened. The
// other ways in (the empty tab's start, the selection's bars) open Tools at it with `openAiDraw`. None of them is
// offered while the person has No AI on (liveworkspace ai-keys.md "No AI"); all come back with AI.
import { lazy, Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { lucideWandSparkles } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  requestToolsView,
  usePublishToolsItems,
} from '@liveworkspace/workbench/components/chrome/tools-door';

/** Draw with AI's own mark, a wand drawing sparks: not Ask AI's sparkle, so the two Tools rows read apart. */
export const AiDrawIcon = /* @__PURE__ */ lucideGlyph(lucideWandSparkles, 16);

export const AI_DRAW_TOOL_ID = 'ai-draw';

const AiDrawTool = lazy(() => import('./AiDrawTool').then((m) => ({ default: m.AiDrawTool })));

const NONE: readonly ChromeToolsItem[] = [];

// Whether the row is up, for the selection's bars (Edit with AI shows only while Tools can open at it).
let offeredNow = false;
const offeredListeners = new Set<() => void>();
const setOffered = (next: boolean) => {
  if (offeredNow === next) return;
  offeredNow = next;
  offeredListeners.forEach((l) => l());
};
const subscribeOffered = (l: () => void) => {
  offeredListeners.add(l);
  return () => void offeredListeners.delete(l);
};

/** Whether Draw with AI is offered on this canvas now. */
export function useAiDrawOffered(): boolean {
  return useSyncExternalStore(
    subscribeOffered,
    () => offeredNow,
    () => false,
  );
}

/** Opens Tools at Draw with AI (the start's entry, Edit with AI on a selection). */
export function openAiDraw(): void {
  requestToolsView(AI_DRAW_TOOL_ID);
}

export type AiDrawToolInput = {
  /** Whether the row is drawn at all (an Editor, or someone not signed in; not an embed or the Community). */
  offered: boolean;
  signedIn: boolean;
  /** Set for a canvas kept Offline: its Sync. */
  sync: (() => Promise<void>) | null;
};

export function useAiDrawTool({ offered: canOffer, signedIn, sync }: AiDrawToolInput): void {
  const aiEnabled = useAiEnabled();
  const offered = canOffer && aiEnabled;
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered
        ? [
            {
              id: AI_DRAW_TOOL_ID,
              group: 'automate',
              label: 'Draw with AI',
              description: 'Describe a diagram, or say what to change on this tab.',
              icon: <AiDrawIcon size={16} />,
              onSelect: () => {},
              // The canvas stays in reach while the AI works: closed by hand.
              keepOpen: true,
              ...(signedIn ? {} : { badges: ['Sign In'] }),
              view: () => (
                <Suspense fallback={<ToolSkeleton label="Loading Draw with AI" />}>
                  <AiDrawTool signedIn={signedIn} sync={sync} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, signedIn, sync],
  );
  usePublishToolsItems(AI_DRAW_TOOL_ID, items);
  useEffect(() => {
    setOffered(offered);
    return () => setOffered(false);
  }, [offered]);
}
