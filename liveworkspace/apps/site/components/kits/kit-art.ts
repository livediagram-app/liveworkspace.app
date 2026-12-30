// Each kit's picture, as data (liveworkspace/docs/specs/010-site/site.md "Start a Project", "The kits' pictures"):
// its hue, which washes the picture and draws its motif; its motif, the one thing that says what the project is; how
// its pieces are laid out; and which piece stands in front. No two kits share a hue or a motif, and kits side by side
// in the gallery never share a layout, so no two cards look alike even at a phone's thumbnail size. Typed by every
// kit's id, so a new kit cannot build without its picture.

import type { KitId } from '@liveworkspace/index-client';
import type { Motif } from './kit-art-motifs';

// The hues, each its Tailwind steps 50 to 700, written out so the picture sets them as its own variables.
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700] as const;
export const HUES = {
  red: ['#fef2f2', '#fee2e2', '#fecaca', '#fca5a5', '#f87171', '#ef4444', '#dc2626', '#b91c1c'],
  orange: ['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c', '#c2410c'],
  yellow: ['#fefce8', '#fef9c3', '#fef08a', '#fde047', '#facc15', '#eab308', '#ca8a04', '#a16207'],
  lime: ['#f7fee7', '#ecfccb', '#d9f99d', '#bef264', '#a3e635', '#84cc16', '#65a30d', '#4d7c0f'],
  emerald: ['#ecfdf5', '#d1fae5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#047857'],
  cyan: ['#ecfeff', '#cffafe', '#a5f3fc', '#67e8f9', '#22d3ee', '#06b6d4', '#0891b2', '#0e7490'],
  sky: ['#f0f9ff', '#e0f2fe', '#bae6fd', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#0369a1'],
  blue: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8'],
  indigo: ['#eef2ff', '#e0e7ff', '#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca'],
  violet: ['#f5f3ff', '#ede9fe', '#ddd6fe', '#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed', '#6d28d9'],
  fuchsia: ['#fdf4ff', '#fae8ff', '#f5d0fe', '#f0abfc', '#e879f9', '#d946ef', '#c026d3', '#a21caf'],
  rose: ['#fff1f2', '#ffe4e6', '#fecdd3', '#fda4af', '#fb7185', '#f43f5e', '#e11d48', '#be123c'],
} as const satisfies Record<string, readonly string[]>;
export type Hue = keyof typeof HUES;

/** The hue's steps as the picture's own variables, `--k50` to `--k700`, which kit-art.css turns for dark. */
export function hueVars(hue: Hue): Record<string, string> {
  return Object.fromEntries(STEPS.map((s, i) => [`--k${s}`, HUES[hue][i]!]));
}

// ---- Layouts ---------------------------------------------------------------------------------------------------

// The picture's canvas, in SVG units: the shape of a card three across, its height always the picture's 144 pixels and
// cut evenly at its sides where the frame is narrower (two across, about 288; Set It Up's, 240). So a medallion sits
// whole inside the middle 240 (SAFE), and pieces at the edges may be cut, as a collage's are.
export const CANVAS = { w: 360, h: 144 } as const;
export const SAFE = { from: 60, to: 300 } as const;

/** Where a piece sits: its centre, its size (the side of a square of the same area) and its turn, in degrees. */
export type Slot = { x: number; y: number; s: number; r: number };
/** A layout: its slots for four pieces and for five, back to front (the last is the front piece), and the motif's
 *  medallion, its centre and radius. A kit of fewer pieces takes the four's first slots, its front piece last. */
export type Layout = {
  four: readonly Slot[];
  five: readonly Slot[];
  medal: { x: number; y: number; r: number };
};

const slot = (x: number, y: number, s: number, r = 0): Slot => ({ x, y, s, r });

export const LAYOUTS = {
  // Fanned up from the foot, like a hand of cards, the medallion in the free corner.
  fan: {
    four: [
      slot(98, 98, 78, -14),
      slot(262, 98, 78, 14),
      slot(146, 84, 84, -5),
      slot(214, 84, 84, 5),
    ],
    five: [
      slot(70, 104, 74, -16),
      slot(290, 104, 74, 16),
      slot(122, 88, 78, -8),
      slot(238, 88, 78, 8),
      slot(180, 80, 86, 0),
    ],
    medal: { x: 262, y: 34, r: 28 },
  },
  // A cascade down from the top left, each piece a step lower, the medallion under the first.
  cascade: {
    four: [
      slot(92, 50, 78, -4),
      slot(152, 72, 78, -2),
      slot(212, 94, 78, 0),
      slot(272, 112, 82, 2),
    ],
    five: [
      slot(76, 46, 72, -4),
      slot(130, 64, 72, -3),
      slot(184, 82, 74, -2),
      slot(238, 100, 76, 0),
      slot(290, 114, 80, 2),
    ],
    medal: { x: 100, y: 104, r: 28 },
  },
  // Pinned up on a board at angles, the medallion stuck in the middle of them.
  scatter: {
    four: [
      slot(82, 52, 76, -9),
      slot(278, 50, 76, 8),
      slot(118, 112, 74, 5),
      slot(244, 112, 74, -6),
    ],
    five: [
      slot(70, 50, 70, -9),
      slot(290, 48, 70, 8),
      slot(110, 112, 70, 5),
      slot(250, 112, 70, -6),
      slot(180, 126, 66, 2),
    ],
    medal: { x: 180, y: 64, r: 33 },
  },
  // One piece large in the spotlight, the others smaller behind it on either side.
  spotlight: {
    four: [
      slot(76, 70, 70, -8),
      slot(284, 70, 70, 8),
      slot(256, 118, 64, 4),
      slot(180, 90, 104, 0),
    ],
    five: [
      slot(64, 64, 66, -8),
      slot(296, 64, 66, 8),
      slot(104, 116, 62, -4),
      slot(256, 116, 62, 4),
      slot(180, 90, 100, 0),
    ],
    medal: { x: 118, y: 40, r: 28 },
  },
  // The medallion large on the left, the pieces gathered on the right.
  hero: {
    four: [
      slot(184, 50, 70, -4),
      slot(274, 46, 70, 5),
      slot(196, 112, 70, 3),
      slot(288, 110, 70, -4),
    ],
    five: [
      slot(186, 46, 62, -4),
      slot(252, 40, 62, 3),
      slot(316, 50, 62, 6),
      slot(212, 110, 64, 2),
      slot(286, 112, 64, -3),
    ],
    medal: { x: 110, y: 72, r: 40 },
  },
  // Side by side in a row, alternately raised, the medallion over the middle.
  row: {
    four: [slot(84, 76, 72), slot(148, 94, 72), slot(212, 76, 72), slot(276, 94, 72)],
    five: [
      slot(60, 72, 66),
      slot(120, 92, 66),
      slot(180, 72, 66),
      slot(240, 92, 66),
      slot(300, 72, 66),
    ],
    medal: { x: 180, y: 116, r: 28 },
  },
} as const satisfies Record<string, Layout>;
export type LayoutId = keyof typeof LAYOUTS;

// ---- The kits --------------------------------------------------------------------------------------------------

/** A kit's picture: its hue, motif and layout, and the slot (part) of the piece in front. */
export type KitArt = { hue: Hue; motif: Motif; layout: LayoutId; lead: string };

// Laid out so that kits beside or above one another in the gallery's three columns never share a layout.
export const KIT_ART: Record<KitId, KitArt> = {
  'software-project': { hue: 'indigo', motif: 'code', layout: 'cascade', lead: 'architecture' },
  'product-launch': { hue: 'orange', motif: 'rocket', layout: 'fan', lead: 'site' },
  'team-workshop': { hue: 'yellow', motif: 'bulb', layout: 'scatter', lead: 'affinity' },
  'website-build': { hue: 'cyan', motif: 'globe', layout: 'spotlight', lead: 'site' },
  'business-launch': { hue: 'emerald', motif: 'shop', layout: 'hero', lead: 'site' },
  event: { hue: 'rose', motif: 'calendar', layout: 'row', lead: 'poster' },
  'freelance-portfolio': { hue: 'fuchsia', motif: 'nib', layout: 'fan', lead: 'site' },
  'job-search': { hue: 'sky', motif: 'briefcase', layout: 'cascade', lead: 'resume' },
  course: { hue: 'blue', motif: 'mortarboard', layout: 'hero', lead: 'slides' },
  'club-community': { hue: 'red', motif: 'trophy', layout: 'row', lead: 'site' },
  'study-project': { hue: 'lime', motif: 'book', layout: 'spotlight', lead: 'report' },
  hiring: { hue: 'violet', motif: 'person-plus', layout: 'scatter', lead: 'pipeline' },
};
