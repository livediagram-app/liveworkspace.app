'use client';
// The Design panel's field kit (docs/specs/004-interface-design/site-editor.md "Right panel"): a field's label sits
// inside its control, at its leading edge (InsideLabel), never in a row above it (Thomas, 2026-12-29: "labels inside
// controls, never duplicated above"); a slider keeps its label row, where its step is read out. A setting overridden
// at the shown breakpoint shows its dot and its own Reset to Desktop in a row over the control.
import { useId, useState, type ReactNode } from 'react';
import { Switch, Tooltip } from '@livesites/ui';
import { AnimatedHeightBox } from '@liveworkspace/workbench/components/primitives/AnimatedHeightBox';
import { ChevronIcon } from '@liveworkspace/workbench/components/primitives/ChevronIcon';
import {
  PALETTE_ROLES,
  PALETTE_ROLE_LABELS,
  type ColourRef,
  type NodeProps,
  type PaletteRole,
} from '@livesites/design/site';
import { SwatchChip } from '@liveworkspace/workbench/components/colour/ColourSwatch';
import { colourName, noColour } from '@liveworkspace/workbench/components/colour/colour-options';
import { ColourPopover } from '@/components/colour/ColourPopover';
import { PAGE_COLOUR_GROUPS } from '@/components/canvas/page-background-custom';
import { useSiteColours } from '@/hooks/ui/useSiteColours';
import type { PropEditor } from '../SiteDesignPanel';

/** A typed field's look: 32px tall, the panel's one input. */
export const INPUT =
  'h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none transition-colors duration-micro placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-600 dark:focus:border-brand-400';

/** A control's own label, inside it at its leading edge: quieter than what it is set to, the same in every control.
 *  Leading labels share one width, so the values of a group's controls start on one line. */
export function InsideLabel({
  children,
  htmlFor,
  lead = true,
}: {
  children: ReactNode;
  htmlFor?: string;
  /** Before the value on its row (one width for all), rather than a caption over it. */
  lead?: boolean;
}) {
  const Tag = htmlFor ? 'label' : 'span';
  return (
    <Tag
      htmlFor={htmlFor}
      data-inside-label
      className={`shrink-0 text-xs text-slate-500 dark:text-slate-400 ${lead ? 'w-16 truncate' : ''}`}
    >
      {children}
    </Tag>
  );
}

/** INPUT's look on a box that holds an InsideLabel and its input, ringed while the input inside has focus. */
export const INSIDE_BOX =
  'flex w-full min-w-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 transition-colors duration-micro hover:border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 dark:focus-within:border-brand-400';

/** The input inside an INSIDE_BOX: no box of its own. */
export const INSIDE_INPUT =
  'min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-400';

/** What a field is set to, for its label row: a name, then a quieter detail ("XL", "32px"). */
export type Readout = { name: string; detail?: string };

export function Field({
  label,
  k,
  editor,
  readout,
  labelFor,
  inside = false,
  children,
}: {
  label: string;
  /** The setting (or settings) the field shows, for its own-setting dot and Reset to Desktop. */
  k?: keyof NodeProps | (keyof NodeProps)[];
  editor?: PropEditor;
  readout?: Readout | null;
  /** The control the label names, when it is a single input. */
  labelFor?: string;
  /** The control carries its label inside it (InsideLabel): no label row, only the dot and Reset while overridden. */
  inside?: boolean;
  children: ReactNode;
}) {
  const keys = k === undefined ? [] : Array.isArray(k) ? k : [k];
  const own = !!editor && editor.bp !== 'desktop' && keys.some((x) => editor.overridden.has(x));
  const Label = labelFor ? 'label' : 'span';
  if (inside && !own)
    return (
      <div className="mb-3 last:mb-0" data-field={label}>
        {children}
      </div>
    );
  return (
    <div className={`${inside ? 'mb-3' : 'mb-4'} last:mb-0`} data-field={label}>
      <div className="mb-1.5 flex min-h-5 items-center gap-1.5">
        <Label
          htmlFor={labelFor}
          className={inside ? 'sr-only' : 'text-xs font-medium text-slate-600 dark:text-slate-300'}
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
  inside,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; picture: ReactNode; caption?: boolean }[];
  onChange: (v: T) => void;
  columns?: number;
  /** Tiles with room for a picture over a caption, rather than a 32px glyph row. */
  tall?: boolean;
  /** Its label inside it: before a row of glyphs, over a grid of tiles. */
  inside?: string;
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
  const grid = (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`grid min-w-0 flex-1 gap-1 ${inside ? '' : 'rounded-lg bg-slate-100 p-0.5 dark:bg-slate-950'}`}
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
            {o.caption && tall ? (
              // A fixed two-line box, centred, so a name that wraps ("Fade Down") keeps every tile one height.
              <span data-tile-caption className="flex h-6 w-full items-center justify-center px-1">
                <span className="line-clamp-2 break-words text-center text-[11px] font-medium leading-3">
                  {o.label}
                </span>
              </span>
            ) : o.caption ? (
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
  if (!inside) return grid;
  // Glyphs leave room for the label before them; named tiles take the whole width, the label over them.
  const over = tall || options.some((o) => o.caption);
  return (
    <div
      data-inside-choice
      className={`flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-950 ${
        over ? 'flex-col items-stretch gap-1' : 'items-center gap-2'
      }`}
    >
      <span className={over ? 'px-2 pt-1' : 'flex pl-2'}>
        <InsideLabel lead={!over}>{inside}</InsideLabel>
      </span>
      {grid}
    </div>
  );
}

const AUTO = 'auto';
const TOKEN = 'token:';

/** A colour field (colour-picker.md "Skins", Row): the colour in force full width, opening the one colour picker
 *  beside the panel. Auto leads; the site's palette roles are its Theme Palette, picked as roles so they follow the
 *  Theme; then the standard colours and Custom colours (any colour, its hex, the eyedropper). */
export function ColourField({
  value,
  onChange,
  editor,
  label,
  autoLabel = 'Auto',
  inside,
}: {
  value: ColourRef | undefined;
  onChange: (v: ColourRef | undefined) => void;
  editor: PropEditor;
  label: string;
  /** What no colour is called: Auto, or None for a colour that is there only when chosen (an overlay). */
  autoLabel?: string;
  /** Its label inside it, before the colour. */
  inside?: string;
}) {
  const palette = editor.site.theme.palette;
  const yours = useSiteColours();
  const [open, setOpen] = useState(false);
  // In state (a callback ref) so the popover can anchor to it during render.
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const theme = PALETTE_ROLES.map((role) => ({
    id: `${TOKEN}${role}`,
    colour: palette[role],
    label: PALETTE_ROLE_LABELS[role],
  }));
  const id = !value ? AUTO : 'token' in value ? `${TOKEN}${value.token}` : value.hex.toLowerCase();
  const chip = !value ? null : 'token' in value ? palette[value.token] : value.hex;
  const name = value ? swatchReadout(value).name : autoLabel;
  return (
    <>
      <button
        ref={setTrigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${name}`}
        onClick={() => setOpen(!open)}
        className={`${INPUT} flex cursor-pointer items-center gap-2 text-left`}
      >
        {inside ? <InsideLabel>{inside}</InsideLabel> : null}
        <SwatchChip colour={chip ?? 'transparent'} none={!chip} small />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <ChevronIcon open={open} className="text-slate-400" />
      </button>
      {open && trigger ? (
        <ColourPopover
          anchor={trigger}
          label={label}
          value={id}
          leading={[noColour(AUTO, autoLabel)]}
          theme={theme}
          standard={PAGE_COLOUR_GROUPS}
          yours={yours}
          onClose={() => setOpen(false)}
          onPick={(picked) => {
            onChange(
              picked === AUTO
                ? undefined
                : picked.startsWith(TOKEN)
                  ? { token: picked.slice(TOKEN.length) as PaletteRole }
                  : { hex: picked.toLowerCase() },
            );
            setOpen(false);
            trigger.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** The name a colour field shows in its label row: Auto, a palette role's name, or a custom colour's. */
export function swatchReadout(value: ColourRef | undefined): Readout {
  if (!value) return { name: 'Auto' };
  return { name: 'token' in value ? PALETTE_ROLE_LABELS[value.token] : colourName(value.hex) };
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
