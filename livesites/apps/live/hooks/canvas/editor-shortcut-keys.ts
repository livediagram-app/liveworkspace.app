// The editor's chords (docs/specs/007-editor/command-palette.md, docs/specs/004-interface-design/site-editor.md
// "Keyboard"): the deps bag useEditorKeyboardShortcuts reads through its live ref, and the Cmd / Ctrl table, apart from
// the hook so the unit test asserts the key to action mapping directly. The site's own keys are useSiteKeys'.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import type { CanvasTool } from '@/lib/canvas-tool';

export type EditorKeyboardShortcutsDeps = {
  // Read when a key is pressed (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  // A view-only session: undo and redo are off.
  isReadOnly: boolean;
  // A Participant (docs/specs/013-workspace/share-roles.md): read-only, yet it undoes its own changes.
  participant?: boolean;
  undo: () => void;
  redo: () => void;
  // V / H, on a tab with no site: Select and Hand.
  setCanvasTool: (t: CanvasTool) => void;
  // Shift+1 fits the view. A pure view action, every role's, as the zoom chords are.
  onFitToScreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  // Escape with a live selection lets it go, as a press on the empty canvas does.
  onDeselect: () => void;
  // Zen mode (docs/specs/007-editor/zen-mode.md): `Z` toggles it, `Escape` leaves it. Every role's.
  zenMode: boolean;
  onToggleZen: () => void;
  // The tab holds a site (docs/specs/004-interface-design/site-editor.md "Keyboard"): of the plain keys only Z is its.
  siteTab?: boolean;
  // Cmd/Ctrl+. and Cmd/Ctrl+K open the search panel. Every role's: search only navigates.
  onOpenSearch: () => void;
  // The per-device switch in Settings. When false no listener attaches.
  enabled: boolean;
};

// Cmd / Ctrl chords. Returns true when it consumed the event.
//
// The caller keeps what only it can know: that a modal isn't open, that the event wasn't already handled, and that
// focus isn't in a text field.
export function runModShortcut(e: KeyboardEvent, live: EditorKeyboardShortcutsDeps): boolean {
  const key = e.key;
  const lower = key.toLowerCase();
  const run = (action: () => void) => {
    e.preventDefault();
    action();
    return true;
  };
  // + / = zoom in (= is the unshifted + key), - zooms out, 0 resets.
  if (key === '=' || key === '+') return run(live.onZoomIn);
  if (key === '-') return run(live.onZoomOut);
  if (key === '0') return run(live.onZoomReset);
  // '.' rather than 'T', which browsers keep for "new tab"; 'K' is the command palette convention
  // (docs/specs/007-editor/command-palette.md).
  if (key === '.' || (lower === 'k' && !e.altKey)) return run(live.onOpenSearch);
  // A Viewer gets the zoom and search chords above and nothing below.
  if (live.isReadOnly && !live.participant) return false;
  // Redo: Cmd-Shift-Z, Ctrl-Y, Ctrl-Shift-Z. A Participant undoes and redoes its own changes too
  // (docs/specs/013-workspace/share-roles.md); the room puts back any part it may not make.
  if (lower === 'y' || (lower === 'z' && e.shiftKey)) return run(live.redo);
  if (lower === 'z') return run(live.undo);
  return false;
}

// A Set, not `'[]{}'.includes(key)`: an empty key (synthetic events, some IMEs) is a substring of every string.
const BRACKET_KEYS = new Set(['[', ']', '{', '}']);
// The editor's chords that do nothing here, which the browser would act on in their place: Cmd+A selected the page's
// text and Cmd+D bookmarked it.
export function swallowedChord(e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>): boolean {
  const lower = e.key.toLowerCase();
  return (
    lower === 'd' ||
    lower === 'a' ||
    (lower === 'l' && e.shiftKey) ||
    (e.shiftKey &&
      (e.code === 'BracketRight' || e.code === 'BracketLeft' || BRACKET_KEYS.has(e.key)))
  );
}
