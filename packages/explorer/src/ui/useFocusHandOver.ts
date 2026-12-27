'use client';

// Where keyboard focus goes when the control that was pressed is replaced in place (one-explorer.md "Focus when a
// row leaves"): "+4 more" by the rows it unfolds, Cancel Request by its question, Try Again by what it read. The
// pressed control unmounts with focus on it, which left focus on the page's body. The press arms it, so a change that
// came by itself (a refresh) never takes focus, and nothing is taken from wherever focus has gone since.

import { useCallback, useLayoutEffect, useRef } from 'react';
import { FOCUSABLE, focusLost } from './useFocusAfterRemoval';
import { useLatest } from './useLatest';

/** The first control inside `box` that takes focus. */
export const firstControl = (box: Element | null | undefined): HTMLElement | null =>
  box?.querySelector<HTMLElement>(FOCUSABLE) ?? null;

/** Answers the function a press calls: the next time `shown` changes with focus lost, `to` names where it goes (null:
 *  nothing yet, so the change after is asked again). */
export function useFocusHandOver(shown: unknown, to: () => HTMLElement | null): () => void {
  const armed = useRef(false);
  const was = useRef(shown);
  const target = useLatest(to);
  useLayoutEffect(() => {
    if (Object.is(was.current, shown)) return;
    was.current = shown;
    if (!armed.current) return;
    if (!focusLost()) {
      armed.current = false;
      return;
    }
    const el = target.current();
    if (!el) return;
    armed.current = false;
    el.focus();
  }, [shown, target]);
  return useCallback(() => {
    armed.current = true;
  }, []);
}
