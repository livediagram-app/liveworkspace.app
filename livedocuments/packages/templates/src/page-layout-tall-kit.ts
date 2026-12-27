// The tall-page parts the rebuilt infographic layouts share (docs/specs/007-editor/pages-mode.md "Layouts", Intro and
// Agenda; Work Tracker 1739, 1740): which shape the page is, type in units of its short side, tracked kickers, a header
// line, display type held to the top of its box, a quiet lead and a row of labelled facts. Colours are the theme's: the
// quieter ink is the theme's own at MUTED_INK and the hairlines a neutral sliver (slide-layout-kit.ts).
import { fitWords, textWordsWidth, type Element, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentShape, hairline, muted, onAccent, slideType, tinted } from './slide-layout-kit';

// A page is tall once it is this many times taller than wide; wide is the kit's own (Kit.wide); square between.
const TALL_RATIO = 1.15;
export type PageShape = 'wide' | 'square' | 'tall';
export const shapeOf = (k: Kit): PageShape =>
  k.wide ? 'wide' : k.box.height > k.box.width * TALL_RATIO ? 'tall' : 'square';

/** Type `units` of the page's short side tall (large text scaled). */
export const type = (k: Kit, units: number) => slideType(k, units);
/** The same, in bold. */
export const bold = (k: Kit, units: number) => ({ ...slideType(k, units), textBold: true });

/** A line of tracked capitals in the quieter ink: an eyebrow, a header's fact, a list's name. */
export function kicker(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  right = false,
): Element {
  return muted(
    k.text(x, y, w, k.u * 4.5, label, {
      ...bold(k, 2.3),
      textCase: 'upper',
      letterSpacing: 0.12,
      textAlignY: 'middle',
      ...(right ? { textAlignX: 'right' as const } : {}),
    }),
  );
}

/** Who and what on the left, a second fact on the right, over a full-width hairline. */
export function header(k: Kit, left: string, right: string): Element[] {
  const { width: W } = k.box;
  // The left-hand fact takes the line up to the right-hand one's words (a year, "Fact 3 of 5"), less a gap, and never
  // less than it had (Work Tracker 1742): "Greenfield Schools · Attendance review" beside "2026" holds one line. The
  // right one keeps its half of the line, so longer words written into it still fit at its size.
  const r = kicker(k, W * 0.5, 0, W * 0.5, right, true) as TextElement;
  const rw = Math.min(W * 0.5, Math.ceil(textWordsWidth({ ...r, width: W }) + k.u * 2));
  const lw = Math.max(W * 0.62, W - rw - k.u * 4);
  return [kicker(k, 0, 0, lw, left), r, hairline(k, 0, k.u * 6.5, W)];
}

/** Display type held to the top of its box, so longer words wrap and then shrink rather than spill, and
 *  stepped down where the page's column is too narrow for it (fitWords). */
export function display(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units: number,
) {
  return fitWords(k.text(x, y, w, h, label, { ...bold(k, units), textAlignY: 'top' }), k);
}

/** The lead under a title, in the quieter ink. */
export function lead(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units = 3.6,
) {
  return muted(k.text(x, y, w, h, label, type(k, units)));
}

/** Labelled facts across a row over a hairline: a small quiet label over its value in bold, each. */
export function facts(
  k: Kit,
  x: number,
  y: number,
  w: number,
  rows: readonly (readonly [string, string])[],
  units = 3.1,
): Element[] {
  const { u } = k;
  const gap = u * 4;
  const cw = (w - gap * (rows.length - 1)) / rows.length;
  return [
    hairline(k, x, y - u * 4, w),
    ...rows.flatMap(([label, value], i) => [
      muted(k.text(x + i * (cw + gap), y, cw, u * 4, label, type(k, 2.4))),
      k.text(x + i * (cw + gap), y + u * 4.5, cw, u * 5.5, value, bold(k, units)),
    ]),
  ];
}

/** A round photo frame `d` across. */
export const roundPhoto = (k: Kit, x: number, y: number, d: number): Element => ({
  ...k.image(x, y, d, d),
  borderRadius: 'full',
});

/** How a date tile is drawn: solid in the accent with near-white words (the date that matters), or tinted in the Soft
 *  colour in the theme's ink. */
export type DateTileTone = 'accent' | 'tint';

/** A date tile `d` wide at (x, y) (Work Tracker 1743, 1746): a rounded tile a little taller than wide, a short line over
 *  the date set large over its month (SAT, 21, JUNE), each centred. Event and Key Dates set their dates in it. */
export function dateTile(
  k: Kit,
  x: number,
  y: number,
  d: number,
  [over, date, under]: readonly [string, string, string],
  tone: DateTileTone = 'accent',
): Element[] {
  const h = d * 1.12;
  const ink = <E extends Element>(el: E): E => (tone === 'accent' ? onAccent(el) : el);
  const small = { ...bold(k, d / k.u / 6.2), textAlignX: 'center' as const, letterSpacing: 0.1 };
  const tile =
    tone === 'accent'
      ? accentShape(k, 'square', x, y, d, h, { borderRadius: 'md', strokeWidth: 'none' })
      : tinted(k, 'square', x, y, d, h, { borderRadius: 'md' });
  return [
    tile,
    ink(k.text(x, y + h * 0.08, d, h * 0.2, over, { ...small, textAlignY: 'middle' })),
    ink(
      k.text(x, y + h * 0.25, d, h * 0.5, date, {
        ...bold(k, d / k.u / 2.3),
        textAlignX: 'center',
        textAlignY: 'middle',
      }),
    ),
    ink(k.text(x, y + h * 0.72, d, h * 0.2, under, { ...small, textAlignY: 'middle' })),
  ];
}
