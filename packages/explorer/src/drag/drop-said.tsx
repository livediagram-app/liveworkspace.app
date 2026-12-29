'use client';

// What a drop says, now that it shows no toast (liveworkspace/docs/specs/004-index/one-explorer.md "A drop moves
// quietly", Work Tracker 2030): the person watched the item land, so the words go to screen readers alone, through
// this Explorer's polite live region, and the toast's Undo becomes Cmd/Ctrl+Z, as in a desktop file manager. The
// undo is held for the last drop only, runs once, and is let go by a press outside the Explorer (the canvas behind the
// editors' panel), so the editor's own Cmd/Ctrl+Z is never taken from it.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { dialogOpen, isTypingTarget } from '../search/useSearchShortcut';

/** The Explorer's roots: the page's and the editors' panel's. */
export const EXPLORER_ROOTS = '[data-explorer], [data-explorer-panel]';

/** Says a drop's words to screen readers; `undo` (or null) is what Cmd/Ctrl+Z does next. */
export type SayDrop = (words: string, undo: (() => void) | null) => void;

const SayCtx = createContext<SayDrop | null>(null);

/** Whether a key event is Undo: Cmd or Ctrl with `Z`, and neither Shift (Redo) nor Alt. */
export function isUndoChord(e: KeyboardEvent): boolean {
  return (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z';
}

/** Whether a key or press is the Explorer's: on something inside one of its roots, or on nothing in particular
 *  (the page's body) while a root is on the page and none of its dialogs is open. A dialog's own controls sit outside
 *  the roots (it is portalled), so a chord pressed in one stays there. */
export function inExplorer(target: EventTarget | null, doc: Document = document): boolean {
  if (target instanceof Element && target !== doc.body && target !== doc.documentElement)
    return target.closest(EXPLORER_ROOTS) !== null;
  return doc.querySelector(EXPLORER_ROOTS) !== null && !dialogOpen(doc);
}

export function DropSaidProvider({ children }: { children: ReactNode }) {
  const [words, setWords] = useState('');
  const undo = useRef<(() => void) | null>(null);
  const say = useCallback<SayDrop>((next, then) => {
    undo.current = then;
    // The same words twice in a row are a change too, or the region would stay silent the second time.
    setWords((was) => (was === next ? `${next}\u00a0` : next));
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!undo.current || e.defaultPrevented || !isUndoChord(e)) return;
      if (isTypingTarget(e.target) || !inExplorer(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const run = undo.current;
      undo.current = null;
      run();
    };
    const onPress = (e: PointerEvent) => {
      if (undo.current && !inExplorer(e.target)) undo.current = null;
    };
    // On the way down, before an editor's own Undo can take the key.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPress, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPress, true);
    };
  }, []);
  return (
    <SayCtx.Provider value={say}>
      {children}
      {/* A polite live region, not a `status` role: the page's status messages (a dashboard's, a lens's) stay the
          only ones by that role. */}
      <p className="sr-only" aria-live="polite" data-drop-said="">
        {words}
      </p>
    </SayCtx.Provider>
  );
}

const SAY_NOTHING: SayDrop = () => {};

/** This Explorer's SayDrop (outside one, it says nothing). */
export function useSayDrop(): SayDrop {
  return useContext(SayCtx) ?? SAY_NOTHING;
}

/** The words a drop's move says, and its undo's. */
export const DROP_SAID = {
  moved: (name: string, place: string) => `Moved ${name} to ${place}.`,
  back: (name: string, place: string) => `Moved ${name} back to ${place}.`,
} as const;
