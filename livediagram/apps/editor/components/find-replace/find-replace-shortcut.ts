// Find & Replace's key (docs/specs/007-editor/find-and-replace.md "Where it sits"): Alt+Shift+F, ⌥⇧F on a Mac, by the
// key's place (`KeyF`) so every layout has it. No browser or OS binds it; Cmd/Ctrl+F stays the browser's own find.
// Never with Cmd or Ctrl, and never AltGr's Ctrl+Alt, which types characters on many layouts. Pure over the event.
import { altGraphHeld, type ComposedKeyLike } from '@liveworkspace/workbench/lib/composed-key';

/** The row Settings > Keyboard lists for it. */
export const FIND_REPLACE_SHORTCUT_KEYS = ['⌥', '⇧', 'F'] as const;

export function isFindReplaceChord(
  e: ComposedKeyLike & Pick<KeyboardEvent, 'shiftKey' | 'metaKey' | 'ctrlKey'>,
): boolean {
  if (!e.altKey || !e.shiftKey || e.metaKey || e.ctrlKey) return false;
  if (altGraphHeld(e)) return false;
  return e.code === 'KeyF';
}
