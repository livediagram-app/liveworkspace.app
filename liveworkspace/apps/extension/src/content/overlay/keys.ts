// The command bar's keyboard (extension.md "Command bar"): arrows move, Enter inserts the link (or copies it when no
// field was focused), Ctrl or Cmd Enter opens, Escape closes; Tab stays inside the bar.

import { isComposingKey } from '@liveworkspace/ui/composing-key';

export type Intent = 'up' | 'down' | 'first' | 'last' | 'insert' | 'open' | 'close' | null;

type Key = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'> & {
  isComposing?: boolean;
  keyCode?: number;
};

export function intentOf(e: Key): Intent {
  if (isComposingKey(e)) return null;
  switch (e.key) {
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'PageUp':
      return 'first';
    case 'PageDown':
      return 'last';
    case 'Enter':
      if (e.altKey || e.shiftKey) return null;
      return e.metaKey || e.ctrlKey ? 'open' : 'insert';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}

/** The next highlighted row, wrapping at either end; -1 when there are none. */
export function moveIndex(current: number, intent: Intent, count: number): number {
  if (count <= 0) return -1;
  if (intent === 'first') return 0;
  if (intent === 'last') return count - 1;
  if (intent === 'down') return current < 0 ? 0 : (current + 1) % count;
  if (intent === 'up') return current <= 0 ? count - 1 : current - 1;
  return Math.min(Math.max(current, 0), count - 1);
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside `container`: past the last control it goes to the first, and back. True when it moved focus. */
export function trapTab(
  e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>,
  container: HTMLElement,
  active: Element | null,
): boolean {
  if (e.key !== 'Tab') return false;
  const all = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest('[inert],[hidden]'),
  );
  if (!all.length) return false;
  const first = all[0] as HTMLElement;
  const last = all.at(-1) as HTMLElement;
  const inside = active !== null && container.contains(active);
  if (e.shiftKey && (active === first || !inside)) {
    e.preventDefault();
    last.focus();
    return true;
  }
  if (!e.shiftKey && (active === last || !inside)) {
    e.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

/** "Ctrl" or "⌘", as the person's keyboard says it. */
export const modKey = (platform = globalThis.navigator?.platform ?? '') =>
  /Mac|iPhone|iPad/.test(platform) ? '⌘' : 'Ctrl';
