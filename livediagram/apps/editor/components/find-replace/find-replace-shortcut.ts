// Find & Replace's keys (docs/specs/007-editor/find-and-replace.md "Where it sits"). Pure over the event.
//
// Cmd+F on a Mac, Ctrl+F elsewhere (Work Tracker 1969): the key people know for finding, taken from the browser's own
// find, which cannot see text drawn on the canvas. Its matcher is `isFindKey`, the one livedocuments and liveknowledge
// use too (`@liveworkspace/workbench/hooks/editor/find-shortcut`, Work Tracker 1972): by the letter the key types, or the
// key's place when the layout types no Latin letter there; never with Shift or Alt; on a Mac never Ctrl, which moves the
// caret forward a letter in a text field.
//
// Alt+Shift+F, ⌥⇧F on a Mac, by the key's place (`KeyF`) so every layout has it. Never with Cmd or Ctrl, and never
// AltGr's Ctrl+Alt, which types characters on many layouts.
import { altGraphHeld, type ComposedKeyLike } from '@liveworkspace/workbench/lib/composed-key';

/** The row Settings > Keyboard lists for it: ⌘ reads Cmd on a Mac and Ctrl elsewhere. */
export const FIND_SHORTCUT_KEYS = ['⌘', 'F'] as const;
export const FIND_REPLACE_SHORTCUT_KEYS = ['⌥', '⇧', 'F'] as const;

export function isFindReplaceChord(
  e: ComposedKeyLike & Pick<KeyboardEvent, 'shiftKey' | 'metaKey' | 'ctrlKey'>,
): boolean {
  if (!e.altKey || !e.shiftKey || e.metaKey || e.ctrlKey) return false;
  if (altGraphHeld(e)) return false;
  return e.code === 'KeyF';
}
