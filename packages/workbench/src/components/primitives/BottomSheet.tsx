'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { Portal, SheetHandle, useSheetDrag, safeInset } from '@liveworkspace/ui';
import { setSheetCover, type ScreenRect } from '../../lib/sheet-cover';

// A menu as a bottom sheet on a phone (docs/specs/007-editor/editor-app.md "Menus are bottom sheets on
// a phone"): the width of the screen (up to 32rem), docked to the bottom edge, at most 60% of its
// height with its own scroll, clear of the home indicator, rising in. A grab handle across its top
// drags it up to fill the screen below the top bar (and back down), or, from rest, down to close it
// past a threshold or on a flick (useSheetDrag). The element
// context menu and the tab menu render through it on a phone; each keeps its own outside-tap and
// Escape handling, which reach the sheet through the forwarded ref.
type BottomSheetProps = Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'style'> & {
  onClose: () => void;
  children: ReactNode;
  // The sheet's stacking layer, as the menu it stands in for uses (`z-[var(--z-overlay)]`).
  zClassName: string;
  // Children that carry their own edge-to-edge sections need no bottom padding.
  flush?: boolean;
  // Set by a host closing it from inside (a pick made): it slides out as a swipe would, then onClose.
  closing?: boolean;
  // What the menu is about, on screen (an element menu's elements): while the sheet is open the canvas keeps it in
  // view above the sheet (lib/sheet-cover.ts, docs/specs/007-editor/editor-app.md "A menu sheet keeps its element
  // in view"). Left out, the sheet moves nothing.
  keepInView?: (() => ScreenRect | null) | null;
  // A dim scrim over the page behind it, as every phone drawer has (PhoneDrawer): a menu that stands for a whole
  // surface (the tab menu) rather than one element. A tap on it slides the sheet out and closes it. Left off, the page
  // stays at full strength (an element's menu keeps its element in plain view).
  scrim?: boolean;
};

export const BottomSheet = forwardRef<HTMLDivElement, BottomSheetProps>(function BottomSheet(
  {
    onClose,
    children,
    zClassName,
    flush = false,
    closing = false,
    keepInView = null,
    scrim = false,
    ...rest
  },
  ref,
) {
  const sheet = useSheetDrag(onClose);
  const node = useRef<HTMLDivElement | null>(null);
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      node.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  // Says where its top is (its height, as it is docked to the foot: the rise and a drag move it by transform,
  // and only its resting place counts) on opening and each time it grows or shrinks.
  useLayoutEffect(() => {
    const el = node.current;
    if (!keepInView || !el) return;
    const who = {};
    const report = () =>
      setSheetCover(who, { top: window.innerHeight - el.offsetHeight, subject: keepInView });
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => {
      ro.disconnect();
      setSheetCover(who, null);
    };
  }, [keepInView]);
  const { dismiss } = sheet;
  // Slides out once, when closing turns on: the latest dismiss, never a reason to run again.
  const slideOut = useEffectEvent(dismiss);
  useEffect(() => {
    if (closing) slideOut();
  }, [closing]);
  return (
    <Portal>
      {scrim ? (
        <div
          aria-hidden
          data-bottom-sheet-scrim=""
          // The press ends here: the canvas under it never sees it. It closes on the click, sliding out as a swipe does.
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => dismiss(node.current)}
          onContextMenu={(e) => e.preventDefault()}
          className={`fixed inset-0 ${zClassName} cursor-default bg-slate-900/30 motion-safe:animate-fade-in dark:bg-slate-950/55`}
        />
      ) : null}
      <div
        ref={setRef}
        data-bottom-sheet=""
        {...rest}
        style={{
          paddingBottom: safeInset('bottom'),
          ...sheet.style,
        }}
        className={`fixed inset-x-0 bottom-0 ${zClassName} mx-auto flex max-h-[60dvh] w-full max-w-lg animate-sheet-up flex-col overflow-hidden rounded-t-2xl border border-b-0 border-slate-200 bg-white text-sm shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] dark:border-slate-700 dark:bg-slate-900`}
      >
        {/* The grab handle: the full width of the sheet, that drags it down. */}
        <SheetHandle handleProps={sheet.handleProps} />
        <div
          className={`lvd-menu-stagger flex min-h-0 flex-col overflow-y-auto overscroll-contain ${
            flush ? '' : 'pb-1'
          }`}
        >
          {children}
        </div>
      </div>
    </Portal>
  );
});
