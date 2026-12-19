// Find & Replace's keys (docs/specs/007-editor/find-and-replace.md "Where it sits"). Pure over the event.
//
// Cmd+F on a Mac, Ctrl+F elsewhere (Work Tracker 1969): the key people know for finding, taken from the browser's own
// find, which cannot see text drawn on the canvas. Matched on the letter the key types, as a browser matches its own,
// or on the key's place when the layout types no Latin letter there. Never with Shift or Alt; on a Mac never Ctrl,
// which moves the caret forward a letter in a text field.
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

type FindKeyLike = Pick<
  KeyboardEvent,
  'key' | 'code' | 'altKey' | 'shiftKey' | 'metaKey' | 'ctrlKey'
>;

/** Cmd+F on an Apple device (`apple`), Ctrl+F on any other. */
export function isFindKey(e: FindKeyLike, apple: boolean): boolean {
  if (e.altKey || e.shiftKey) return false;
  if (apple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey) return false;
  const typed = e.key.toLowerCase();
  if (typed === 'f') return true;
  // A Latin letter other than f is another key on this layout (Dvorak's KeyF types u).
  const latin = typed.length === 1 && typed >= 'a' && typed <= 'z';
  return !latin && e.code === 'KeyF';
}
