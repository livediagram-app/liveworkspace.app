'use client';

// Find & Replace's row in the footer's Tools (docs/specs/007-editor/find-and-replace.md "Where it sits", "Share
// roles"): in Find after Search, for an Editor only, kept open beside the canvas, its view loaded when first opened;
// and its key, Alt+Shift+F, which opens Tools at it with the Find field focused.
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { lucideReplace } from '@liveworkspace/icons/lucide';
import { isInMenuSurface, lucideGlyph } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  openToolFromTools,
  usePublishToolsItems,
} from '@liveworkspace/workbench/components/chrome/tools-door';
import { anyModalOpen } from '@liveworkspace/workbench/lib/modal-guard';
import { isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { isFindReplaceChord } from './find-replace-shortcut';
import { readFindReplace, setFindReplace, useFindReplacePeek } from './find-replace-state';

/** Two lines and a curved arrow swapping them (Lucide's `replace`). */
export const FindReplaceIcon = /* @__PURE__ */ lucideGlyph(lucideReplace, 16);

export const FIND_REPLACE_TOOL_ID = 'find-replace';

/** After livediagram's Search (-2), before Ask AI (0) and Edit with AI (1), whatever order the rows were published in
 *  (footer-tools-menu.md "The grid, in four categories"). */
export const FIND_REPLACE_TOOL_RANK = -1;

const FindReplacePanel = lazy(() =>
  import('./FindReplacePanel').then((m) => ({ default: m.FindReplacePanel })),
);

const NONE: readonly ChromeToolsItem[] = [];

// The key belongs to the canvas: a text field (but the tool's own), a menu or a dialog keeps it.
function keyIsOurs(e: KeyboardEvent): boolean {
  if (!isFindReplaceChord(e) || e.defaultPrevented || anyModalOpen() || isInMenuSurface(e.target))
    return false;
  if (!isTypingTarget(e.target)) return true;
  return e.target instanceof Element && e.target.closest('[data-find-replace]') !== null;
}

export function useFindReplaceTool({
  offered,
  shortcuts,
}: {
  // An Editor in the app's chrome (never a Participant, a Viewer, the Community or an embed).
  offered: boolean;
  // Keyboard Shortcuts on, and no deck presenting.
  shortcuts: boolean;
}): void {
  // A phone looking at a match: Tools steps aside, the peek bar holding the way back.
  const peeking = useFindReplacePeek();
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered
        ? [
            {
              id: FIND_REPLACE_TOOL_ID,
              group: 'find',
              rank: FIND_REPLACE_TOOL_RANK,
              label: 'Find & Replace',
              description: 'Find text on this tab or every tab, and replace it.',
              icon: <FindReplaceIcon size={16} />,
              onSelect: () => {},
              // Matches are shown on the canvas behind it: closed by hand.
              keepOpen: true,
              stepAside: peeking,
              help: <HelpArticleLink article="findAndReplace" variant="header" />,
              view: ({ sheet }) => (
                <Suspense fallback={<ToolSkeleton label="Loading Find & Replace" />}>
                  <FindReplacePanel sheet={sheet} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, peeking],
  );
  usePublishToolsItems(FIND_REPLACE_TOOL_ID, items);

  useEffect(() => {
    if (!offered || !shortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (!keyIsOurs(e)) return;
      // Claimed before the canvas hears it, so a Mac's ⌥⇧F never types its character into a selected label.
      e.preventDefault();
      setFindReplace({ focusAsk: readFindReplace().focusAsk + 1, peeking: false });
      openToolFromTools(FIND_REPLACE_TOOL_ID);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [offered, shortcuts]);
}
