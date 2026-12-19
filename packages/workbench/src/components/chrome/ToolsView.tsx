'use client';

// A tool opened inside the footer's Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opening a tool
// inside Tools"; blueprint FM6): Tools' illustrated band heads it, naming the tool, its title mark a back button to the
// list (as Tab Style's header is, Work Tracker 1476), then the tool. The band's corner close is the popover's only
// close. A tool drawn by a dialog renders into the slot here (dialog-slot.ts, @liveworkspace/ui); until it arrives
// (its code loading) skeleton rows hold its place. Focus moves in as it opens: to the band's back button, unless the
// tool has already taken it (a confirm's button).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { toolsHeroArt } from '@liveworkspace/ui/dialog-hero-art/tools';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';

export const TOOLS_TITLE = 'Tools';
export const TOOLS_LINE = 'Powerful tools to customise your experience.';
/** The band's back button's name and tooltip: where it goes. */
export const TOOLS_BACK_LABEL = `Back to ${TOOLS_TITLE}`;

/** Tools' band over every view (FM6): "Tools" and its line on the list; on a tool, the tool's name and its row's line,
 *  the title mark's place holding the back button. The art stays Tools' pegboard, as Tab Style keeps its own. */
export function ToolsHeader({
  titleId,
  tool,
  onBack,
  sheet,
  backLabel = TOOLS_BACK_LABEL,
}: {
  titleId: string;
  /** The open tool, or null on the list. */
  tool: { label: string; description: string } | null;
  onBack: () => void;
  sheet: boolean;
  /** The back button's name while the tool shows a level of its own ("Back to Meetings"); Tools' otherwise. */
  backLabel?: string;
}) {
  return (
    <HeroDialogHeader
      art={toolsHeroArt}
      titleId={titleId}
      title={tool ? tool.label : TOOLS_TITLE}
      subtitle={tool ? tool.description : TOOLS_LINE}
      {...(tool ? { onBack, backLabel } : {})}
      // The title and its line run to the Help and close pill (88px, 16px in on a phone, 24px from `sm`), not short of
      // the art too (Thomas, 2026-12-18: they wrapped early; the art sits low in the band's corner under the text).
      className="pr-[6.75rem] sm:pr-[7.25rem]"
      // A phone's drawer: the band runs up under its grab handle.
      underHandle={sheet}
    />
  );
}

// The 100 px band over a view, and the height box's 4 px pad under it.
const BAND_AND_PAD = '104px';
// The height box's pad under a view.
const PAD_PX = 4;

/** The room a view has in a phone's drawer, from its top to the drawer's foot at its tallest (its max-height, or the
 *  height it is dragged to), less the drawer's bottom inset (the safe area) and border and the height box's pad. Null
 *  outside a drawer, or before it lays out. The list's height, measured with the drawer's grab handle above it, could
 *  be taller than this, pushing a tool's pinned footer under the screen's edge (Work Tracker 1931 browser check). */
export function drawerRoomPx(view: HTMLElement): number | null {
  const drawer = view.closest<HTMLElement>('[data-phone-drawer]');
  if (!drawer) return null;
  const cs = getComputedStyle(drawer);
  const caps = [parseFloat(cs.maxHeight), parseFloat(drawer.style.height)].filter(Number.isFinite);
  if (!caps.length) return null;
  const top = drawer.getBoundingClientRect().top;
  const at = view.getBoundingClientRect().top;
  const below = (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
  const room = Math.floor(Math.min(...caps) - (at - top) - below - PAD_PX);
  return room > 0 ? room : null;
}

// Watches a sheet view's room: on mount, as the drawer is dragged, and as the window or the on-screen keyboard resizes.
function useDrawerRoom(sheet: boolean, view: { current: HTMLElement | null }): number | null {
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const at = view.current;
    if (!sheet || !at) return;
    const measure = () => setRoom(drawerRoomPx(at));
    measure();
    const drawer = at.closest('[data-phone-drawer]');
    const observer =
      drawer && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (drawer) observer?.observe(drawer);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [sheet, view]);
  return sheet ? room : null;
}

export function ToolsView({
  id,
  label,
  tall,
  sheet,
  slotRef,
  waiting,
  floorPx,
  fit = false,
  children,
}: {
  id: string;
  label: string;
  /** A whole screen of a tool (Automations): a fixed height, so its own lists lay out and scroll as they did. */
  tall: boolean;
  sheet: boolean;
  /** Where a tool's dialog renders, for a tool that opens one. */
  slotRef?: (node: HTMLDivElement | null) => void;
  /** The tool's dialog has not arrived yet. */
  waiting: boolean;
  /** The Tools list's height as it last showed: every tool takes exactly this height and scrolls inside it, its footer
   *  pinned (owner, 2026-11-17). */
  floorPx?: number | null;
  /** Only the height its body needs (a short tool drawn by its editor: Timer, Vote, Layers), not Tools' one height. */
  fit?: boolean;
  children?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const room = useDrawerRoom(sheet, root);
  // A drawer's floor (the list's height, else Tools' one), never past the drawer's room, so the tool's footer stays on
  // screen: the view is capped at the room too, its own scroller taking what does not fit.
  const sheetFloor = floorPx ? `${floorPx}px` : `calc(min(500px, 100dvh - 2rem) - ${BAND_AND_PAD})`;
  useEffect(() => {
    // After the tool's own first render and its effects, so a control it focused keeps the focus.
    const frame = requestAnimationFrame(() => {
      const at = root.current;
      if (!at || at.contains(document.activeElement)) return;
      at.closest('[data-tools-popover]')
        ?.querySelector<HTMLElement>('[data-dialog-hero-back]')
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div
      ref={root}
      data-tools-view={id}
      // Exactly the list's height (owner, 2026-11-17: every tool the same height as Tools, scrolling inside it with its
      // footer pinned), and never under the room under the 100 px band (Tools' 500 px floor, less the band and the
      // height box's 4 px pad): a short list measured under that floor left the tool a strip of it, its own scroller
      // squeezed to nothing (History's timeline) over a blank band.
      className={`flex flex-1 flex-col ${fit ? '' : 'min-h-[calc(min(500px,100dvh-2rem)-104px)]'}`}
      // A phone's drawer: at least the list's height, and as tall as the drawer is dragged. Off a phone the tool is as
      // tall as its body (Thomas, 2026-12-18).
      style={{
        ...(floorPx ? (sheet ? { minHeight: floorPx } : { height: floorPx }) : {}),
        ...(room !== null ? { minHeight: `min(${sheetFloor}, ${room}px)`, maxHeight: room } : {}),
        // Never past the room under the band: on a short window the tool shrinks to it and its own scroller takes the
        // rest, its foot (Ask AI's question box, a main button) in view (Work Tracker 1531).
        ...(sheet
          ? {}
          : {
              maxHeight: `calc(var(--anchored-room, 100dvh) - ${BAND_AND_PAD})`,
            }),
      }}
    >
      {/* No breadcrumb row (the band is the way back, Work Tracker 1476): a short gap keeps the tool off its hairline.
      `relative` makes this scroller the containing block of a tool's absolutely placed parts (each `sr-only` word): without
      it they hang off the popover, past this scroller's clip, and the popover grows a second scrollbar (Work Tracker 1976). */}
      <div
        data-tools-view-scroller=""
        className={`relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-2 ${
          tall && !floorPx
            ? sheet
              ? 'h-[calc(75dvh-100px)]'
              : 'h-[min(44rem,calc(100dvh-14rem))]'
            : ''
        }`}
      >
        {waiting ? (
          // In a tool's empty shape (owner, 2026-11-17: tools open empty; no judder as the real one arrives).
          <ToolSkeleton label={`Loading ${label}`} />
        ) : null}
        {slotRef ? (
          <div
            ref={slotRef}
            data-tools-slot=""
            className={waiting ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
