'use client';

// The Style popover's frame (liveworkspace/docs/specs/011-workbench/tab-style.md "Placement", "The frame on its own"):
// a popover hanging from what opened it on a screen 640 px wide and up, the centred dialog without it, a bottom sheet
// on a phone. No dimming: every control applies live, so the person watches the work change behind it. Under the
// dialog hero header (liveworkspace/docs/specs/004-index/dialog-hero-header.md): the swatch fan's band, the title and
// the line for the view that is up, the product's actions, and Help and the close in one pill.
//
// Two ways to sit over the work. Modal (Tab Style's): the full-screen layer is a transparent click-catcher (an
// outside click closes it; a right-click never leaks to the canvas) and the editor's shortcuts go quiet behind it.
// Pass-through (livesites' Style): nothing catches, so a press on the work behind still reaches it (selecting a section
// there takes over from Style), and a press outside the popover closes it, except on what `keepOpenOn` names.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  Portal,
  SheetHandle,
  safeInset,
  useEscape,
  useFocusTrap,
  useSheetDrag,
} from '@liveworkspace/ui';
import { HERO_TOKEN_STYLE, HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { canvasThemeHeroArt } from '@liveworkspace/ui/dialog-hero-art/canvas-theme';
import { useUiScale } from '../../providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '../../../lib/ui-scale';
import { useModalGuard } from '../../../hooks/ui/useModalGuard';
import { useTabStyleAnchor } from './useTabStyleAnchor';

/** How long the mouse is away over the work before the pass-through popover fades see-through. */
const AWAY_GRACE_MS = 150;

export type TabStylePopoverProps = {
  // What it hangs from when that is on screen; else it rises from the cluster's Theme & canvas (Style) button.
  opener?: (() => Element | null) | undefined;
  title: ReactNode;
  // The dialog's accessible name.
  label: string;
  subtitle?: ReactNode;
  // Before Help and the close (Tab Style's Show Me).
  actions?: ReactNode;
  help?: ReactNode;
  onClose: () => void;
  // A screen inside it: the header's mark is a back button to the one before.
  onBack?: (() => void) | undefined;
  backLabel?: string | undefined;
  // Escape closes it; false while something else holds Escape (a tour, or the product's own keys).
  escape?: boolean;
  // Pass-through rather than modal: a selector for what a press outside it keeps it open on (the cluster it rises
  // from, the toasts), or '' for nothing.
  passThrough?: { keepOpenOn: string };
  // Drawn after the popover, in the same portal (Tab Style's tour stage).
  after?: ReactNode;
  children: ReactNode;
};

export function TabStylePopover({
  opener,
  title,
  label,
  subtitle,
  actions,
  help,
  onClose,
  onBack,
  backLabel,
  escape = true,
  passThrough,
  after,
  children,
}: TabStylePopoverProps) {
  // Modal, it silences the canvas shortcut and paste listeners behind it (lib/modal-guard); passed through, the
  // editor behind stays live.
  useModalGuard(!passThrough);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(dialogRef);
  const anchor = useTabStyleAnchor(opener);
  const panelScale = useUiScale('panels');
  // On a phone it is a bottom sheet, its grab handle dragging it taller or down to close (BottomSheet's).
  const sheet = useSheetDrag(onClose);
  useEscape(onClose, { enabled: escape });
  const markInside = useOutsidePress(passThrough, onClose);
  const hanging = anchor && 'top' in anchor;
  // Passed through, it fades nearly clear while the mouse is away over the work, so the person sees the style they
  // just picked without closing it, and comes back as the mouse returns (Thomas, 2026-12-29). Only a popover (not
  // the phone sheet), only a mouse, and never mid-drag (a slider dragged out past its edge).
  // The pause before it fades is a hover grace (a timer, not motion: motion.md), so a mouse brushing past its edge
  // leaves it as it is; the fade itself runs on the long token.
  const [away, setAway] = useState(false);
  const awayTimer = useRef<number | undefined>(undefined);
  const back = () => {
    window.clearTimeout(awayTimer.current);
    setAway(false);
  };
  useEffect(() => () => window.clearTimeout(awayTimer.current), []);
  const seeThrough = passThrough && anchor;

  return (
    <Portal>
      <div
        {...(passThrough
          ? {}
          : {
              onPointerDown: (e) => e.stopPropagation(),
              onContextMenu: (e) => {
                e.preventDefault();
                e.stopPropagation();
              },
              onClick: (e) => {
                if (e.target === e.currentTarget) onClose();
              },
            })}
        className={`fixed inset-0 z-[var(--z-modal)] flex ${passThrough ? 'pointer-events-none' : ''} ${anchor ? '' : 'items-center justify-center max-sm:items-end'}`}
      >
        <div
          ref={dialogRef}
          onPointerDownCapture={passThrough ? markInside : undefined}
          data-see-through={seeThrough && away ? '' : undefined}
          onPointerLeave={
            seeThrough
              ? (e) => {
                  if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
                  window.clearTimeout(awayTimer.current);
                  awayTimer.current = window.setTimeout(() => setAway(true), AWAY_GRACE_MS);
                }
              : undefined
          }
          onPointerEnter={seeThrough ? back : undefined}
          onFocusCapture={seeThrough ? back : undefined}
          tabIndex={-1}
          role="dialog"
          aria-modal={passThrough ? undefined : 'true'}
          aria-label={label}
          // A bottom sheet on a phone, rising from the bottom edge as the editor's other phone sheets do, the work
          // still in view above it so each pick shows.
          className={`flex max-h-[calc(100%-2rem)] w-[44rem] max-w-[calc(100%-2rem)] flex-col rounded-xl border border-slate-200 bg-white shadow-xl outline-none max-sm:max-h-[75dvh] max-sm:w-full max-sm:max-w-none max-sm:animate-sheet-up max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-b-0 max-sm:shadow-[0_-8px_40px_-12px_rgb(0_0_0/0.25)] dark:border-slate-700 dark:bg-slate-900 ${passThrough ? 'pointer-events-auto' : ''} ${anchor ? `fixed ${hanging ? 'animate-dialog-in' : 'animate-fly-up-in'} shadow-2xl motion-reduce:animate-fade-in` : ''} ${seeThrough ? 'transition-opacity duration-200 ease-out data-[see-through]:opacity-[0.18] data-[see-through]:duration-long motion-reduce:duration-75' : ''}`}
          // Drawn at the Panels UI scale like every other panel (each product's 007-editor/ui-scale.md); under its
          // `zoom` the anchored offsets are in the panel's own px, so they are converted (toSurfacePx).
          style={
            anchor
              ? {
                  ...uiScaleStyle(panelScale),
                  right: toSurfacePx(anchor.right, panelScale),
                  ...('top' in anchor
                    ? {
                        top: toSurfacePx(anchor.top, panelScale),
                        maxHeight: `calc(100% - ${toSurfacePx(anchor.top + 16, panelScale)}px)`,
                        transformOrigin: 'top right',
                      }
                    : {
                        bottom: toSurfacePx(anchor.bottom, panelScale),
                        // It grows no higher than the anchor's ceiling, under the top chrome.
                        maxHeight: `calc(100% - ${toSurfacePx(anchor.bottom + anchor.ceiling, panelScale)}px)`,
                        transformOrigin: 'bottom right',
                      }),
                }
              : { ...uiScaleStyle(panelScale), ...sheet.style, paddingBottom: safeInset('bottom') }
          }
        >
          {/* The arrow at what the popover hangs from, as Tidy Up's and Layers' popovers have: out of its foot when
              it rises from the cluster's button, out of the header's band (the band's paper) when it hangs below
              an opener. Kept inside the panel's corners. */}
          {anchor ? (
            <div
              aria-hidden
              data-tab-style-arrow=""
              style={{
                // The hero's tokens on the arrow itself, so it can take the band's paper when it points out of it.
                ...(hanging ? HERO_TOKEN_STYLE : {}),
                right: Math.max(14, toSurfacePx(anchor.arrow, panelScale) - 7),
              }}
              className={`pointer-events-none absolute h-3.5 w-3.5 rotate-45 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${
                hanging
                  ? '-top-[7px] rounded-tl-sm border-l border-t bg-[var(--hero-paper)]! [color-scheme:light] dark:bg-[var(--hero-paper)]! dark:[color-scheme:dark]'
                  : '-bottom-[7px] rounded-br-sm border-b border-r'
              }`}
            />
          ) : null}
          {/* The grab handle stands over the header's band, which runs up under it on a phone. */}
          <SheetHandle handleProps={sheet.handleProps} className="relative z-10 sm:hidden" />
          <HeroDialogHeader
            art={canvasThemeHeroArt}
            titleId={titleId}
            title={title}
            subtitle={subtitle}
            actions={actions}
            help={help}
            onClose={onClose}
            {...(onBack ? { onBack, backLabel } : {})}
            underHandle
          />
          {/* Fixed min-height so switching between views doesn't collapse the modal and make it jump around. */}
          <div className="min-h-[20rem] overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        </div>
      </div>
      {after}
    </Portal>
  );
}

/** Passed through, a press outside the popover closes it. Inside counts by the React tree, so a picker the popover
 *  portals elsewhere (the colour picker) is inside; `keepOpenOn` names what else keeps it open. Returns the popover's
 *  capture handler, which marks a press as inside. */
function useOutsidePress(
  passThrough: { keepOpenOn: string } | undefined,
  onClose: () => void,
): () => void {
  const inside = useRef(false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const keepOpenOn = passThrough?.keepOpenOn;
  useEffect(() => {
    if (keepOpenOn === undefined) return;
    // The document hears the press first (capture), then React's handlers along the React tree, portals included,
    // then the document again as it bubbles.
    const onStart = () => {
      inside.current = false;
    };
    const onDown = (e: PointerEvent) => {
      if (inside.current) return;
      if (keepOpenOn && e.composedPath().some((t) => t instanceof Element && t.matches(keepOpenOn)))
        return;
      close.current();
    };
    document.addEventListener('pointerdown', onStart, true);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('pointerdown', onStart, true);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [keepOpenOn]);
  return () => {
    inside.current = true;
  };
}
