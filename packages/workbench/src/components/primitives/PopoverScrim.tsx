'use client';

import { useEffect, useEffectEvent } from 'react';
import { isInMenuSurface } from '@liveworkspace/ui';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import { openModalCount, pageDimmed } from '../../lib/modal-guard';

// The button a shown dock popover hangs from (useDockPopoverKeys' OPEN_TRIGGER).
const OPEN_TRIGGER =
  '[data-dock-button][aria-expanded="true"], [data-dock-button] [aria-expanded="true"]';

/**
 * The dimmed scrim behind a popover that wants the person's focus (the editors' Explorer panel,
 * liveworkspace/docs/specs/004-index/one-explorer.md "The editors' Explorer panel"): a translucent slate over the
 * whole window, fading in where motion is allowed. Rendered just before its popover in the same stacking layer, so
 * it covers the canvas and the editor's chrome while the popover, and the menus and dialogs it opens (portalled
 * above), stay over it. A press on it closes the popover, as a press outside always did, and hands focus back to the
 * popover's button; it never takes the press itself, so nothing under it reacts. While it is up the page's own keys
 * stand down (modal-guard), and Escape closes the popover wherever the focus is: a press on the popover's bare parts
 * leaves it on the page, where Escape deselected what lay behind and Delete deleted it.
 */
export function PopoverScrim({ onClose }: { onClose?: () => void }) {
  // The press ends on the scrim, so nothing under it (the canvas) sees any of it; it closes on the click.
  const close = () => {
    const trigger = document.querySelector<HTMLElement>(OPEN_TRIGGER);
    onClose?.();
    // Once the popover has gone (its button re-rendered closed).
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  };
  // Heard last (the bubble at the window), once the popover's own controls, menus and dialogs have had the key.
  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || isComposingKey(e)) return;
    if (openModalCount() > 0 || isInMenuSurface(document.activeElement)) return;
    e.preventDefault();
    close();
  });
  useEffect(() => {
    const clear = pageDimmed();
    window.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('keydown', onEscape);
      clear();
    };
  }, []);
  return (
    <div
      aria-hidden
      data-popover-scrim=""
      // Kept from the popover's outside-press check (a document listener): the click closes it, once.
      onPointerDown={(e) => e.stopPropagation()}
      // Pressing would move focus to the page: it goes back to the popover's button instead.
      onMouseDown={(e) => e.preventDefault()}
      onClick={close}
      onContextMenu={(e) => e.preventDefault()}
      // Lifted while one of the Explorer's files is dragged out of its panel (@liveworkspace/explorer drag.tsx FILE_DRAGGING):
      // the page under it is where it goes.
      className="pointer-events-auto fixed inset-0 transition-opacity duration-micro [[data-file-dragging]_&]:pointer-events-none [[data-file-dragging]_&]:opacity-0 z-[var(--z-toolbar)] cursor-default bg-slate-900/25 motion-safe:animate-fade-in dark:bg-slate-950/55"
    />
  );
}
