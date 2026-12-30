// The scenes' shared measures, colours and small parts (scene-chrome.tsx draws the editor from them): the stage, the
// editor's scale on it, the chrome's slate and brand classes, the floating card, an avatar and the Help and close pill.

import type { CSSProperties, ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { Glyph } from './scene-glyphs';

export const STAGE_W = 1200;
export const STAGE_H = 700;
/** The editor's own px to stage units: the editor at 1440 wide fills the 1200-unit stage. */
export const UI = STAGE_W / 1440;

// The chrome's surfaces and words, the editor's slate in each appearance.
export const PANEL = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
export const INK = 'fill-slate-800 dark:fill-slate-100';
export const SUBTLE = 'fill-slate-600 dark:fill-slate-300';
export const MUTED = 'fill-slate-500 dark:fill-slate-400';
export const FAINT = 'fill-slate-100 dark:fill-slate-800';
export const HAIRLINE = 'stroke-slate-200 dark:stroke-slate-700';
export const FIELD = 'fill-white stroke-slate-200 dark:fill-slate-950 dark:stroke-slate-700';
// The brand: a primary button is brand-700 under white words (7.3:1); a tint is brand-50, its ink brand-700.
export const BRAND = 'fill-brand-700';
export const BRAND_SOFT = 'fill-brand-50 dark:fill-brand-400/10';
export const BRAND_INK = 'fill-brand-700 dark:fill-brand-300';
export const BRAND_LINE = 'stroke-brand-600 dark:stroke-brand-400';
export const GLYPH_MUTED = 'text-slate-500 dark:text-slate-400';
export const GLYPH_INK = 'text-slate-700 dark:text-slate-200';
export const GLYPH_BRAND = 'text-brand-700 dark:text-brand-300';

/** The Pages sidebar, full height at the left; its first row is the menu card. */
export const SIDEBAR = { w: 228, row: 63 };
/** The right panel's lane, full height at the right; its first row is the corner card. */
export const LANE = { x: 950, w: STAGE_W - 950, row: 63 };
/**
 * The room between them, where Fit sets the frame: the same in every scene, as an Editor's Fit keeps the right
 * panel's lane free even while nothing is selected.
 */
export const ROOM = { x: SIDEBAR.w + 20, w: LANE.x - 20 - (SIDEBAR.w + 20), y: 92 };

/** A delay for one beat of a scene's play (app/hero-scenes/site.css). */
export const at = (seconds: number): CSSProperties => ({ '--d': `${seconds}s` }) as CSSProperties;

/** A floating card of the chrome: the editor's white card with its hairline and soft lift. */
export function Card({
  x,
  y,
  w,
  h = 43,
  r = 13,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  r?: number;
  children?: ReactNode;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={r} className={PANEL} strokeWidth={1} filter="url(#ss-lift)" />
      {children}
    </g>
  );
}

export function Avatar({
  x,
  y,
  initials,
  color,
  r = 11,
}: {
  x: number;
  y: number;
  initials: string;
  color: string;
  r?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={color} className="stroke-white dark:stroke-slate-900" strokeWidth={2} />
      <text
        y={capBandBaselineY(0, r * 0.78)}
        textAnchor="middle"
        fontSize={r * 0.78}
        fontWeight={700}
        fill="#ffffff"
      >
        {initials}
      </text>
    </g>
  );
}

/** The round close well a drawer closes through (the Publish sheet's, `HeaderCloseWell`), `d` across at (x, y). */
export function CloseWell({ x, y, d = 36 }: { x: number; y: number; d?: number }) {
  const g = 13;
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx={d / 2} cy={d / 2} r={d / 2} className={FAINT} />
      <Glyph name="x" x={d / 2 - g / 2} y={d / 2 - g / 2} size={g} className={GLYPH_INK} />
    </g>
  );
}

/** The Help and close pill every right panel, sheet and popover closes through, `w` wide at (x, y). */
export function HelpClose({
  x,
  y,
  w = 74,
  h = 36,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
}) {
  const g = 13;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={h / 2} className={FAINT} />
      <text
        x={w / 4}
        y={capBandBaselineY(h / 2, 13)}
        fontSize={13}
        fontWeight={650}
        textAnchor="middle"
        className={SUBTLE}
      >
        ?
      </text>
      <line x1={w / 2} x2={w / 2} y1={h / 2 - 8} y2={h / 2 + 8} className={HAIRLINE} />
      <Glyph name="x" x={(w * 3) / 4 - g / 2} y={h / 2 - g / 2} size={g} className={GLYPH_INK} />
    </g>
  );
}
