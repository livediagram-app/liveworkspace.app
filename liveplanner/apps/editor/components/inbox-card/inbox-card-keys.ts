// The Inbox's keys inside its card page (liveworkspace/docs/specs/004-index/inbox-reading.md "Keys", docs/specs/013-
// workspace/workbench-embeds.md "The card page"): while no field of the card has the keyboard, J, K, E, H, U, Enter
// and Escape are the Inbox's, handed up to it as `card-keys`; R is the card's own (its reply box). In a field every key
// is the field's, but Escape, which lets the field go so the next key is the Inbox's again.
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import { INBOX_CARD_KEYS, type InboxCardKey } from '@liveplanner/api-schema';

export type InboxCardKeyAction =
  { kind: 'inbox'; key: InboxCardKey } | { kind: 'reply' } | { kind: 'blur' } | null;

const KEYS: readonly string[] = INBOX_CARD_KEYS;

/** Whether the element takes typing (a field, a text box, a contenteditable body, a select). */
export function takesTyping(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = (el as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file'].includes(
    type,
  );
}

/** What a key pressed in the card page does: the Inbox's, the card's reply box, letting a field go, or nothing. */
export function inboxCardKeyAction(
  e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'defaultPrevented'> &
    Partial<Pick<KeyboardEvent, 'isComposing' | 'keyCode'>>,
  target: Element | null,
  inMenu: boolean,
): InboxCardKeyAction {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return null;
  // An input method's keys are its own, Escape too.
  if (isComposingKey(e)) return null;
  if (takesTyping(target)) return e.key === 'Escape' ? { kind: 'blur' } : null;
  // An open menu or dialog keeps its own keys (its Escape closes it).
  if (inMenu) return null;
  // Enter on a button or a link is that control's.
  if (e.key === 'Enter' && target && target.closest('button, a, [role="button"], [role="tab"]'))
    return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === 'r') return { kind: 'reply' };
  return KEYS.includes(key) ? { kind: 'inbox', key: key as InboxCardKey } : null;
}
