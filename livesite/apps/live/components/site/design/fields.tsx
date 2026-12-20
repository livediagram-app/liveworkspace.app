'use client';
// The Design panel's field kit (docs/specs/004-interface-design/site-editor.md "Right panel"): every field has one
// shape, its label on the left of a label row, what it is set to on that row's right, the control full width below.
// A setting overridden at the shown breakpoint shows its dot and its own Reset to Desktop in the label row.
import { useId, useState, type ReactNode } from 'react';
import { Switch, Tooltip } from '@livesite/ui';
import { AnimatedHeightBox } from '@liveworkspace/workbench/components/primitives/AnimatedHeightBox';
import { ChevronIcon } from '@liveworkspace/workbench/components/primitives/ChevronIcon';
import {
  PALETTE_ROLES,
  PALETTE_ROLE_LABELS,
  type ColourRef,
  type NodeProps,
} from '@livesite/design/site';
import type { PropEditor } from '../SiteDesignPanel';

/** A typed field's look: 32px tall, the panel's one input. */
export const INPUT =
  'h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none transition-colors duration-micro placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-600 dark:focus:border-brand-400';

/** What a field is set to, for its label row: a name, then a quieter detail ("XL", "32px"). */
export type Readout = { name: string; detail?: string };

export function Field({
  label,
  k,
  editor,
  readout,
  labelFor,
  children,
}: {
  label: string;
  /** The setting (or settings) the field shows, for its own-setting dot and Reset to Desktop. */
  k?: keyof NodeProps | (keyof NodeProps)[];
  editor?: PropEditor;
  readout?: Readout | null;
  /** The control the label names, when it is a single input. */
  labelFor?: string;
  children: ReactNode;
}) {
  const keys = k === undefined ? [] : Array.isArray(k) ? k : [k];
  const own = !!editor && editor.bp !== 'desktop' && keys.some((x) => editor.overridden.has(x));
  const Label = labelFor ? 'label' : 'span';
  return (
    <div className="mb-4 last:mb-0" data-field={label}>
      <div className="mb-1.5 flex min-h-5 items-center gap-1.5">
        <Label
          htmlFor={labelFor}
          className="text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          {label}
        </Label>
        {own ? (
          <span
            role="img"
            className="size-1.5 shrink-0 rounded-full bg-cyan-600 dark:bg-cyan-400"
            aria-label="Own setting here"
          />
        ) : null}
        <span className="flex-1" />
        {own ? (
          <Tooltip label="Reset to Desktop">
            <button
              type="button"
              aria-label="Reset to Desktop"
              className="-my-1 shrink-0 cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-cyan-700 outline-none transition-colors duration-micro hover:bg-cyan-50 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:text-cyan-300 dark:hover:bg-cyan-400/10"
              onClick={() => keys.forEach((x) => editor.overridden.has(x) && editor.reset(x))}
            >
              Reset
            </button>
          </Tooltip>
        ) : null}
        {readout ? (
          <span
            data-field-readout
            className="flex shrink-0 items-baseline gap-1 text-xs tabular-nums"
          >
            <span className="font-medium text-slate-800 dark:text-slate-100">{readout.name}</span>
            {readout.detail ? (
              <span className="text-slate-500 dark:text-slate-400">{readout.detail}</span>
            ) : null}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/** A yes or no setting as a switch beside its label, the whole row its target. */
export function SwitchField({
  label,
  hint,
  checked,
  onChange,
  k,
  editor,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  k?: keyof NodeProps;
  editor?: PropEditor;
}) {
  const id = useId();
  const own = !!editor && !!k && editor.bp !== 'desktop' && editor.overridden.has(k);
  return (
    <div className="mb-3 flex min-h-8 items-center gap-3 last:mb-0" data-field={label}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <label
            htmlFor={id}
            className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {label}
          </label>
          {own ? (
            <>
              <span
                role="img"
                className="size-1.5 shrink-0 rounded-full bg-cyan-600 dark:bg-cyan-400"
                aria-label="Own setting here"
              />
              <Tooltip label="Reset to Desktop">
                <button
                  type="button"
                  aria-label="Reset to Desktop"
                  className="-my-1 cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-cyan-700 outline-none hover:bg-cyan-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-cyan-300 dark:hover:bg-cyan-400/10"
                  onClick={() => editor.reset(k)}
                >
                  Reset
                </button>
              </Tooltip>
            </>
          ) : null}
        </div>
        {hint ? (
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            {hint}
          </p>
        ) : null}
      </div>
      <Switch id={id} checked={checked} onChange={onChange} />
    </div>
  );
}

/** A choice drawn as pictures (alignment glyphs, frame shapes, button looks): a radiogroup of equal tiles, the chosen
 *  one ringed, arrow keys moving the choice. Each tile is named for a screen reader and on hover. */
export function PictureChoice<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
  columns,
  tall = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; picture: ReactNode; caption?: boolean }[];
  onChange: (v: T) => void;
  columns?: number;
  /** Tiles with room for a picture over a caption, rather than a 32px glyph row. */
  tall?: boolean;
}) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    const at = options.findIndex((o) => o.value === value);
    let next: number | null = null;
    if (step !== undefined) next = (Math.max(0, at) + step + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    if (next === null) return;
    e.preventDefault();
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    onChange(options[next]!.value);
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="grid gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-950"
      style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = o.value === value;
        const tile = (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            tabIndex={on || (value === undefined && o === options[0]) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`touch-target-y relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
              tall ? 'py-2' : 'h-7'
            } ${
              on
                ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-700 dark:text-brand-100 dark:ring-white/10'
                : 'text-slate-500 hover:bg-white/60 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }`}
          >
            {o.picture}
            {o.caption ? (
              <span className="text-[11px] font-medium leading-none">{o.label}</span>
            ) : null}
          </button>
        );
        return o.caption ? (
          tile
        ) : (
          <Tooltip key={String(o.value)} label={o.label}>
            {tile}
          </Tooltip>
        );
      })}
    </div>
  );
}

/** The site's palette as one row of swatches, Auto first (a slashed circle): the chosen one ticked, each named on
 *  hover. Colours stay the site's roles, so a site keeps to its Theme. */
export function Swatches({
  value,
  onChange,
  editor,
  label,
}: {
  value: ColourRef | undefined;
  onChange: (v: ColourRef | undefined) => void;
  editor: PropEditor;
  label: string;
}) {
  const palette = editor.site.theme.palette;
  const current = value && 'token' in value ? value.token : null;
  const swatch =
    'touch-target-y relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none transition-transform duration-micro hover:scale-110 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100 dark:focus-visible:ring-offset-slate-900';
  const chosen =
    'ring-2 ring-brand-600 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-slate-900';
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center justify-between gap-1">
      <Tooltip label="Auto">
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          aria-label="Auto"
          onClick={() => onChange(undefined)}
          className={`${swatch} border border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400 ${!value ? chosen : ''}`}
        >
          <svg viewBox="0 0 28 28" className="size-full" aria-hidden>
            <line x1="7" y1="21" x2="21" y2="7" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </Tooltip>
      {PALETTE_ROLES.map((role) => (
        <Tooltip key={role} label={PALETTE_ROLE_LABELS[role]}>
          <button
            type="button"
            role="radio"
            aria-checked={current === role}
            aria-label={PALETTE_ROLE_LABELS[role]}
            onClick={() => onChange({ token: role })}
            className={`${swatch} shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)] ${current === role ? chosen : ''}`}
            style={{ background: palette[role] }}
          >
            {current === role ? <Tick on={palette[role]} /> : null}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}

/** The name a swatch row shows in its label row. */
export function swatchReadout(value: ColourRef | undefined): Readout {
  if (!value) return { name: 'Auto' };
  return { name: 'token' in value ? PALETTE_ROLE_LABELS[value.token] : 'Custom' };
}

/** A tick that reads on the swatch it sits on: dark on a light colour, white on a dark one. */
function Tick({ on }: { on: string }) {
  const hex = on.replace('#', '');
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, '$&$&') : hex.slice(0, 6), 16);
  const lum = Number.isNaN(n)
    ? 1
    : (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
      <path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke={lum > 0.6 ? '#0f172a' : '#ffffff'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Settings fewer people need, behind a closed row that unfolds them in place (progressive disclosure). */
export function MoreOptions({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="touch-target-y relative -mx-1 flex h-7 w-[calc(100%+0.5rem)] cursor-pointer items-center gap-1.5 rounded-md px-1 text-xs font-medium text-slate-600 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <ChevronIcon open={open} />
        {label}
      </button>
      <AnimatedHeightBox viewKey={open ? 'open' : 'closed'}>
        {open ? (
          <div id={id} className="pt-2">
            {children}
          </div>
        ) : null}
      </AnimatedHeightBox>
    </div>
  );
}
