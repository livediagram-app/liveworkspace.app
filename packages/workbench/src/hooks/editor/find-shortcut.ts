// Which find chord a key is (docs/specs/007-editor/find-and-replace.md "Opening and closing"; blueprint "The current
// match"): Cmd/Ctrl+F opens Find and Cmd/Ctrl+Shift+H opens it with Replace, but only while the document has the
// keyboard (the canvas, a selection, the article's writing, or the bar itself). Anywhere else (another text field, a
// dialog, a deck presenting, an embed) the key stays the browser's, so its own find still works there. Pure over the
// event, so the rule is tested without a page.
//
// The one matcher for the command key and a letter (Work Tracker 1972), shared with livediagram's Cmd/Ctrl+F: Cmd on an
// Apple device and Ctrl on any other, never both and never the other (on a Mac Ctrl+F moves the caret a letter forward
// in a text field; elsewhere the system key with F is the system's). Matched on the letter the key types, as a browser
// matches its own find, so Dvorak's Cmd+U (the key where QWERTY has F) is left alone; on the key's place only where the
// layout types no Latin letter there (Cyrillic, Greek).
import { isApplePlatform } from '../../lib/key-label';
import { isTypingTarget } from '../../lib/typing-target';

type FindChord = 'find' | 'replace';

type FindChordContext = {
  // A dialog is open (anyModalOpen), a deck presents, or the editor is an embed.
  standsAside: boolean;
  // An Apple device, whose chords take Cmd; Ctrl elsewhere. The platform's own (isApplePlatform) unless given.
  apple?: boolean;
};

type CommandKeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'metaKey' | 'ctrlKey'>;

/** The platform's command key with `letter` (lower case, a to z): Cmd on an Apple device (`apple`), Ctrl on any other,
 *  never with the other or Alt. Shift is the caller's to rule on. By the letter typed, or by its key (`Key` + the
 *  letter) where the layout types no Latin letter there. */
export function isCommandLetter(e: CommandKeyLike, letter: string, apple: boolean): boolean {
  if (e.altKey) return false;
  if (apple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey) return false;
  const typed = e.key.toLowerCase();
  if (typed === letter) return true;
  // A Latin letter other than this one is another key on this layout (Dvorak's KeyF types u).
  const latin = typed.length === 1 && typed >= 'a' && typed <= 'z';
  return !latin && e.code === `Key${letter.toUpperCase()}`;
}

/** Cmd+F on an Apple device (`apple`), Ctrl+F on any other, never with Shift or Alt. */
export function isFindKey(
  e: CommandKeyLike & Pick<KeyboardEvent, 'shiftKey'>,
  apple: boolean,
): boolean {
  return !e.shiftKey && isCommandLetter(e, 'f', apple);
}

// Where the document has the keyboard even though the target takes typing: the writing, and the Find bar.
const DOCUMENT_TYPING = '.article-flow, [data-find-bar]';

function documentHasKeyboard(target: EventTarget | null): boolean {
  if (!isTypingTarget(target)) return true;
  return target instanceof Element && target.closest(DOCUMENT_TYPING) !== null;
}

export function findChordOf(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'target'>,
  ctx: FindChordContext,
): FindChord | null {
  if (ctx.standsAside) return null;
  const apple = ctx.apple ?? isApplePlatform();
  const chord = isFindKey(e, apple)
    ? 'find'
    : e.shiftKey && isCommandLetter(e, 'h', apple)
      ? 'replace'
      : null;
  if (!chord) return null;
  return documentHasKeyboard(e.target) ? chord : null;
}

/** The writing's selected text, as a query to start from: one line of up to `max` characters, else nothing. */
export function seedFromSelection(max: number): string {
  if (typeof window === 'undefined') return '';
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return '';
  const node = sel.anchorNode;
  const host = node instanceof Element ? node : node?.parentElement;
  if (!host?.closest('.article-flow')) return '';
  const text = sel.toString();
  if (text.length === 0 || text.length > max || text.includes('\n')) return '';
  return text;
}
