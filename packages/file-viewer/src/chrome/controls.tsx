'use client';

// The top bar's tools and the phone bar's buttons (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows").
import type { Ref } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { MinusIcon, PlusIcon, type Icon } from './glyphs';

export const FOCUS =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white/80';

/** A tool in the top bar: an icon with a tooltip, or, `named`, an icon and its word. */
export function Tool({
  icon: Glyph,
  label,
  named = false,
  pressed,
  expanded,
  disabled,
  onClick,
  ref,
}: {
  icon: Icon;
  label: string;
  named?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  const on = pressed || expanded;
  const button = (
    <button
      ref={ref}
      type="button"
      aria-label={named ? undefined : label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-[13px] font-medium transition-colors hover:bg-white/10 hover:text-white active:bg-white/15 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent motion-reduce:transition-none pointer-coarse:h-11 ${FOCUS} ${
        named ? 'px-3.5' : 'w-10 pointer-coarse:w-11'
      } ${on ? 'bg-white/15 text-white' : 'text-white/85'}`}
    >
      <Glyph aria-hidden />
      {named ? <span className="text-optical-line">{label}</span> : null}
    </button>
  );
  return named ? button : <Tooltip label={label}>{button}</Tooltip>;
}

export const Rule = () => <span aria-hidden className="mx-1.5 h-5 w-px shrink-0 bg-white/15" />;

/** Zoom Out, the zoom (back to fit on a press), Zoom In. */
export function ZoomTools({
  percent,
  canOut,
  canIn,
  onZoom,
  onFit,
}: {
  percent: number;
  canOut: boolean;
  canIn: boolean;
  onZoom: (dir: 1 | -1) => void;
  onFit: () => void;
}) {
  return (
    <>
      <Tool icon={MinusIcon} label="Zoom Out" disabled={!canOut} onClick={() => onZoom(-1)} />
      <Tooltip label="Fit to Screen">
        <button
          type="button"
          aria-label={`Fit to Screen, now ${percent}%`}
          onClick={onFit}
          className={`h-10 w-14 shrink-0 cursor-pointer rounded-full text-[12.5px] font-medium tabular-nums text-white/85 transition-colors hover:bg-white/10 hover:text-white motion-reduce:transition-none pointer-coarse:h-11 ${FOCUS}`}
        >
          <span className="text-optical-centre">{percent}%</span>
        </button>
      </Tooltip>
      <Tool icon={PlusIcon} label="Zoom In" disabled={!canIn} onClick={() => onZoom(1)} />
    </>
  );
}

/** One of the phone bar's buttons: its icon over its word. */
export function PhoneTool({
  icon: Glyph,
  label,
  expanded,
  onClick,
}: {
  icon: Icon;
  label: string;
  expanded?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={`flex h-[52px] w-[84px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[11.5px] font-medium text-white active:bg-white/10 ${FOCUS}`}
    >
      <Glyph size={21} aria-hidden />
      <span>{label}</span>
    </button>
  );
}

/** The one filled button of a card. */
export function MainButton({
  icon: Glyph,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-slate-900 transition-colors hover:bg-white/90 active:bg-white/80 motion-reduce:transition-none focus-visible:outline-offset-2 ${FOCUS}`}
    >
      <Glyph size={17} aria-hidden />
      <span className="text-optical-line">{label}</span>
    </button>
  );
}
