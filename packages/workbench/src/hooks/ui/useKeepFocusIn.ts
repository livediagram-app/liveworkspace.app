'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Keeps keyboard focus in an open popover when the control that had it goes (a pressed Resolve that becomes Reopen, a
// deleted comment's own button): the browser hands focus to the page, where the next Backspace reaches the element
// behind. `version` changes with what the popover draws; `ref` is the popover, which takes focus itself (`tabIndex={-1}`).
export function useKeepFocusIn(ref: RefObject<HTMLElement | null>, version: string): void {
  const within = useRef(false);
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      within.current = e.target instanceof Node && !!ref.current?.contains(e.target);
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [ref]);
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (within.current && (!at || at === document.body))
      ref.current?.focus({ preventScroll: true });
  }, [ref, version]);
}
