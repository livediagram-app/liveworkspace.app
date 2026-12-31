'use client';

// A popover hung from a button of the page toolbar (livedocuments/docs/specs/007-editor/article-pages.md "The page
// toolbar"; liveknowledge's formatting bar), one copy for both products. It opens under its button, or above it when
// only above has room, and scrolls past the room it has, so its last entry is always in reach: low on a screen, on a
// phone, behind a phone's keyboard. Holding a menu (a `role="menu"` of its own) it has a menu's keys (menus.md
// "Command menus"); it never takes the caret from the writing, so the keys are there when the toolbar was opened from
// the keyboard.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  focusablesOf,
  isTextEditFocused,
  MENU_SURFACE_ATTR,
  openedFromKeyboard,
  Portal,
  useClickOutside,
  useEscape,
  useMenu,
} from '@liveworkspace/ui';
import { placeAnchored, type AnchoredPlace } from '../../primitives/AnchoredPopover';

// The popover's border, which its content's height leaves out.
const BORDER = 2;

// What of the window shows: less a phone's on-screen keyboard, which covers the page without shrinking the window.
function shownViewport(): { width: number; height: number } {
  const vv = window.visualViewport;
  const height = vv ? Math.min(window.innerHeight, vv.offsetTop + vv.height) : window.innerHeight;
  return { width: window.innerWidth, height };
}

export function ToolbarPopover({
  anchor,
  onClose,
  onLeave,
  children,
  label,
  width,
  menu = false,
}: {
  // The toolbar button (its data-anchor) the popover hangs from.
  anchor: string;
  // Holding a menu (its own role="menu"): the popover is only its frame. Else a small dialog (the colours, the link
  // field).
  menu?: boolean;
  // Closed on Escape or an outside press: the host hands the caret back to the writing.
  onClose: () => void;
  // Closed by the focus going on somewhere else (Tab), which keeps it.
  onLeave: () => void;
  children: ReactNode;
  label: string;
  width?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<AnchoredPlace | null>(null);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const side = useRef<AnchoredPlace['side'] | undefined>(undefined);
  // Kept inside the screen, again whenever it changes size (the AI menu turning into its wider card).
  useLayoutEffect(() => {
    const place = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-page-toolbar] [data-anchor="${anchor}"]`,
      );
      const own = box.current;
      if (!el || !own) return;
      setTrigger(el);
      const next = placeAnchored(
        el.getBoundingClientRect(),
        { width: own.offsetWidth || (width ?? 200), height: own.scrollHeight + BORDER },
        shownViewport(),
        side.current,
      );
      side.current = next.side;
      setPos((was) =>
        was &&
        was.left === next.left &&
        was.top === next.top &&
        was.bottom === next.bottom &&
        was.maxHeight === next.maxHeight
          ? was
          : next,
      );
    };
    place();
    const own = box.current;
    const observer =
      own && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (own) observer?.observe(own);
    const vv = window.visualViewport;
    window.addEventListener('resize', place);
    vv?.addEventListener('resize', place);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', place);
      vv?.removeEventListener('resize', place);
    };
  }, [anchor, width]);
  // The menu inside takes the shared menu's keys and focus.
  const keys = useMenu({ onClose: onLeave, trigger, label });
  const { attach, surfaceProps } = keys;
  useLayoutEffect(() => {
    if (!menu) return;
    const el = box.current?.querySelector<HTMLElement>('[role="menu"]') ?? null;
    if (!el) return;
    for (const [name, value] of Object.entries(surfaceProps))
      if (name !== 'tabIndex' && typeof value === 'string') el.setAttribute(name, value);
    el.tabIndex = -1;
    attach(el);
    return () => attach(null);
    // oxlint-disable-next-line react/exhaustive-deps -- the menu's attributes are its id and its label, fixed while open
  }, [menu, attach]);
  // A dialog opened from the keyboard starts at its first control.
  useLayoutEffect(() => {
    if (menu || !box.current || !openedFromKeyboard() || isTextEditFocused()) return;
    focusablesOf(box.current)[0]?.focus({ preventScroll: true });
  }, [menu]);
  useClickOutside(box, () => onClose(), true, '[data-page-toolbar]');
  useEscape(() => onClose(), { capture: true, stopPropagation: true });
  return (
    <Portal>
      <div
        ref={box}
        role={menu ? 'presentation' : 'dialog'}
        aria-label={menu ? undefined : label}
        // A control menu to the canvas (menus.md): with the focus in it a key never turns the page, adds a shape or
        // deletes the selection behind it.
        {...(menu ? {} : { [MENU_SURFACE_ATTR]: 'control' })}
        data-article-keep-active=""
        onMouseDown={(e) => {
          // A press in the popover keeps the writing's caret (the link field excepted).
          if (!(e.target as HTMLElement).closest('input')) e.preventDefault();
        }}
        className={`fixed ${menu ? 'z-[var(--z-menu)]' : 'z-[var(--z-overlay)]'} animate-fade-in overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40`}
        style={{
          left: pos?.left ?? -9999,
          ...(pos?.side === 'above' ? { bottom: pos.bottom } : { top: pos?.top ?? -9999 }),
          maxHeight: pos?.maxHeight,
          width,
        }}
      >
        {children}
      </div>
    </Portal>
  );
}
