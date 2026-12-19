'use client';

// Diagram Check's row in the footer's Tools (docs/specs/008-canvas/diagram-check.md "Where it sits", "The count",
// "Share roles"): in Organise, for an Editor of the canvas in Diagram mode; never for a Participant, a Viewer, an
// embed, the Community or a one-tab link's frame. While it is offered the tab on show is checked in the background
// (the count on the icon needs it) and its view is loaded when first opened.
import { lazy, Suspense, useMemo } from 'react';
import { lucideClipboardCheck } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { Tab } from '@livediagram/document';
import { useDiagramCheck, useDiagramCheckPeek, useDiagramCheckRunner } from './diagram-check-store';

/** A clipboard with a tick: a check list, apart from Tidy Up's brush. */
export const DiagramCheckIcon = /* @__PURE__ */ lucideGlyph(lucideClipboardCheck, 16);

export const DIAGRAM_CHECK_TOOL_ID = 'diagram-check';

const DiagramCheckPanel = lazy(() =>
  import('./DiagramCheckPanel').then((m) => ({ default: m.DiagramCheckPanel })),
);

const NONE: readonly ChromeToolsItem[] = [];

export type DiagramCheckToolInput = {
  /** An Editor of the whole canvas, in Diagram mode, not an embed or the Community. */
  offered: boolean;
  tab: Tab;
};

export function useDiagramCheckTool({ offered, tab }: DiagramCheckToolInput): void {
  useDiagramCheckRunner(offered ? tab : null);
  const checked = useDiagramCheck();
  // A phone peeking at a row's elements: Tools steps aside, the peek bar holding the way back.
  const peeking = useDiagramCheckPeek() !== null;
  // Errors and warnings, never suggestions. A check of another tab (the one before a switch) counts nothing until
  // this one's arrives. (The lint's own problemCount is not imported here: it would pull the lint into the page.)
  const problems = checked && checked.tabId === tab.id ? checked.check.problems.length : 0;
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered
        ? [
            {
              id: DIAGRAM_CHECK_TOOL_ID,
              group: 'canvas',
              label: 'Diagram Check',
              description: 'Find and fix drawing problems.',
              icon: <DiagramCheckIcon size={16} />,
              onSelect: () => {},
              // Fixes happen on the canvas behind it: closed by hand.
              keepOpen: true,
              stepAside: peeking,
              // In a phone's drawer only as tall as its list: the canvas stays in sight above it.
              hug: true,
              help: <HelpArticleLink article="diagramCheck" variant="header" />,
              count: {
                value: problems,
                one: 'drawing problem',
                many: 'drawing problems',
                tone: 'amber',
              },
              view: ({ sheet }) => (
                <Suspense fallback={<ToolSkeleton label="Loading Diagram Check" />}>
                  <DiagramCheckPanel sheet={sheet} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, problems, peeking],
  );
  usePublishToolsItems(DIAGRAM_CHECK_TOOL_ID, items);
}
