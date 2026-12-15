'use client';

// Edit Layout and its arranging controls, Home's and every space's Dashboard's alike (one-explorer.md "Edit layout",
// "One set of widgets"). On a space's Dashboard from `lg` they sit at the right end of the tab bar, in the slot the
// Files list's controls use (space-tabs/controls-slot.ts, Work Tracker 1854), so the widgets start straight under the
// tabs; elsewhere they keep a row of their own over the widgets. Pressing Edit Layout puts focus on the first arranging
// control, and leaving (Done, Cancel or Escape) puts it back on Edit Layout, so the keyboard never drops to the page.

import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@liveworkspace/ui';
import { AddWidgetIcon, LayoutIcon, ResetIcon } from './home-icons';

export function LayoutBar({
  editing,
  isDefault,
  hint,
  slot = null,
  onStart,
  onReset,
  onAdd,
  onCancel,
  onDone,
  className = '',
  style,
  marker,
}: {
  editing: boolean;
  /** The layout is the default: Reset has nothing to put back. */
  isDefault: boolean;
  /** What arranging is, said while it is on. */
  hint: string;
  /** The tab bar's slot to stand in (from `lg` under a space's tabs); null keeps the bar's own row. */
  slot?: HTMLElement | null;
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
  const controls = editing ? (
    <>
      <p
        id={hintId}
        className={
          inBar
            ? 'sr-only text-[13px] text-slate-600 2xl:not-sr-only 2xl:mr-1 2xl:whitespace-nowrap dark:text-slate-300'
            : 'mr-auto text-[13px] text-slate-600 dark:text-slate-300'
        }
      >
        {hint}
      </p>
      <Button variant="ghost" size="sm" disabled={isDefault} onClick={onReset}>
        <ResetIcon size={14} />
        {inBar ? <span className="max-xl:sr-only">Reset</span> : 'Reset'}
      </Button>
      <Button variant="secondary" size="sm" onClick={onAdd}>
        <AddWidgetIcon size={14} />
        Add Widget
      </Button>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
      <Button size="sm" onClick={onDone}>
        Done
      </Button>
    </>
  ) : (
    <Button variant="ghost" size="sm" onClick={onStart}>
      <LayoutIcon size={14} />
      Edit Layout
    </Button>
  );
  const marked = { [marker]: '' };

  if (inBar)
    return createPortal(
      <div
        ref={bar}
        role="group"
        aria-label="Layout"
        aria-describedby={editing ? hintId : undefined}
        data-layout-in-tabs=""
        className="flex items-center gap-2"
        {...marked}
      >
        {controls}
      </div>,
      slot,
    );
  return (
    <div
      ref={bar}
      role="group"
      aria-label="Layout"
      aria-describedby={editing ? hintId : undefined}
      className={`flex-wrap items-center justify-end gap-2 ${className}`}
      style={style}
      {...marked}
    >
      {controls}
    </div>
  );
}
