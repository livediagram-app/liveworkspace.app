'use client';

import { useEffect, useRef, useLayoutEffect } from 'react';

const MODAL = '[aria-modal="true"]';

/** On a dialog a menu draws itself (React keeps it inside the menu, so closing the menu would take it away): it stands
 *  over the menu instead. */
export const FROM_MENU_ATTR = 'data-from-menu';

/**
 * Closes an open menu as a dialog opens. Menus stand over dialogs (`--z-menu` in the shared stacking ladder,
 * docs/specs/016-notifications/toasts.md "Stacking order" in the liveworkspace folder), so one left open, by a search
 * chord or another shortcut, would cover the dialog. A dialog takes the focus as it opens, which is what says so; one
 * already there when the menu opened is the one the menu is in, and stays.
 */
export function useCloseForDialog(element: HTMLElement | null, onClose: () => void): void {
  const latest = useRef(onClose);
  useLayoutEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!element) return;
    const doc = element.ownerDocument;
    const before = new Set(doc.querySelectorAll(MODAL));
    const onFocusIn = (e: FocusEvent) => {
      // A menu that gave its place to a dialog of its own (a tab menu's folder dialog) is off the page already.
      if (!element.isConnected) return;
      const dialog = e.target instanceof Element ? e.target.closest(MODAL) : null;
      if (!dialog || before.has(dialog) || element.contains(dialog)) return;
      if (dialog.hasAttribute(FROM_MENU_ATTR)) return;
      latest.current();
    };
    doc.addEventListener('focusin', onFocusIn);
    return () => doc.removeEventListener('focusin', onFocusIn);
  }, [element]);
}
