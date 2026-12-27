// What still has to be saved as the page goes (docs/specs/006-document/per-tab-storage.md "Saving"). A field that waits
// for a pause in typing holds its last words in a timer, and closing, reloading or leaving the page fires no blur and
// never runs the timer, so those words were lost. A field registers how it saves what it holds (`onLeaveSave`), and a
// store how it keeps what is still on its way (`onLeaveKeep`). On the way out every field saves first, then every store
// keeps. A field that saves when it is left is left (`leaveField`), which a closing page never does for it. It runs on
// `beforeunload`, on `pagehide` (where beforeunload never fires: iOS, a discarded tab, the back-forward cache)
// and as the page is hidden, the last a phone may ever tell it; hiding the page takes the focus from its field by
// itself, so there the fields that wait for a pause are saved alone.
import { flushSync } from 'react-dom';
import { commitOpenEdit } from './open-edit';

const saves = new Set<() => void>();
const keeps = new Set<() => void>();
let leaving = false;
let going = false;
let listening = false;

// One that fails never stops the rest.
function runAll(all: ReadonlySet<() => void>): void {
  for (const run of [...all]) {
    try {
      run();
    } catch (err) {
      console.warn('[page-leave] save.failed', { error: String(err) });
    }
  }
}

// The field left by the page's going, to be gone back to if the page stays after all.
let left: HTMLElement | null = null;

// Whether text is typed in it: a text box or an editable region, never a tick box, a button or a list.
function takesText(el: Element | null): el is HTMLElement {
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement)
    return !/^(button|checkbox|radio|range|color|file|submit|reset|image|hidden)$/.test(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

function leaveField(): void {
  const el = document.activeElement;
  if (!takesText(el)) return;
  left = el;
  el.blur();
}

const saveTyping = () => {
  if (saves.size > 0) flushSync(() => runAll(saves));
};

/** Saves the open canvas edit (open-edit.ts) and what every field still holds as the page goes, at once, so what is
 *  read next (the tabs of an unload flush) holds it too. Safe to call twice on the way out. */
export function saveHeldTyping(): void {
  flushSync(() => commitOpenEdit());
  saveTyping();
  flushSync(leaveField);
}

/** Saves what is being typed before the editor itself takes the person elsewhere (following someone onto another tab):
 *  no press elsewhere blurred the field, and one that goes with its tab saves nothing. Safe inside an effect. */
export function saveTypingBeforeMove(): void {
  commitOpenEdit();
  runAll(saves);
  const el = document.activeElement;
  if (takesText(el)) el.blur();
}

function leave(): void {
  leaving = true;
  going = true;
  saveHeldTyping();
  runAll(keeps);
}

function hidden(): void {
  leaving = true;
  saveTyping();
  runAll(keeps);
}

// The page goes on ("Leave site?" answered with Stay, a page the browser kept): its field takes the caret again, unless
// it is gone or something else has it.
function back(): void {
  leaving = false;
  going = false;
  const el = left;
  left = null;
  if (el?.isConnected && (!document.activeElement || document.activeElement === document.body))
    el.focus({ preventScroll: true });
}

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeunload', () => {
    leave();
    // "Leave site?" answered with Stay: the page goes on.
    setTimeout(back, 0);
  });
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hidden();
    else back();
  });
}

const added = (to: Set<() => void>, run: () => void) => {
  listen();
  to.add(run);
  return () => {
    to.delete(run);
  };
};

/** Registers how a field saves what it holds; returns the unregister. Must do nothing when it holds nothing. */
export const onLeaveSave = (save: () => void): (() => void) => added(saves, save);

/** Registers how a store keeps what is still on its way to the server, after every field has saved. */
export const onLeaveKeep = (keep: () => void): (() => void) => added(keeps, keep);

/** Whether the page is going or hidden: a write made now may be the last thing it does. */
export const isPageLeaving = (): boolean =>
  leaving || (typeof document !== 'undefined' && document.visibilityState === 'hidden');

/** Whether the page itself is going (closed, reloaded, left), not only hidden: nothing here will hear an answer. */
export const isPageGoing = (): boolean => going;

// A browser takes 64 KB of keepalive bodies at once, so one write takes at most half of that.
const OUTLIVING_BODY_MAX = 30_000;

/** What a request made as the page goes adds to its fetch, so it outlives the page, where its body is small enough. */
export const outliving = (body: string): { keepalive?: true } =>
  isPageLeaving() && body.length <= OUTLIVING_BODY_MAX ? { keepalive: true } : {};
