// How each kind of change is drawn (docs/specs/013-workspace/compare-versions.md "How a change is drawn"; blueprint
// CV22): its colour on a light paper and on a dark one (picked by the paper the tab is drawn on, never the app's
// theme), its badge glyph, its word, and the list badge's classes on the app's own chrome. Every kind differs in glyph
// and in lightness as well as hue, so colour is never the only signal. Each shade passes 4.5:1 against its paper.
import type { MarkKind } from './compare-model';

type MarkStyle = {
  // The mark's colour on a light paper and on a dark one.
  light: string;
  dark: string;
  // The kind in words: the badge's accessible name and the legend's.
  word: string;
  // The glyph's paths in a 12 by 12 box: stroked, and `fill` filled.
  glyph: { stroke?: string; fill?: string };
  // The list badge on the app's chrome, light and dark.
  badge: string;
};

export const MARK_STYLES: Record<MarkKind, MarkStyle> = {
  added: {
    light: '#15803d',
    dark: '#4ade80',
    word: 'Added',
    glyph: { stroke: 'M6 2.5v7M2.5 6h7' },
    badge: 'bg-green-700 text-white dark:bg-green-400 dark:text-slate-950',
  },
  removed: {
    light: '#991b1b',
    dark: '#f87171',
    word: 'Removed',
    glyph: { stroke: 'M2.5 6h7' },
    badge: 'bg-red-800 text-white dark:bg-red-400 dark:text-slate-950',
  },
  moved: {
    light: '#1d4ed8',
    dark: '#93c5fd',
    word: 'Moved',
    glyph: { stroke: 'M3 9l6-6M4.5 3H9v4.5' },
    badge: 'bg-blue-700 text-white dark:bg-blue-300 dark:text-slate-950',
  },
  resized: {
    light: '#92400e',
    dark: '#fcd34d',
    word: 'Resized',
    glyph: { stroke: 'M3 9l6-6M3 5.5V9h3.5M9 6.5V3H5.5' },
    badge: 'bg-amber-800 text-white dark:bg-amber-300 dark:text-slate-950',
  },
  relabelled: {
    light: '#6d28d9',
    dark: '#c4b5fd',
    word: 'Relabelled',
    glyph: { stroke: 'M3 3h6M6 3v6.5' },
    badge: 'bg-violet-700 text-white dark:bg-violet-300 dark:text-slate-950',
  },
  restyled: {
    light: '#be185d',
    dark: '#f9a8d4',
    word: 'Restyled',
    glyph: { stroke: 'M6 2a4 4 0 1 0 0 8a4 4 0 1 0 0-8', fill: 'M6 2a4 4 0 0 1 0 8z' },
    badge: 'bg-pink-700 text-white dark:bg-pink-300 dark:text-slate-950',
  },
  changed: {
    light: '#334155',
    dark: '#cbd5e1',
    word: 'Changed',
    glyph: { fill: 'M6 4a2 2 0 1 0 0 4a2 2 0 1 0 0-4' },
    badge: 'bg-slate-700 text-white dark:bg-slate-300 dark:text-slate-950',
  },
};

/** A kind's colour on this paper. */
export function markColour(kind: MarkKind, surface: 'light' | 'dark'): string {
  return MARK_STYLES[kind][surface];
}

// How far a ring sits outside its element, in the tab's units (CV, "Constants").
export const COMPARE_PAD_PX = 8;
// A badge's disc, and the step between two badges, in screen pixels.
export const BADGE_RADIUS_PX = 9;
export const BADGE_STEP_PX = 21;
