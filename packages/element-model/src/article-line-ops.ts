// One line of an article's writing as draw operations, for the estimates that lay it out without its editor
// (livedocuments/docs/specs/007-editor/article-pages.md "Everywhere a page goes"): each stretch in its run's
// formatting (weight, slant, colour, link, underline, strikethrough, highlight, inline code, raised and lowered), as
// app/article-pages.css draws it, the line set from its start in the direction it reads. Pure.
import type { ArticleDrawOp } from './article-draw-ops';

/** A stretch of a line in one formatting (`Segment` in @liveworkspace/article/article-lines). */
export type ArticleLineSegment = {
  text: string;
  b: boolean;
  i: boolean;
  u?: true;
  s?: true;
  color?: string;
  link?: true;
  hl?: string;
  code?: true;
  rise?: 'sup' | 'sub' | 'ref';
};

/** The type a line is set in: its size, its weight (400 for text, whose bold runs are 700), its face and code's. */
export type ArticleLineType = { px: number; weight: string; family: string; mono: string };

/** How a line is set: its type, colours and place, and a stretch's width in px. */
export type ArticleLineLook = ArticleLineType & {
  x: number;
  // The alphabetic baseline.
  y: number;
  anchor: 'start' | 'middle' | 'end';
  // Reads right to left.
  rtl: boolean;
  color: string;
  accent: string;
  codeFill: string;
  // Struck through whole (a done to-do).
  strike?: boolean;
  widthOf: (s: ArticleLineSegment) => number;
};

// Each raised or lowered stretch's size, and how far its baseline goes up, as shares of the line's type.
const RISE = {
  sup: { size: 0.75, up: 0.375 },
  sub: { size: 0.75, up: -0.19 },
  ref: { size: 0.68, up: 0.33 },
} as const;
const CODE_SIZE = 0.88;

/** A stretch's size in px: a raised or lowered one and code are set smaller than their line. */
export const articleSegmentSize = (s: Omit<ArticleLineSegment, 'text'>, px: number) =>
  px * (s.rise ? RISE[s.rise].size : 1) * (s.code ? CODE_SIZE : 1);
const weightOf = (s: Omit<ArticleLineSegment, 'text'>, weight: string) =>
  s.rise === 'ref' ? '600' : s.b ? (weight === '400' ? '700' : weight) : '400';

/** A stretch's CSS font shorthand, what a browser measures it in. */
export function articleSegmentFont(
  s: Omit<ArticleLineSegment, 'text'>,
  type: ArticleLineType,
): string {
  const face = s.code ? type.mono : type.family;
  return `${s.i ? 'italic ' : ''}${weightOf(s, type.weight)} ${articleSegmentSize(s, type.px)}px ${face}`;
}

/** The line's operations: its highlights and code tints, then its words. */
export function articleLineOps(
  segments: readonly ArticleLineSegment[],
  look: ArticleLineLook,
): ArticleDrawOp[] {
  const { px, x, y } = look;
  const ops: ArticleDrawOp[] = [];
  if (segments.some((s) => s.hl || s.code)) {
    const widths = segments.map(look.widthOf);
    const total = widths.reduce((sum, w) => sum + w, 0);
    let left = look.anchor === 'end' ? x - total : look.anchor === 'middle' ? x - total / 2 : x;
    if (look.rtl) left += total;
    segments.forEach((s, k) => {
      const w = widths[k]!;
      const at = look.rtl ? left - w : left;
      left += look.rtl ? -w : w;
      const fill = s.hl ?? (s.code ? look.codeFill : undefined);
      if (fill)
        ops.push({ k: 'rect', x: at, y: y - px * 0.95, w, h: px * 1.25, fill, r: s.code ? 4 : 2 });
    });
  }
  const runs = segments.map((s) => {
    const color = s.color ?? (s.link ? look.accent : look.color);
    const size = articleSegmentSize(s, px);
    return {
      text: s.text,
      weight: weightOf(s, look.weight),
      style: s.i ? 'italic' : 'normal',
      ...(color === look.color ? {} : { color }),
      ...(s.u ? { underline: true as const } : {}),
      ...(s.s || look.strike ? { strike: true as const } : {}),
      ...(s.code ? { family: look.mono } : {}),
      ...(size === px ? {} : { size }),
      ...(s.rise ? { rise: px * RISE[s.rise].up } : {}),
    };
  });
  const base = {
    k: 'text' as const,
    x,
    y,
    text: segments.map((s) => s.text).join(''),
    family: look.family,
    size: px,
    weight: '400',
    style: 'normal',
    color: look.color,
    anchor: look.anchor,
    ...(look.rtl ? { rtl: true as const } : {}),
  };
  const only = runs.length === 1 ? runs[0] : undefined;
  if (runs.length === 0) ops.push(base);
  else if (only) {
    const { rise, text: _text, ...set } = only;
    ops.push({ ...base, ...set, y: y - (rise ?? 0) });
  } else ops.push({ ...base, runs });
  return ops;
}
