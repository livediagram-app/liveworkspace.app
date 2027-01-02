'use client';

// The one control for a link shown to copy (liveworkspace/docs/specs/022-interface-design/action-parity.md "A link
// shown to copy", Work Tracker 1623): the link read-only in a monospaced field, selected whole when focused, with Copy
// Link inside the field's end. A press copies it and the button turns into Copied with a check for a moment, said to a
// screen reader too. With no clipboard the field is selected, to copy by hand. `compact` keeps the glyph alone (with
// its tooltip) where the field is narrow, as a share pass is. `stacked` is the button filled and the field's width, under
// it, for a card whose one job is the link (a space's Invite Link). A host that copies for itself (the Share dialog, which
// toasts a refusal) hands `copied` and `onCopy`; otherwise the field copies, and `onCopied` hears each copy.
import { forwardRef, useId, useRef } from 'react';
import { CheckIcon, CopyIcon } from './icons/actions';
import { Button } from './Button';
import { Tooltip } from './Tooltip';
import { useCopiedFlash } from './useCopiedFlash';

/** How long Copied shows before the button reads Copy Link again. */
export const COPY_LINK_FLASH_MS = 1800;

export type CopyLinkFieldProps = {
  /** The link. */
  value: string;
  /** The field's accessible name ("Roadmap link"), never printed. */
  linkLabel: string;
  /** Said to a screen reader once copied; "Link copied" when absent. */
  copiedMessage?: string;
  /** Hears each copy that landed (telemetry). */
  onCopied?: () => void;
  /** The host copies: whether it shows Copied, and the press. */
  copied?: boolean;
  onCopy?: () => void;
  /** The glyph alone, its name `copyLabel` (default "Copy Link"), for a narrow field. */
  compact?: boolean;
  copyLabel?: string;
  /** The button filled, the field's width, under it. */
  stacked?: boolean;
  disabled?: boolean;
  /** `sm` for a dense row (a share pass), `md` otherwise. */
  size?: 'sm' | 'md';
  className?: string;
};

const FIELD: Record<'sm' | 'md', string> = {
  sm: 'h-8 rounded-lg text-[11px]',
  md: 'h-10 rounded-lg text-xs',
};

const BUTTON =
  'absolute right-1 top-1/2 inline-flex -translate-y-1/2 cursor-pointer items-center justify-center gap-1.5 rounded-md font-medium transition duration-micro focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-default disabled:opacity-50';

export const CopyLinkField = forwardRef<HTMLButtonElement, CopyLinkFieldProps>(
  function CopyLinkField(
    {
      value,
      linkLabel,
      copiedMessage = 'Link copied',
      onCopied,
      copied: hostCopied,
      onCopy,
      compact = false,
      copyLabel = 'Copy Link',
      stacked = false,
      disabled = false,
      size = 'md',
      className = '',
    },
    ref,
  ) {
    const fieldId = useId();
    const whatId = useId();
    const field = useRef<HTMLInputElement>(null);
    const own = useCopiedFlash(COPY_LINK_FLASH_MS);
    const copied = onCopy ? !!hostCopied : own.copied !== null;
    async function copy() {
      if (onCopy) {
        onCopy();
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        own.flash();
        onCopied?.();
      } catch {
        // No clipboard (an insecure context, a refused permission): the link is selected to copy by hand.
        field.current?.focus();
        field.current?.select();
      }
    }
    const name = copied ? 'Copied' : compact ? copyLabel : 'Copy Link';
    const tone = copied
      ? 'text-emerald-700 dark:text-emerald-300'
      : 'text-slate-600 hover:bg-slate-200/70 hover:text-brand-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-brand-200';
    const button = stacked ? (
      <Button
        ref={ref}
        disabled={disabled}
        onClick={() => void copy()}
        aria-describedby={whatId}
        data-copy-link=""
        data-copied={copied ? '' : undefined}
        className={`h-9 w-full max-sm:h-11 ${
          copied
            ? 'bg-emerald-700! hover:bg-emerald-800! dark:bg-emerald-700! dark:hover:bg-emerald-800!'
            : ''
        }`}
      >
        <span aria-hidden className="flex">
          {copied ? <CheckIcon size={14} /> : <CopyIcon />}
        </span>
        {name}
      </Button>
    ) : (
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        onClick={() => void copy()}
        // Compact, the glyph alone: its name is the button's; otherwise its words are.
        aria-label={compact ? name : undefined}
        // Which link it copies, for a dialog with two (a form's link and its pre-filled one).
        aria-describedby={compact ? undefined : whatId}
        data-copy-link=""
        data-copied={copied ? '' : undefined}
        className={`${BUTTON} ${tone} ${
          compact ? 'size-7' : size === 'sm' ? 'h-6 px-2 text-[11px]' : 'h-8 px-2.5 text-[12px]'
        }`}
      >
        <span aria-hidden className="flex">
          {copied ? <CheckIcon size={14} /> : <CopyIcon />}
        </span>
        {compact ? null : name}
      </button>
    );
    return (
      <div
        className={`relative flex min-w-0 ${stacked ? 'flex-col gap-3' : 'items-center'} ${className}`}
        data-copy-link-field=""
      >
        <input
          ref={field}
          id={fieldId}
          readOnly
          aria-label={linkLabel}
          value={value}
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          className={`${FIELD[size]} w-full min-w-0 truncate border border-slate-200 bg-slate-50 pl-3 font-mono text-slate-800 outline-none transition duration-micro focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 ${
            stacked ? 'pr-3' : compact ? 'pr-10' : size === 'sm' ? 'pr-24' : 'pr-28'
          }`}
        />
        {/* With its words showing, the tooltip stays quiet (it would only repeat them). */}
        {stacked ? button : <Tooltip label={name}>{button}</Tooltip>}
        <span id={whatId} hidden>
          {linkLabel}
        </span>
        {/* A host that copies for itself says so itself (the Share dialog's own status). */}
        {onCopy ? null : (
          <span role="status" className="sr-only">
            {copied ? copiedMessage : ''}
          </span>
        )}
      </div>
    );
  },
);
