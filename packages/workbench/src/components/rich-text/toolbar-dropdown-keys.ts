import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { isComposingKey, openedFromKeyboard } from '@liveworkspace/ui';
import { flyoutKeyTarget } from '../palette/category-flyout-keys';

// The keyboard of the dropdowns in every editor's rich-text toolbar (each product's
// docs/specs/004-interface-design/menus.md "Not menus"). Opened from the keyboard, focus goes to the current choice
// and the arrows, Home and End walk the choices; opened by a pointer it stays in the text being edited, whose caret and
// selection the open menu never touches. Escape closes the menu alone, before the text (which would save the label and
// leave) or the canvas hears it.

const KEYS = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

// Left and Right have nowhere to go in a list.
const STEP: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: 0, ArrowRight: 0 };

const move = (el: HTMLElement | null | undefined) => {
  el?.focus({ preventScroll: true });
  el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
};

export function useToolbarDropdownKeys({
  open,
  setOpen,
  placed = true,
  rootRef,
  menuRef,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  // False while a portalled menu is measured: it is hidden then, and a hidden control takes no focus.
  placed?: boolean;
  // Holds the trigger, its first button.
  rootRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLElement | null>;
}): {
  // On the trigger. `pressed` runs with the click, before it toggles the menu.
  trigger: {
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
    pressed: (e: MouseEvent<HTMLElement>) => void;
  };
  // On the menu. `picked` runs as a click in it closes it.
  menu: { onKeyDown: (e: KeyboardEvent) => void; picked: () => void };
} {
  const enter = useRef(false);
  const triggerButton = () => rootRef.current?.querySelector('button') ?? null;
  const choices = () => [
    ...(menuRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? []),
  ];
  const isList = () => menuRef.current?.getAttribute('role') === 'listbox';
  const focusCurrent = () => {
    const all = choices();
    move(all.find((el) => el.matches('[aria-selected="true"],[aria-pressed="true"]')) ?? all[0]);
  };
  const leave = () => triggerButton()?.focus({ preventScroll: true });

  useEffect(() => {
    if (!open || !placed || !enter.current) return;
    enter.current = false;
    focusCurrent();
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || isComposingKey(e)) return;
      e.preventDefault();
      e.stopPropagation();
      if (menuRef.current?.contains(document.activeElement))
        rootRef.current?.querySelector('button')?.focus({ preventScroll: true });
      setOpen(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, setOpen, menuRef, rootRef]);

  return {
    trigger: {
      onKeyDown: (e) => {
        if (e.key === 'Tab') {
          if (open) setOpen(false);
          return;
        }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        e.stopPropagation();
        if (open) return focusCurrent();
        enter.current = true;
        // The click the pointer makes: the host places the menu as it opens.
        e.currentTarget.click();
      },
      pressed: (e) => {
        // Enter or Space on the focused trigger (a click with no pointer behind it).
        enter.current =
          !open &&
          (enter.current ||
            (e.detail === 0 && openedFromKeyboard() && document.activeElement === e.currentTarget));
      },
    },
    menu: {
      onKeyDown: (e) => {
        if (e.key === 'Tab') {
          // On to the control after (before) the trigger.
          leave();
          setOpen(false);
          return;
        }
        if (!KEYS.includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const all = choices();
        const at = all.indexOf(document.activeElement as HTMLElement);
        const step = STEP[e.key];
        // A list goes row by row; the alignment grid by where its cells are.
        const to =
          isList() && step !== undefined
            ? Math.min(all.length - 1, Math.max(0, at + step))
            : flyoutKeyTarget(
                e.key,
                at,
                all.map((el) => {
                  const r = el.getBoundingClientRect();
                  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                }),
              );
        if (to !== null) move(all[to]);
      },
      // Picked with a key, focus goes back to the trigger; a command on the text then takes it to the text, with its
      // selection.
      picked: () => {
        if (menuRef.current?.contains(document.activeElement)) leave();
        setOpen(false);
      },
    },
  };
}
