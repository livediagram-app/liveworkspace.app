'use client';

// liveplanner's PortalMenu and its rows (components/primitives/PortalMenu.tsx): a floating command menu in a
// portal, anchored below its trigger and kept on screen, closed by a press outside or Escape, its items reached
// with the arrow keys. A header names what it is for, one full-width row per verb, groups apart.

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  MenuLandmark,
  Portal,
  SHEET_EXIT_MAX_MS,
  SheetHandle,
  safeInset,
  sheetExitTransition,
  useCloseForDialog,
  useSheetDrag,
} from '@liveworkspace/ui';
import { useIsPhone } from '../explorer/useViewMode';
import { useLatest } from './useLatest';

const ITEM = '[role="menuitem"]:not([aria-disabled="true"])';
const SCRIM = '[data-menu-scrim]';

// The menu's surface: a plain one (224 px, or 320 `wide`), or a New menu's (`create`, one-explorer.md "The New menu's
// rows"): 280 px of full-width rows on a white card, or, on a phone, a bottom sheet over a dimmed page, dragged by the
// shared handle and by its rows (useSheetDrag): the handle and the heading stay put and the rows scroll under them, and
// the strip under its foot (`after:`) fills the gap as it gives to a drag up. All on the menus' rung, over the toasts
// (Work Tracker 2088).
const PLAIN_MENU =
  'fixed z-(--z-menu) flex animate-fade-in flex-col rounded-md border border-slate-200 bg-white/90 py-1 text-sm shadow-lg outline-none backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-slate-950/40';
const CREATE_MENU =
  'fixed z-(--z-menu) flex w-70 animate-fade-in flex-col rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-[0_12px_32px_rgb(15_23_42/0.14)] outline-none dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_12px_32px_rgb(2_6_23/0.5)]';
const CREATE_SHEET =
  'fixed inset-x-0 bottom-0 z-(--z-menu) flex max-h-[85dvh] flex-col rounded-t-[18px] border-t border-slate-200 bg-white text-sm shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] outline-none animate-sheet-up motion-reduce:animate-fade-in after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-inherit dark:border-slate-800 dark:bg-slate-900';
const SHEET_ROWS = 'min-h-0 touch-pan-y overflow-y-auto overscroll-contain px-3';
const MARGIN = 8;

type MenuPlace = { left: number; top: number; maxHeight?: number };

type Box = { width: number; height: number };

// Below the trigger, right edges aligned, kept inside the window's margin. With no room below it opens upward; with
// room on neither side it slides up over its trigger until its last row is on screen (a long menu from a card
// halfway down a short window), and one taller than the window keeps to it and scrolls. Never off the page, where a
// verb could not be reached (liveworkspace/docs/specs/004-index/one-explorer.md).
export function placeMenu(
  a: Pick<DOMRect, 'top' | 'bottom' | 'right'>,
  menu: Box,
  view: Box,
): MenuPlace {
  const width = menu.width || 224;
  const left = Math.max(MARGIN, Math.min(a.right - width, view.width - width - MARGIN));
  const room = view.height - 2 * MARGIN;
  if (menu.height > room) return { left, top: MARGIN, maxHeight: room };
  const below = a.bottom + 4;
  if (below + menu.height <= view.height - MARGIN) return { left, top: below };
  const above = a.top - menu.height - 4;
  if (above >= MARGIN) return { left, top: above };
  return { left, top: view.height - MARGIN - menu.height };
}

export function PortalMenu({
  anchor,
  onClose,
  label,
  wide = false,
  create = false,
  children,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  // The menu's name when no MenuHeader names it.
  label?: string;
  // A plain menu 320 px wide, for rows with a line under their label (Inbox's Share at).
  wide?: boolean;
  /** A New menu's surface: 280 px wide, and a bottom sheet on a phone, its name the sheet's heading. */
  create?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const attach = useCallback((el: HTMLDivElement | null) => {
    ref.current = el;
    setSurface(el);
  }, []);
  useCloseForDialog(surface, onClose);
  const [at, setAt] = useState<MenuPlace | null>(null);
  const close = useLatest(onClose);
  const phone = useIsPhone();
  const sheet = create && phone;
  const [rows, setRows] = useState<HTMLElement | null>(null);
  // Dragged shut, it closes as Escape does: the trigger has focus again.
  const drag = useSheetDrag(
    () => {
      close.current();
      anchor?.focus({ preventScroll: true });
    },
    true,
    undefined,
    false,
    rows,
  );

  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const menu = ref.current;
    setAt(
      placeMenu(
        anchor.getBoundingClientRect(),
        { width: menu.offsetWidth, height: menu.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [anchor, sheet]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (ref.current?.contains(target) || anchor?.contains(target)) return;
      // A sheet's dimmed page closes it on its own click, so the tap that closes it never lands on what lies under.
      if ((target as Element).closest?.(SCRIM)) return;
      close.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close.current();
      anchor?.focus();
    };
    // A sheet keeps to the window's foot at any size; an anchored menu would be left where its trigger was.
    const onResize = () => {
      if (!sheet) close.current();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
    };
  }, [anchor, close, sheet]);

  // The first item takes focus, so the arrow keys work from the start. Closing with focus still in the menu, or lost
  // with it (an item chosen), hands it back to the trigger, as a menu button does: a dialog the item opens then
  // returns focus there as it closes, rather than to the page, outside everything.
  const latestAnchor = useLatest(anchor);
  useEffect(() => {
    const menu = ref.current;
    menu?.querySelector<HTMLElement>(ITEM)?.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      const lost = now === null || now === document.body || !!menu?.contains(now);
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- the anchor as the menu closes, not as it opened: a latest-value ref
      const trigger = latestAnchor.current;
      if (lost && trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [latestAnchor, sheet]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const items = [...(ref.current?.querySelectorAll<HTMLElement>(ITEM) ?? [])];
      if (items.length === 0) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
      if (e.key in step) {
        e.preventDefault();
        items[(i + step[e.key]! + items.length) % items.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (e.key === 'Tab') {
        close.current();
      }
    },
    [close],
  );

  return (
    <Portal>
      {sheet ? (
        <div
          aria-hidden
          data-menu-scrim=""
          onClick={() => {
            // Sliding out already: the page stays covered until it is gone, so no tap lands on what lies under.
            if (!drag.exiting) close.current();
          }}
          style={
            drag.exiting
              ? { opacity: 0, transition: sheetExitTransition('opacity', SHEET_EXIT_MAX_MS) }
              : undefined
          }
          className="fixed inset-0 z-(--z-menu) animate-fade-in touch-none bg-slate-950/35 dark:bg-slate-950/60"
        />
      ) : null}
      {/* Portalled to the body, so a landmark of its own (MenuLandmark), named as the menu is. */}
      <MenuLandmark name={label} trigger={anchor}>
        {sheet ? (
          // The dimmed page and the handle are hidden from a screen reader, so this is its way out, one step before
          // the rows. Beside the menu, not in it: the arrow keys keep to the rows.
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              close.current();
              anchor?.focus({ preventScroll: true });
            }}
            className="sr-only fixed! bottom-0 left-0"
          >
            Close
          </button>
        ) : null}
        <div
          // A phone turned wide draws the menu afresh: nothing a drag wrote on the sheet stays on it.
          key={sheet ? 'sheet' : 'menu'}
          ref={attach}
          role="menu"
          // A host's popover counts its portalled menus as inside (liveplanner's MovablePanel): without the mark, the
          // tap on an item closes the popover, and the menu with it, before the item runs.
          data-menu-surface=""
          aria-label={label}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          // Choosing an item hands focus to the trigger first, before the item runs: a dialog it opens then remembers
          // the trigger (not the item, which is about to go) as where to return focus, even when a field in the
          // dialog takes focus as it opens.
          onClickCapture={(e) => {
            const item = (e.target as Element).closest?.(ITEM);
            if (item && ref.current?.contains(item)) anchor?.focus({ preventScroll: true });
          }}
          data-menu-sheet={sheet ? '' : undefined}
          className={
            sheet ? CREATE_SHEET : create ? CREATE_MENU : `${PLAIN_MENU} ${wide ? 'w-80' : 'w-56'}`
          }
          style={
            sheet
              ? drag.style
              : at
                ? at.maxHeight === undefined
                  ? { left: at.left, top: at.top }
                  : { left: at.left, top: at.top, maxHeight: at.maxHeight, overflowY: 'auto' }
                : { left: -9999, top: -9999 }
          }
        >
          {sheet ? (
            <>
              <SheetHandle handleProps={drag.handleProps} />
              <div
                aria-hidden
                {...drag.handleProps}
                className="shrink-0 touch-none px-5.5 pb-1.5 text-[15px] select-none font-semibold text-slate-900 dark:text-slate-50"
              >
                {label}
              </div>
              <div
                ref={setRows}
                role="none"
                data-menu-sheet-rows=""
                className={SHEET_ROWS}
                style={{ paddingBottom: `calc(1.25rem + ${safeInset('bottom')})` }}
              >
                {children}
              </div>
            </>
          ) : (
            children
          )}
        </div>
      </MenuLandmark>
    </Portal>
  );
}

// One verb: icon, then its label, sentence case at reading size (the "plain" rows of liveplanner's menus).
export function MenuActionRow({
  label,
  icon,
  onClick,
  disabled = false,
}: {
  label: string;
  icon: ReactNode;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      onClick={disabled ? undefined : onClick}
      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] outline-none transition ${
        disabled
          ? 'cursor-not-allowed text-slate-500 dark:text-slate-600'
          : 'cursor-pointer text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800'
      }`}
    >
      <span className="flex w-5 shrink-0 items-center justify-center text-slate-400 [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </span>
      {label}
    </button>
  );
}

// A quiet first row naming what the menu is for: the item's name and its badge.
export function MenuHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  const id = useId();
  return (
    <div
      aria-hidden
      className="mb-1 flex items-center gap-2 border-b border-slate-100 px-3 pb-2 pt-1.5 dark:border-slate-800"
    >
      <span
        id={id}
        className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200"
      >
        {title}
      </span>
      {aside ? <span className="shrink-0">{aside}</span> : null}
    </div>
  );
}

export function MenuGroupSeparator() {
  return (
    <div className="my-1.5 px-2" role="separator">
      <div className="h-px bg-slate-200/90 dark:bg-slate-700/80" />
    </div>
  );
}
