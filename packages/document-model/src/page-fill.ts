// A page's own background and the tone it reads as (docs/specs/007-editor/pages-mode.md "Backgrounds"): what an
// export paints under a page and what its elements are inked against. What a page is otherwise (its kinds, sizes and
// how a stored one is read) is each product's.
import {
  parseColourFill,
  parsePagePattern,
  type PageColourFill,
  type PagePattern,
} from '@liveworkspace/page-background';
import {
  pageImageTone,
  parsePageImageFill,
  type PageImageFill,
} from '@liveworkspace/page-background/page-image';
import { canvasSurface, isLightColor, type CanvasSurface } from './colors';

export type PageFill = PageColourFill | PageImageFill;
export type PageBackground = { fill?: PageFill; pattern?: PagePattern };
export type PageRect = { x: number; y: number; width: number; height: number };

function parseFill(v: unknown): PageFill | undefined {
  const f = v as Record<string, unknown> | null;
  if (f && typeof f === 'object' && f.kind === 'image') return parsePageImageFill(f);
  return parseColourFill(v);
}

/** A stored page background, keeping what is valid (a fill, a pattern) and undefined when neither is. */
export function parsePageBackground(v: unknown): PageBackground | undefined {
  const b = v as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return undefined;
  const fill = parseFill(b.fill);
  const pattern = parsePagePattern(b.pattern);
  if (!fill && !pattern) return undefined;
  return { ...(fill ? { fill } : {}), ...(pattern ? { pattern } : {}) };
}

/** The colour a page's fill reads as: a solid's colour, a gradient's two stops averaged, a
 *  picture's tone under its overlay. */
export function pageFillTone(fill: PageFill): string {
  if (fill.kind === 'solid') return fill.color;
  if (fill.kind === 'image') return pageImageTone(fill);
  const rgb = (hex: string) => {
    const h = hex.length === 4 ? hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : hex;
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const a = rgb(fill.from);
  const b = rgb(fill.to);
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round((v + b[i]!) / 2)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

/** The surface a page's own fill makes, or null for the plain paper (which leaves elements inked
 *  as the canvas inks them). */
export function pageSurface(page: { background?: PageBackground }): CanvasSurface | null {
  const fill = page.background?.fill;
  return fill ? canvasSurface(pageFillTone(fill)) : null;
}

/** Whether a page's fill is dark: its elements with no colour of their own take light ink. */
export function pageIsDark(page: { background?: PageBackground }): boolean {
  const fill = page.background?.fill;
  return !!fill && !isLightColor(pageFillTone(fill));
}
