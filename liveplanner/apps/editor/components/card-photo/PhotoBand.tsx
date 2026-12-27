'use client';

// Add from Photo's header (Direction 3, "Photo First"; docs/specs/026-plan/card-from-photo.md "The flow"): before a
// photo, a violet band holding the drop zone and Choose Photo; with one, the photo itself (contained, never cropped)
// under a dark scrim carrying the title and Close, with its pills at its foot. While reading, a scan line sweeps it
// (none with reduced motion: the pill alone).
import { useEffect, useRef, type ReactNode } from 'react';
import { Callout } from '@liveworkspace/ui/callout';
import { SwitchRow } from '@liveplanner/ui';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { CameraIcon } from './photo-icons';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

export function ScanLine() {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = line.current;
    if (!el || typeof el.animate !== 'function') return;
    if (prefersReducedMotion()) {
      el.style.display = 'none';
      return;
    }
    const sweep = el.animate([{ top: '4%' }, { top: '96%' }], {
      duration: 2400,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    });
    return () => sweep.cancel();
  }, []);
  return (
    <div
      ref={line}
      aria-hidden
      data-card-photo-scan=""
      className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 bg-violet-300 shadow-[0_0_14px_3px_rgba(167,139,250,0.9)]"
    />
  );
}

/** The photo's title row over a dark scrim: the title, the cell, and Close. */
export function PhotoScrim({
  titleId,
  title,
  where,
  onClose,
  light = false,
}: {
  titleId: string;
  title: string;
  where: string;
  onClose: () => void;
  // Over the violet band (no photo): dark words, no scrim.
  light?: boolean;
}) {
  return (
    <div
      className={`absolute inset-x-0 top-0 z-[1] flex items-start gap-2.5 px-4 pb-6 pt-3.5 ${
        // Held dark through the subtitle, with a shadow under the words: over a white photo the fading scrim left
        // "Adds to Backlog" white on white.
        light
          ? ''
          : 'bg-gradient-to-b from-slate-950/80 via-slate-950/55 to-transparent [text-shadow:0_1px_3px_rgb(2_6_23/0.7)]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <h2
          id={titleId}
          className={`m-0 text-[17px] font-bold ${light ? 'text-slate-900 dark:text-slate-50' : 'text-white'}`}
        >
          {title}
        </h2>
        <p
          className={`m-0 mt-px truncate text-[12px] ${light ? 'text-slate-600 dark:text-slate-300' : 'text-slate-200'}`}
        >
          {where}
        </p>
      </div>
      {/* Help and the close in one pill (close-button.md "Help and the close, one well"): over a photo it wears its
          dark-mode look (a faint white well, white marks), so it reads on the scrim in either theme. */}
      <div className={light ? 'shrink-0' : 'dark shrink-0'}>
        <HeaderCloseWell
          help={<HelpArticleLink article="planCardFromPhoto" variant="header" />}
          onClose={onClose}
        />
      </div>
    </div>
  );
}

/** A control over the photo: a dark pill, readable on any photo. */
export function Pill({
  children,
  onClick,
  role,
  disabled,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  role?: 'status';
  disabled?: boolean;
  className?: string;
}) {
  const cls = `inline-flex min-h-[34px] items-center gap-2 rounded-full bg-slate-950/75 px-3 text-[13px] font-semibold text-white pointer-coarse:min-h-11 ${className}`;
  if (!onClick)
    return (
      <span className={cls} {...(role ? { role } : {})}>
        {children}
      </span>
    );
  return (
    <button
      type="button"
      {...(role ? { role } : {})}
      disabled={disabled}
      className={`${cls} transition hover:bg-slate-950/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-85`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Keep Photo on Card: the shared SwitchRow (one switch, switch-guard.test.ts) in the photo's dark pill. */
export function KeepSwitch({
  on,
  disabled = false,
  onChange,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  return (
    <SwitchRow
      checked={on}
      disabled={disabled}
      onChange={onChange}
      track="start"
      size="xs"
      onColor="#a78bfa"
      offColor="#64748b"
      layout="inline-flex min-h-[34px] items-center gap-2 rounded-full bg-slate-950/75 px-3 text-[13px] font-semibold text-white transition hover:bg-slate-950/90 pointer-coarse:min-h-11 disabled:opacity-85"
    >
      {children}
    </SwitchRow>
  );
}

/** The drop zone before a photo: "Drop a photo here, or paste one" and Choose Photo. */
export function DropZone({
  over,
  lead,
  said,
  next,
  onChoose,
}: {
  over: boolean;
  // Over the zone after a card was added ("Added “…” to To Do.").
  lead?: string | null;
  said?: string | null;
  next: boolean;
  onChoose: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 pt-14">
      {lead ? (
        <Callout tone="success" role="status" as="p" className="max-w-full">
          {lead}
        </Callout>
      ) : null}
      <div
        className={`flex h-[110px] w-[300px] max-w-full flex-col items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed transition ${
          over
            ? 'border-brand-600 bg-brand-100/70 ring-2 ring-brand-500 dark:bg-brand-500/20'
            : 'border-violet-500 dark:border-violet-400'
        }`}
      >
        <span className="text-violet-600 dark:text-violet-300">
          <CameraIcon size={30} />
        </span>
        <p className="m-0 text-[15px] font-semibold text-slate-900 dark:text-slate-50">
          {over
            ? 'Drop to choose this photo'
            : next
              ? 'Drop the next photo, or paste one'
              : 'Drop a photo here, or paste one'}
        </p>
      </div>
      {said ? (
        <p role="alert" className="m-0 text-center text-[13px] text-rose-700 dark:text-rose-300">
          {said}
        </p>
      ) : null}
      <button
        type="button"
        data-card-photo-choose=""
        className="inline-flex items-center gap-2 rounded-md border border-transparent bg-brand-700 px-3 py-1.5 text-[14px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:bg-brand-600 dark:hover:bg-brand-500"
        onClick={onChoose}
      >
        Choose Photo
      </button>
    </div>
  );
}
