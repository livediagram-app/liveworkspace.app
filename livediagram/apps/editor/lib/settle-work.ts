'use client';

// Everything in hand settled into the document, now (docs/specs/027-repositories/github-diagrams.md "Unsaved when it
// locks"): a gesture released where the pointer is, a look shown under the pointer taken off, a dialog's draft put in, and what is being typed
// committed, so what is read next from the tabs holds all of it. For a diagram that is about to lock under somebody.
import { flushSync } from 'react-dom';
import { saveHeldTyping } from '@liveworkspace/workbench/lib/page-leave';
import { heldSettles } from '@liveworkspace/workbench/lib/settle';

// The press in progress: where it began and where it is. Every canvas gesture ends on a window or element pointerup.
let press: { target: EventTarget; at: PointerEventInit } | null = null;
let watching = false;

function watch(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  const read = (e: PointerEvent): PointerEventInit => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    isPrimary: e.isPrimary,
    clientX: e.clientX,
    clientY: e.clientY,
    altKey: e.altKey,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    shiftKey: e.shiftKey,
  });
  const over = () => {
    press = null;
  };
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isPrimary && e.target) press = { target: e.target, at: read(e) };
    },
    true,
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (press && e.isPrimary) press.at = read(e);
    },
    true,
  );
  window.addEventListener('pointerup', over, true);
  window.addEventListener('pointercancel', over, true);
}
watch();

function release(): void {
  const held = press;
  if (!held) return;
  press = null;
  // An element redrawn since the press is out of the page: the window's own listeners still hear it.
  const { target, at } = held;
  const from = target instanceof Node && !target.isConnected ? window : target;
  from.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
}

// One that fails never stops the rest.
function attempt(what: string, run: () => void): void {
  try {
    // Each drawn before the next reads what it left.
    flushSync(run);
  } catch (err) {
    console.warn('[settle] failed', { what, error: String(err) });
  }
}

/** Settles all of it at once, and answers with any words that had nowhere to go (an unfinished form's). Never inside a
 *  render or an effect: it draws. */
export function settleWork(): string[] {
  const unplaced: string[] = [];
  attempt('gesture', release);
  for (const run of heldSettles())
    attempt('held', () => {
      const words = run();
      if (words?.trim()) unplaced.push(words.trim());
    });
  attempt('typing', saveHeldTyping);
  // What an effect of the above wrote (a drag's landing).
  attempt('drawn', () => {});
  return unplaced;
}
