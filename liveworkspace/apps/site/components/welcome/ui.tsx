'use client';

// The welcome's controls (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): the pill buttons, the glass
// fields, switches, the colour swatches, a copy field and a status pill, in the stage's ink: near-white on the dark
// stage, near-black on the daybreak one. Every target is at least 44 px tall on a phone.

import { useId, useState, type ReactNode } from 'react';
import { useCopiedFlash } from '@liveworkspace/ui';
import { safeDestination } from './destinations';
import { CheckIcon, CopyIcon } from './icons';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-300';

// The stage's ink and its quieter steps.
export const INK = 'text-slate-950 dark:text-slate-50';
export const MUTED = 'text-slate-600 dark:text-slate-300';
export const FAINT = 'text-slate-600 dark:text-slate-400';

type PillKind = 'primary' | 'glass' | 'ghost';

const PILL: Record<PillKind, string> = {
  primary:
    'bg-slate-950 text-white hover:bg-slate-800 dark:bg-slate-50 dark:text-slate-950 dark:hover:bg-white forced-edge',
  glass:
    'bg-white/75 text-slate-950 ring-1 ring-slate-900/10 hover:bg-white dark:bg-white/[0.08] dark:text-slate-50 dark:ring-white/15 dark:hover:bg-white/[0.14]',
  ghost:
    'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
};

/** A pill: the dock's actions and the welcome's buttons. `href` makes it a link. */
export function Pill({
  kind = 'primary',
  children,
  after,
  onClick,
  href,
  busy = false,
  disabled = false,
  small = false,
  className = '',
  type = 'button',
  ...aria
}: {
  kind?: PillKind;
  children: ReactNode;
  after?: ReactNode;
  onClick?: () => void;
  href?: string;
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  'aria-describedby'?: string;
}) {
  const size = small ? 'h-11 px-4 text-[13px] sm:h-9' : 'h-12 px-5 text-[15px]';
  const classes = `relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.005em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${size} ${PILL[kind]} ${FOCUS} ${className}`;
  const content = (
    <>
      <span className="text-optical-centre">{children}</span>
      {after}
    </>
  );
  if (href)
    return (
      <a href={safeDestination(href)} className={classes} onClick={onClick} {...aria}>
        {content}
      </a>
    );
  return (
    <button
      type={type}
      className={classes}
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...aria}
    >
      {content}
    </button>
  );
}

/** The frosted panel the dock and the cards sit in. No backdrop blur (site.md "The front door", Paint): a near-opaque
 *  fill instead, so a touch never makes iPad Safari re-rasterise the stage under it. */
export const GLASS =
  'rounded-[26px] bg-white/90 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.07),0_30px_70px_-34px_rgba(15,23,42,0.35)] dark:bg-[#10141d]/90 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.10),0_30px_80px_-30px_rgba(0,0,0,0.8)]';

const FIELD_BOX =
  'flex h-12 items-center gap-2.5 rounded-[14px] bg-white px-3.5 ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-sky-600 dark:bg-white/[0.06] dark:ring-white/15 dark:focus-within:ring-sky-300';

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className={`text-[13px] font-semibold leading-[18px] ${MUTED}`}>
      {children}
    </label>
  );
}

/** A labelled text field in the glass style; scrolls clear of the phone's action bar when focused. */
export function GlassField({
  label,
  value,
  onChange,
  onCommit,
  placeholder,
  lead,
  hint,
  type = 'text',
  autoComplete = 'off',
  maxLength,
  mono = false,
  invalid = false,
  describedBy,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCommit?: () => void;
  placeholder?: string;
  lead?: ReactNode;
  hint?: ReactNode;
  type?: 'text' | 'email';
  autoComplete?: string;
  maxLength?: number;
  mono?: boolean;
  invalid?: boolean;
  describedBy?: string;
  inputMode?: 'text' | 'email';
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex min-w-0 flex-col gap-[7px]">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className={`${FIELD_BOX} ${invalid ? 'ring-2 ring-red-600 dark:ring-red-300' : ''}`}>
        {lead ? <span className={`flex shrink-0 ${FAINT}`}>{lead}</span> : null}
        <input
          id={id}
          type={type}
          value={value}
          inputMode={inputMode}
          autoComplete={autoComplete}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [hint ? hintId : null, describedBy].filter(Boolean).join(' ') || undefined
          }
          onChange={(e) => onChange(e.target.value)}
          onBlur={onCommit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onCommit?.();
          }}
          className={`h-full min-w-0 flex-1 scroll-mb-40 bg-transparent text-base outline-none placeholder:text-slate-500 sm:text-[15px] dark:placeholder:text-slate-400 ${INK} ${mono ? 'font-mono text-sm' : 'font-medium'}`}
        />
      </div>
      {hint ? (
        <span id={hintId} className={`text-[13px] leading-[18px] ${FAINT}`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** An on/off switch, 44 px wide; on a phone its row makes the target taller. */
export function Toggle({
  on,
  onChange,
  label,
  disabled = false,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors duration-150 before:absolute before:-inset-[9px] before:content-[''] disabled:opacity-50 ${
        on ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-slate-300 dark:bg-white/20'
      } ${FOCUS}`}
    >
      <span
        aria-hidden
        className={`absolute top-[3px] size-5 rounded-full bg-white shadow transition-[left] duration-150 motion-reduce:transition-none ${
          on ? 'left-[21px]' : 'left-[3px]'
        }`}
      />
    </button>
  );
}

/** A status pill: waiting (a dashed ring) or done (a green dot). Announced as it changes. */
export function StatusPill({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span
      role="status"
      className={`inline-flex h-[30px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold ${
        ok
          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800'
          : 'text-slate-600 border border-dashed border-slate-400 dark:text-slate-300 dark:border-white/25'
      }`}
    >
      {ok ? (
        <span
          aria-hidden
          className="size-2 rounded-full bg-emerald-600 shadow-[0_0_0_4px_rgba(16,185,129,0.22)] dark:bg-emerald-400"
        />
      ) : (
        <span
          aria-hidden
          className="relative size-2 rounded-full bg-slate-400 motion-safe:animate-pulse dark:bg-slate-500"
        />
      )}
      <span className="text-optical-centre">{children}</span>
    </span>
  );
}

/** A command or address to copy in one press. `dark` is the terminal's. */
export function CopyField({
  text,
  label,
  dark = false,
  onCopied,
}: {
  text: string;
  label: string;
  dark?: boolean;
  onCopied?: () => void;
}) {
  const { copied, flash } = useCopiedFlash();
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      flash();
      onCopied?.();
    } catch {
      setFailed(true);
    }
  };
  return (
    <div
      className={`flex h-12 min-w-0 items-center gap-2 rounded-xl pl-3.5 pr-1.5 ring-1 ${
        dark
          ? 'bg-[#0b1220] text-slate-100 ring-[#243046]'
          : 'bg-slate-100 text-slate-950 ring-slate-200 dark:bg-white/[0.06] dark:text-slate-50 dark:ring-white/10'
      }`}
    >
      <code className="min-w-0 flex-1 select-all truncate font-mono text-[13px]">{text}</code>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? `${label}: copied` : label}
        className={`relative inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold sm:h-8 ${
          dark
            ? 'bg-[#1b263a] text-slate-100 hover:bg-[#24324b]'
            : 'bg-white text-slate-950 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-50 dark:ring-white/15 dark:hover:bg-white/15'
        } ${FOCUS}`}
      >
        {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        <span className="text-optical-centre">
          {copied ? 'Copied' : failed ? 'Select' : 'Copy'}
        </span>
      </button>
    </div>
  );
}
