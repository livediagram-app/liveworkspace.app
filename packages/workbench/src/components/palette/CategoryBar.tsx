'use client';

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { workbench } from '../../bindings';
import { STRIP_RAIL_SCROLL } from '../chrome/toolbar-surface';
import { useStripPopover } from './ToolbarStripPopover';
import { CategoryBarMore, type MoreTool } from './CategoryBarMore';

// The category bar (each editor's docs/specs/007-editor/toolbar-layout.md "The category bar"), every editor's one copy
// of its state and its buttons: the strip shows the mode's categories rather than one category's tiles, each a button
// with its glyph and name. With a mouse, resting on one opens its flyout centred under it, pointing at another moves
// the flyout there, and leaving both the bar and the flyout closes it. A tap or a click opens it too. The arrow keys
// walk the bar, and Down or Enter opens a category with its first tile focused. The flyout itself is each editor's
// own (its CategoryBarFlyout), as its tiles are.

// The bar's buttons, its flyout and the flyout's side panel: a press on any never counts as outside the flyout.
const BAR_SELECTOR =
  '[data-category-flyout], [data-category-flyout-side], [data-category-bar-button]';

// More's place among the bar's buttons (CategoryBarMore): a folded category's flyout hangs from it.
const MORE_KEY = '__more';

// Hover intent, at design time (docs/specs/004-interface-design/motion.md has no token for a wait): a pointer resting
// this long on a closed bar opens the category, so sweeping across the bar to the canvas opens nothing; and the
// flyout waits this long after the pointer leaves before closing, so a diagonal path from a button into the flyout,
// across the gap or a corner of the canvas, keeps it open.
export const HOVER_OPEN_MS = 120;
export const HOVER_CLOSE_MS = 300;

/** A category as the bar draws it: its button's glyph and name, and its band (a divider between bands). */
export type BarCategoryBase = {
  id: string;
  label: string;
  icon: ReactNode;
  group?: number | undefined;
  // Its accessible name where the button shows a short one (livesites's "Quotes" is Testimonials); absent, `label`.
  ariaLabel?: string | undefined;
  // More's group this category heads, and a count on its row there (CategoryBarMore).
  section?: string | undefined;
  count?: number | undefined;
};

// The flyout's design width: five picture tiles, two cards with their blurbs, or one column of cards for a short
// list (Media's two), so a small category is a small flyout; a catalogue browses as two panes, its groups down the
// side.
const GRID_PX = 416;
const CARDS_PX = 576;
const CARD_COLUMN_PX = 304;
const RAIL_PX = 600;
const PREVIEWS_PX = 720;
const WIDTH_CLASS: Readonly<Record<number, string>> = {
  [RAIL_PX]: 'w-[37.5rem]',
  [PREVIEWS_PX]: 'w-[45rem]',
  [GRID_PX]: 'w-[26rem]',
  [CARDS_PX]: 'w-[36rem]',
  [CARD_COLUMN_PX]: 'w-[19rem]',
};

/** A gallery's flyout width (the Shapes category, docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work
 *  Tracker 1956): the Icons gallery's two panes, its sides down the rail and five picture tiles across beside it. */
export const GALLERY_FLYOUT_PX = RAIL_PX;

/** A gallery of previews' flyout width (livediagram's Diagrams, Work Tracker 1922): the two panes, wider than a
 *  catalogue's so its cards' pictures are big enough to read their labels. */
export const PREVIEW_GALLERY_FLYOUT_PX = PREVIEWS_PX;

/** The bar's Shapes category as its gallery (`content`, ShapesCategoryTab) rather than its tiles, at the gallery's
 *  width. Its tiles stay the category's everywhere else (the strip, Search). */
export function asShapesGallery<
  C extends { id: string; tiles: unknown; width?: number | undefined },
>(category: C): C {
  return category.id === 'shapes'
    ? { ...category, tiles: null, width: GALLERY_FLYOUT_PX }
    : category;
}

/** The bar's Diagrams category (Concepts outside livediagram's Diagram mode, id `concepts`) as its gallery of previews
 *  (`content`, DiagramsGalleryTab, Work Trackers 1922 and 1955) rather than its tiles: a catalogue, its groups down
 *  the rail, at the preview gallery's width so its pictures read. Its tiles stay the category's everywhere else
 *  (Search, the Palette panel's layouts). */
export function asDiagramsGallery<
  C extends { id: string; tiles: unknown; width?: number | undefined },
>(category: C): C {
  return category.id === 'concepts'
    ? { ...category, tiles: null, width: PREVIEW_GALLERY_FLYOUT_PX }
    : category;
}

/** A flyout's design width in px: a catalogue's (no tiles) two panes, a grid of picture tiles, or its cards in one
 *  column or two. The editor knows which categories lay out as cards and how many columns their count takes. */
export function flyoutWidthPx(
  tileCount: number | null,
  cards: boolean,
  cardColumns: (count: number) => number,
): number {
  if (tileCount === null) return RAIL_PX;
  if (!cards) return GRID_PX;
  return cardColumns(tileCount) === 1 ? CARD_COLUMN_PX : CARDS_PX;
}

/** The flyout's width class for a design width, the grid's for one without its own. */
export const flyoutWidthClass = (px: number): string => WIDTH_CLASS[px] ?? 'w-[26rem]';

/** The bar's state: which category's flyout is open, and the popover it hangs in. */
export function useCategoryBar<C extends { id: string }>(
  rootRef: RefObject<HTMLElement | null>,
  {
    onOpen,
    widthOf,
  }: {
    // Closes the strip's other popovers (Search, the Library, the selection mode): a category opening, or a bar
    // button taking the focus, leaves one popover open, as moving between categories swaps one flyout for the next
    // (docs/specs/007-editor/toolbar-layout.md "One popover at a time").
    onOpen?: (() => void) | undefined;
    // A category's flyout width in px (flyoutWidthPx, or the editor's own for a flyout that lays out its own body).
    widthOf: (category: C) => number;
  },
) {
  const popover = useStripPopover(rootRef, BAR_SELECTOR);
  const [openId, setOpenId] = useState<string | null>(null);
  // Opened from the keyboard, so the flyout focuses its first tile.
  const [viaKeyboard, setViaKeyboard] = useState(false);
  const buttons = useRef(new Map<string, HTMLElement>());
  const isOpen = (id: string) => popover.open && openId === id;
  const open = (category: C, keyboard: boolean) => {
    // A category folded behind More (useBarFold) opens under More.
    const button = buttons.current.get(category.id) ?? buttons.current.get(MORE_KEY);
    if (!button) return;
    onOpen?.();
    if (!isOpen(category.id)) workbench.track('UI', 'Changed', 'ToolbarCategory');
    setOpenId(category.id);
    setViaKeyboard(keyboard);
    popover.openFrom(button, 'centre', widthOf(category));
  };
  // Opened by a press (a click, a tap, the keyboard) rather than a rest of the pointer: a deliberate open, so moving
  // the pointer away doesn't close it; an outside press, Escape or using a tile does. Pointing at another category
  // still moves it there, pinned as it was.
  const pinned = useRef(false);
  // Hover intent's pending open or close, one at a time.
  const timer = useRef<number | null>(null);
  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clearTimer, []);
  // A tile dragged out of the flyout: it stays open until the drop, since closing it would unmount the tile mid-drag,
  // but it turns see-through and lets presses pass (`dragActive`), so a drop on the canvas it covers lands there.
  const dragging = useRef(false);
  const [dragActive, setDragActive] = useState(false);
  // A tile carried by the pointer rather than dragged by the browser (a piece that turns, lib/palette-carry.ts) still
  // bubbles the dragstart it cancels up to the flyout, but no dragend ever follows it: the carry ends on the release
  // instead. So the release ends the drag too, or the flyout stayed faded over the canvas after the piece landed. A
  // browser drag cancels the press's pointer as it starts (pointercancel), so its release is never heard here.
  const stopReleaseWatch = useRef<(() => void) | null>(null);
  useEffect(() => () => stopReleaseWatch.current?.(), []);
  const close = (refocus: boolean) => {
    clearTimer();
    popover.setOpen(false);
    if (refocus && openId) (buttons.current.get(openId) ?? buttons.current.get(MORE_KEY))?.focus();
  };
  return {
    popover,
    openId: popover.open ? openId : null,
    viaKeyboard,
    buttons,
    isOpen,
    open: (category: C, keyboard: boolean) => {
      clearTimer();
      pinned.current = true;
      open(category, keyboard);
    },
    close,
    /** A bar button took the focus: the strip's other popovers close, as when a category opens. */
    focused: () => onOpen?.(),
    /** The mouse came onto a bar button: open its category after a beat, or at once while another is open. */
    hoverButton: (category: C) => {
      clearTimer();
      if (isOpen(category.id)) return;
      if (popover.open) open(category, false);
      else
        timer.current = window.setTimeout(() => {
          pinned.current = false;
          open(category, false);
        }, HOVER_OPEN_MS);
    },
    /** The mouse came onto the flyout: it stays. */
    hoverFlyout: clearTimer,
    /** The mouse left a button or the flyout: close after a grace, unless it was opened by a press, a tile is being
     *  dragged out, or a search has been typed into (the pointer drifting off would throw the query away). */
    leave: () => {
      clearTimer();
      if (pinned.current) return;
      timer.current = window.setTimeout(() => {
        timer.current = null;
        if (dragging.current || typedSearch()) return;
        popover.setOpen(false);
      }, HOVER_CLOSE_MS);
    },
    dragActive: popover.open && dragActive,
    dragStarted: () => {
      clearTimer();
      dragging.current = true;
      setDragActive(true);
      stopReleaseWatch.current?.();
      // Only ever heard mid-drag: every end of a drag (this release, a dragend, the next dragstart) takes the watch off.
      const released = () => {
        stopReleaseWatch.current?.();
        dragging.current = false;
        setDragActive(false);
        close(false);
      };
      window.addEventListener('pointerup', released, true);
      window.addEventListener('pointercancel', stop, true);
      function stop() {
        window.removeEventListener('pointerup', released, true);
        window.removeEventListener('pointercancel', stop, true);
        stopReleaseWatch.current = null;
      }
      stopReleaseWatch.current = stop;
    },
    dragEnded: () => {
      stopReleaseWatch.current?.();
      dragging.current = false;
      setDragActive(false);
      close(false);
    },
  };
}

// The flyout's search field (Icons, Technology, Stickers) holds a query the person typed.
function typedSearch(): boolean {
  const field = document.activeElement;
  return (
    field instanceof HTMLInputElement &&
    !!field.closest('[data-category-flyout], [data-category-flyout-side]') &&
    field.value.trim() !== ''
  );
}

export type CategoryBarState<C extends { id: string }> = ReturnType<typeof useCategoryBar<C>>;

/** The bar's buttons, a divider between the bands (Popular, then Common, Structure, Decorate). */
export function CategoryBarButtons<C extends BarCategoryBase>({
  bar,
  categories,
  labels,
  divider,
  shown = null,
  scrollable = false,
  leading = null,
  trailing = null,
  ariaLabel = 'Palette categories',
  tourAnchors = true,
  moreLabel = false,
  moreTools = [],
}: {
  bar: CategoryBarState<C>;
  categories: readonly C[];
  // Names beside the glyphs; off where the window is too narrow for them (and on a phone).
  labels: boolean;
  // The strip's divider, drawn between two bands.
  divider: ReactNode;
  // How many categories show, the rest behind More (useBarFold); null shows them all.
  shown?: number | null;
  // A phone's strip: the bar is the part that gives way and swipes sideways, as the tile rail does, so the
  // selection mode and Search beside it stay in reach (docs/specs/007-editor/toolbar-layout.md "On a phone").
  scrollable?: boolean;
  // Before the first category, in the same row: livediagram's Quick Pick, which leads the bar and, on a phone, swipes
  // with it.
  leading?: ReactNode;
  // After the last category, in the same row (a phone's strip puts the Library here, so it swipes with the bar).
  trailing?: ReactNode;
  // The toolbar's name: two bars on one strip (livehuddle's avatar palette's look and actions) each name their own.
  ariaLabel?: string;
  // Tour anchors on the buttons: the first category as `palette-category`, the rest as `bar-<id>`.
  tourAnchors?: boolean;
  // More named ("More") beside its glyph, for a bar that names its categories and folds anyway.
  moreLabel?: boolean;
  // Quick tools folded off the strip (useBarFolds' `quick`), first in More's list.
  moreTools?: readonly MoreTool[];
}) {
  // What pressed a bar button last (mouse, touch, pen), read by its click: the click alone doesn't say.
  const pressedBy = useRef<string | null>(null);
  const visible = shown === null ? categories : categories.slice(0, shown);
  const folded = shown === null ? [] : categories.slice(shown);
  const lone = folded.length === 1 && moreTools.length === 0;
  const drawn = lone ? [...visible, folded[0]!] : visible;
  // The arrow keys walk the shown categories, then More.
  const more = lone || folded.length + moreTools.length > 0;
  const stops = more ? visible.length + 1 : visible.length;
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) {
      e.preventDefault();
      const at = (i + step + stops) % stops;
      const next = drawn[at];
      bar.buttons.current.get(next?.id ?? MORE_KEY)?.focus();
      // A flyout already open follows the focus, as a menu bar's does (More opens its list on Down instead).
      if (bar.openId && next) bar.open(next, true);
      return;
    }
    if (e.key === 'ArrowDown' && drawn[i]) {
      e.preventDefault();
      bar.open(drawn[i], true);
    }
  };
  return (
    <div
      role="toolbar"
      aria-label={ariaLabel}
      {...(scrollable ? { 'data-strip-rail': '' } : {})}
      className={`flex items-center ${scrollable ? STRIP_RAIL_SCROLL : ''}`}
    >
      {leading}
      {drawn.map((c, i) => {
        const open = bar.isOpen(c.id);
        // More holding one category alone is no menu: that category's own button stands in its place (Thomas,
        // 2026-12-29: "I see more when I have only 1 more option in it, silly?"), marked as More so the bar's
        // measure and a folded category's flyout still find it there.
        const asMore = lone && i === visible.length;
        const bandChange = i > 0 && !asMore && drawn[i - 1]!.group !== c.group;
        // No hover card: resting on a button opens its flyout, which names it.
        return (
          <Fragment key={c.id}>
            {bandChange ? divider : null}
            <button
              ref={(el) => {
                for (const key of asMore ? [c.id, MORE_KEY] : [c.id]) {
                  if (el) bar.buttons.current.set(key, el);
                  else bar.buttons.current.delete(key);
                }
              }}
              type="button"
              data-category-bar-button=""
              {...(asMore ? { 'data-category-bar-more': '' } : {})}
              {...(tourAnchors
                ? { 'data-tour-id': i === 0 ? 'palette-category' : `bar-${c.id}` }
                : {})}
              aria-label={c.ariaLabel ?? c.label}
              aria-haspopup="dialog"
              aria-expanded={open}
              onPointerDown={(e) => {
                pressedBy.current = e.pointerType;
              }}
              onClick={(e) => {
                // A keyboard press (Enter, Space) reports no pointer position.
                const keyboard = e.detail === 0;
                // A tap (touch, pen) or a keyboard press on the open category toggles it shut. A mouse click on it
                // keeps it open, now pinned: the hover opened it and the click was on its way there.
                const toggles =
                  keyboard || pressedBy.current === 'touch' || pressedBy.current === 'pen';
                pressedBy.current = null;
                if (open && toggles) bar.close(false);
                else bar.open(c, keyboard);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') bar.hoverButton(c);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') bar.leave();
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
              onFocus={bar.focused}
              className={`relative flex h-9 shrink-0 touch-target-y items-center gap-1.5 rounded-lg transition ${
                labels ? 'pl-2 pr-2.5' : 'w-9 justify-center phone:w-11'
              } ${
                open
                  ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <span
                aria-hidden
                className="flex h-[18px] w-[18px] items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full"
              >
                {c.icon}
              </span>
              {labels ? (
                <span className="text-[13px] font-medium leading-none">{c.label}</span>
              ) : null}
              {/* The open category's marker, under its button. */}
              <span
                aria-hidden
                className={`absolute inset-x-2.5 -bottom-0.5 h-0.5 rounded-full bg-brand-500 transition-opacity duration-micro ${open ? 'opacity-100' : 'opacity-0'}`}
              />
            </button>
          </Fragment>
        );
      })}
      {more && !lone ? (
        <CategoryBarMore
          folded={folded}
          tools={moreTools}
          labelled={moreLabel}
          active={folded.some((c) => bar.isOpen(c.id))}
          register={(el) => {
            if (el) bar.buttons.current.set(MORE_KEY, el);
            else bar.buttons.current.delete(MORE_KEY);
          }}
          onOpenMenu={() => bar.close(false)}
          onChoose={(id, keyboard) => {
            for (const c of folded) if (c.id === id) bar.open(c, keyboard);
          }}
          onKeyDown={(e) => onKeyDown(e, visible.length)}
        />
      ) : null}
      {trailing}
    </div>
  );
}
