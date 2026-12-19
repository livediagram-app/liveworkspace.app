'use client';

// Trace's row in the footer's Tools (docs/specs/008-canvas/trace.md "Where it sits", "Share roles"): in Organise,
// for everyone who can see the tab, Viewers included, in every mode; never in an embed, which has no footer Tools.
// Its view loads when first opened.
import { lazy, Suspense, useMemo } from 'react';
import { lucideRoute } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useTracePeek } from './trace-state';

/** A route: two points joined by a winding line. */
export const TraceIcon = /* @__PURE__ */ lucideGlyph(lucideRoute, 16);

export const TRACE_TOOL_ID = 'trace';

const TracePanel = lazy(() => import('./TracePanel').then((m) => ({ default: m.TracePanel })));

const NONE: readonly ChromeToolsItem[] = [];

export function useTraceTool({ offered }: { offered: boolean }): void {
  // A phone peeking at the trace: Tools steps aside, the peek bar holding the way back.
  const peeking = useTracePeek();
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered
        ? [
            {
              id: TRACE_TOOL_ID,
              group: 'canvas',
              label: 'Trace',
              description: 'See what a box depends on and affects.',
              icon: <TraceIcon size={16} />,
              onSelect: () => {},
              // Boxes are picked on the canvas behind it: closed by hand.
              keepOpen: true,
              stepAside: peeking,
              help: <HelpArticleLink article="trace" variant="header" />,
              view: ({ sheet, nest }) => (
                <Suspense fallback={<ToolSkeleton label="Loading Trace" />}>
                  <TracePanel sheet={sheet} nest={nest} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, peeking],
  );
  usePublishToolsItems(TRACE_TOOL_ID, items);
}
