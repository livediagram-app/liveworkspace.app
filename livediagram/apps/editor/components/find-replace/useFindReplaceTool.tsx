'use client';

// Find & Replace's row in the footer's Tools (docs/specs/007-editor/find-and-replace.md "Where it sits", "Share
// roles"): in Find after Search, for everyone in the app's chrome (find-only unless an Editor), kept open beside the
// canvas, its view loaded when first opened; and its keys, Cmd/Ctrl+F and Alt+Shift+F, which open Tools at it with the
// Find field focused.
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { lucideReplace } from '@liveworkspace/icons/lucide';
import { isInMenuSurface, lucideGlyph } from '@liveworkspace/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  openToolFromTools,
  usePublishToolsItems,
} from '@liveworkspace/workbench/components/chrome/tools-door';
import { isApplePlatform } from '@liveworkspace/workbench/lib/key-label';
import { anyModalOpen } from '@liveworkspace/workbench/lib/modal-guard';
import { isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { isFindKey } from '@liveworkspace/workbench/hooks/editor/find-shortcut';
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

// Alt+Shift+F belongs to the canvas: a text field (but the tool's own), a menu or a dialog keeps it.
function chordIsOurs(e: KeyboardEvent): boolean {
  if (!isFindReplaceChord(e) || anyModalOpen() || isInMenuSurface(e.target)) return false;
  if (!isTypingTarget(e.target)) return true;
  return e.target instanceof Element && e.target.closest('[data-find-replace]') !== null;
}

function open(): void {
  setFindReplace({ focusAsk: readFindReplace().focusAsk + 1, peeking: false });
  openToolFromTools(FIND_REPLACE_TOOL_ID);
}

export function useFindReplaceTool({
  offered,
  canReplace,
  shortcuts,
  presenting,
}: {
  // The app's chrome (its footer's Tools): every role, never an embed.
  offered: boolean;
  // An Editor (`can.level === 'edit'`, not read-only); everyone else has it find-only.
  canReplace: boolean;
  // Keyboard Shortcuts on: Alt+Shift+F follows it, Cmd/Ctrl+F holds regardless.
  shortcuts: boolean;
  // A deck presenting: no Tools to open, so both keys open nothing.
  presenting: boolean;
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
              description: canReplace
                ? 'Find text on this tab or every tab, and replace it.'
                : 'Find text on this tab or every tab.',
              icon: <FindReplaceIcon size={16} />,
              onSelect: () => {},
              // Matches are shown on the canvas behind it: closed by hand.
              keepOpen: true,
              stepAside: peeking,
              help: <HelpArticleLink article="findAndReplace" variant="header" />,
              view: ({ sheet }) => (
                <Suspense fallback={<ToolSkeleton label="Loading Find & Replace" />}>
                  <FindReplacePanel sheet={sheet} findOnly={!canReplace} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, canReplace, peeking],
  );
  usePublishToolsItems(FIND_REPLACE_TOOL_ID, items);

  useEffect(() => {
    if (!offered) return;
    const apple = isApplePlatform();
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (isFindKey(e, apple)) {
        // Cmd/Ctrl+F, from anywhere a text field included: always claimed, so the browser's find (blind to the
        // canvas) never opens; a dialog or a presenting deck stays in front, so nothing opens behind it.
        e.preventDefault();
        if (!presenting && !anyModalOpen()) open();
        return;
      }
      if (!shortcuts || presenting || !chordIsOurs(e)) return;
      // Claimed before the canvas hears it, so a Mac's ⌥⇧F never types its character into a selected label.
      e.preventDefault();
      open();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [offered, shortcuts, presenting]);
}
