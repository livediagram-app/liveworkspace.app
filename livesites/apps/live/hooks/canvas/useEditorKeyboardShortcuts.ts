// The editor's global keyboard shortcuts (docs/specs/004-interface-design/site-editor.md "Keyboard"). The site's own
// keys (useSiteKeys) run before these and claim what they take.
//
// The listener reads its callbacks through a ref, so it attaches once and still runs the latest render's: keyed on
// them, it re-attached every render and ran a stale undo.

import { useEffect } from 'react';
import { isInMenuSurface } from '@livesites/ui';
import { modalOwnsKey } from '@liveworkspace/workbench/lib/modal-guard';
import {
  runModShortcut,
  swallowedChord,
  type EditorKeyboardShortcutsDeps,
} from './editor-shortcut-keys';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import {
  isTypingTarget,
  handsHistoryChordsOn,
  passesSearchChords,
} from '@liveworkspace/workbench/lib/typing-target';
import { altGraphHeld } from '@liveworkspace/workbench/lib/composed-key';

export function useEditorKeyboardShortcuts(deps: EditorKeyboardShortcutsDeps): void {
  const liveRef = useLatest(deps);

  useEffect(() => {
    if (!deps.enabled) return;
    const handleKey = (e: KeyboardEvent) => {
      // A modal dialog owns the keyboard while open.
      if (modalOwnsKey(e)) return;
      // So does a menu holding focus (docs/specs/004-interface-design/menus.md).
      if (isInMenuSurface(e.target)) return;
      // A closer handler already claimed this keystroke.
      if (e.defaultPrevented) return;
      const live = liveRef.current;
      const target = e.target as Element | null;
      // <select> included: a letter press there is the browser's type-ahead.
      const inText = isTypingTarget(target);
      // AltGr's Ctrl is not one the person pressed (@liveworkspace/workbench/lib/composed-key.ts).
      const mod = e.metaKey || (e.ctrlKey && !altGraphHeld(e));
      const lower = e.key.toLowerCase();

      // Escape peels one layer a press: the selection, then zen mode (docs/specs/007-editor/zen-mode.md).
      if (e.key === 'Escape') {
        if (inText) return;
        const { selectedId, multiSelectedIds } = live.readSelection();
        if (selectedId !== null || multiSelectedIds.size > 0) {
          e.preventDefault();
          live.onDeselect();
        } else if (live.zenMode) {
          e.preventDefault();
          live.onToggleZen();
        }
        return;
      }

      if (mod) {
        // An empty start search hands undo and redo on (start-diagramming.md): it has no typing of its own to undo.
        const historyChord = lower === 'z' || lower === 'y';
        if (
          inText &&
          !(historyChord && handsHistoryChordsOn(target)) &&
          !passesSearchChords(e, target)
        )
          return;
        if (!runModShortcut(e, live) && swallowedChord(e)) e.preventDefault();
        return;
      }
      if (inText) return;

      // Shift+1 fits the view. Matched on `code`: Shift turns "1" into "!" on US layouts.
      if (e.shiftKey && e.code === 'Digit1') {
        e.preventDefault();
        live.onFitToScreen();
        return;
      }
      // Alt is never a plain key's (docs/specs/008-canvas/canvas-and-palette.md "Navigate & select").
      if (e.altKey) return;
      if (lower === 'z') {
        e.preventDefault();
        live.onToggleZen();
        return;
      }
      // On a site tab, no other plain key is the editor's (site-editor.md "Keyboard").
      if (live.siteTab) return;
      const tool =
        lower === 'v' || lower === 's' || lower === '1' ? 'select' : lower === 'h' ? 'pan' : null;
      if (tool) {
        e.preventDefault();
        live.setCanvasTool(tool);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deps.enabled, liveRef]);
}
