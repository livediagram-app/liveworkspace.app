'use client';

// Edit Layout and its arranging controls, Home's and every space's Dashboard's alike (one-explorer.md "Edit layout",
// "One set of widgets"). On a space's Dashboard from `lg` they sit at the right end of the tab bar, in the slot the
// Files list's controls use (space-tabs/controls-slot.ts, Work Tracker 1854), so the widgets start straight under the
// tabs; elsewhere they keep a row of their own over the widgets. Pressing Edit Layout puts focus on the first arranging
// control, and leaving (Done, Cancel or Escape) puts it back on Edit Layout, so the keyboard never drops to the page.

import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@liveworkspace/ui';
import { AddWidgetIcon, LayoutIcon, ResetIcon } from './home-icons';

export function LayoutBar({
  editing,
  isDefault,
  hint,
  slot = null,
  start = null,
  hintShown = false,
  ready = true,
  touch = false,
  onStart,
  onReset,
  onAdd,
  onCancel,
  onDone,
  className = '',
  style,
  marker,
  before = null,
}: {
  editing: boolean;
  /** The layout is the default: Reset has nothing to put back. */
  isDefault: boolean;
  /** What arranging is, said while it is on. */
  hint: string;
  /** The tab bar's slot to stand in (from `lg` under a space's tabs); null keeps the bar's own row. */
  slot?: HTMLElement | null;
  /** The start button's own words and icon (the editors' panel's "Edit Widgets"); null for Edit Layout. */
  start?: { label: string; icon: ReactNode } | null;
  /** In the slot, the hint shown at every width (the panel's header has the room), not only from `2xl`. */
  hintShown?: boolean;
  /** False until the saved layout is known: Edit Layout waits for it. */
  ready?: boolean;
  /** Every control at least 44 px tall (a phone's sheet). */
  touch?: boolean;
  onStart: () => void;
  onReset: () => void;
  onAdd: () => void;
  onCancel: () => void;
  onDone: () => void;
  /** The row's own classes and style (its breakpoint, its place in the first load's fan). */
  className?: string;
  style?: CSSProperties;
  /** The row's data attribute, as tests and styles find it (`data-home-layout-bar`, `data-space-layout-bar`). */
  marker: string;
  /** Drawn first, left of the controls and outside their Layout group (the editors' panel's New <Kind>). */
  before?: ReactNode;
}) {
  const hintId = useId();
  const bar = useRef<HTMLDivElement>(null);
  // Focus follows the swap only when the control that was pressed is gone (a click or Enter on it), or a grip that
  // Escape took away: never pulled from wherever else the person is.
  const was = useRef(editing);
  useEffect(() => {
    if (was.current === editing) return;
    was.current = editing;
    const active = typeof document === 'undefined' ? null : document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    bar.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
  }, [editing]);

  const inBar = slot !== null;
  // A phone's sheet: every control 44 px tall, two to a row under the hint, so none is left alone on a line.
  const tall = touch ? (inBar ? 'min-h-11' : 'min-h-11 w-full justify-center') : undefined;
  const controls = editing ? (
    <>
      <p
        id={hintId}
        className={
          inBar && hintShown
            ? 'mr-1 hidden truncate text-[13px] text-slate-600 xl:block dark:text-slate-300'
            : inBar
              ? 'sr-only text-[13px] text-slate-600 2xl:not-sr-only 2xl:mr-1 2xl:whitespace-nowrap dark:text-slate-300'
              : touch
                ? 'col-span-2 text-[13px] text-slate-600 dark:text-slate-300'
                : 'mr-auto text-[13px] text-slate-600 dark:text-slate-300'
        }
      >
        {hint}
      </p>
      <Button variant="ghost" size="sm" className={tall} disabled={isDefault} onClick={onReset}>
        <ResetIcon size={14} />
        {inBar ? <span className="max-xl:sr-only">Reset</span> : 'Reset'}
      </Button>
      <Button variant="secondary" size="sm" className={tall} onClick={onAdd}>
        <AddWidgetIcon size={14} />
        Add Widget
      </Button>
      <Button variant="ghost" size="sm" className={tall} onClick={onCancel}>
        Cancel
      </Button>
      <Button size="sm" className={tall} onClick={onDone}>
        Done
      </Button>
    </>
  ) : (
    <Button variant="ghost" size="sm" className={tall} disabled={!ready} onClick={onStart}>
      {start ? start.icon : <LayoutIcon size={14} />}
      {start ? start.label : 'Edit Layout'}
    </Button>
  );
  const marked = { [marker]: '' };

  const group = (classes: string, extra?: Record<string, string>) => (
    <div
      ref={bar}
      role="group"
      aria-label="Layout"
      aria-describedby={editing ? hintId : undefined}
      className={classes}
      style={inBar ? undefined : style}
      {...extra}
      {...marked}
    >
      {controls}
    </div>
  );
  if (inBar)
    return createPortal(
      // One portal, so what goes `before` always stands left of the controls, whichever mounted first; the same
      // wrapper with it or without, so the controls are never remounted as it comes and goes.
      <div className="flex min-w-0 items-center gap-1">
        {before}
        {group('flex min-w-0 items-center gap-2', { 'data-layout-in-tabs': '' })}
      </div>,
      slot,
    );
  const row = group(`flex-wrap items-center justify-end gap-2 ${className}`);
  return before ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {before}
      {row}
    </div>
  ) : (
    row
  );
}
