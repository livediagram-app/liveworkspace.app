// The page layouts' shared kit (docs/specs/007-editor/pages-mode.md "Layouts"): element
// factories placed in a page's content box, a headline sized to its box, the heading every layout
// opens with, and the numbered discs a tall page stacks its steps in.
import {
  createImage,
  createPinnedArrow,
  createCalloutCard,
  createShape,
  createText,
  LABEL_FONT_PX,
  type Element,
  type ImageElement,
  type ShapeElement,
  type ShapeKind,
  type TextElement,
  type TextFace,
} from '@livedocuments/document';

// `bleed`: how far the page runs past the box on every side (its margin), for a picture or a
// panel set to the page's edges (a full-bleed slide layout); none where the box is all there is.
// `face`: the canvas's own measure, where the layout is placed in the editor, so a part as tall as its words holds
// the lines the canvas sets (pages-mode.md "Stacks measured as the canvas sets them"); absent, the estimate.
/** The words a change writes into a layout's slots (docs/specs/024-agents/pages-for-agents.md "Text slots"), for the
 *  few layouts that shape themselves by them: Month Calendar draws the month they name. */
export type LayoutWords = {
  title?: string;
  subtitle?: string;
  body?: readonly string[];
  figures?: readonly string[];
};

export type LayoutBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  bleed?: number;
  face?: TextFace;
  words?: LayoutWords;
};

export type Kit = {
  box: LayoutBox;
  // The box's short side over 100: the unit every size is measured in.
  u: number;
  wide: boolean;
  // How far the page runs past the box on every side (LayoutBox.bleed), 0 when unknown.
  bleed: number;
  // The canvas's measure, where there is one (LayoutBox.face).
  face?: TextFace;
  shape: (
    kind: ShapeKind,
    x: number,
    y: number,
    w: number,
    h: number,
    extra?: Partial<ShapeElement>,
  ) => ShapeElement;
  text: (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    extra?: Partial<TextElement>,
  ) => TextElement;
  // A headline fitted to its box (the fit-to-box size), bold.
  title: (x: number, y: number, w: number, h: number, label: string) => TextElement;
  // A Callout (a Card preset, docs/specs/009-elements/card.md) in the box.
  callout: (
    x: number,
    y: number,
    w: number,
    h: number,
    extra?: Partial<ShapeElement>,
  ) => ShapeElement;
  image: (x: number, y: number, w: number, h: number) => ImageElement;
};

// Wider than this many times its height, a box is laid out side by side.
const WIDE_RATIO = 1.15;
// A headline's type: its size as a share of its box's height (the rest is line spacing), and a
// bold glyph's mean advance as a share of the size (generous, so a long title never wraps).
const TITLE_FILL = 0.72;
const GLYPH_WIDTH = 0.6;

/** A headline's textScale: large type scaled until one line of `label` fills the box's height or its width,
 *  whichever is first (the fit-to-box size `kit.title` sets, and change_pages' text slots refit a title to). */
export function headlineTextScale(w: number, h: number, label: string): number {
  const fontPx = Math.min(h * TITLE_FILL, w / (Math.max(1, label.length) * GLYPH_WIDTH));
  return Math.round((fontPx / LABEL_FONT_PX.lg) * 100) / 100;
}

// A figure's type (Work Tracker 1731): a bold figure's glyphs (digits, £, %, m, k) are wider than a headline's mean,
// and the canvas keeps a little room inside the box, so a figure fitted by GLYPH_WIDTH lost its last character on a
// 4:3 slide ("£4.2m" drew as "£4.2"). FIGURE_GLYPH_WIDTH is a bold figure's widest mean advance, FIGURE_PAD_PX the
// room kept either side.
const FIGURE_GLYPH_WIDTH = 0.72;
const FIGURE_PAD_PX = 8;

/** A figure's largest textScale (lg type) at which one line of `label` fits a box `w` wide: a figure is one word, so
 *  the canvas would break it between its characters rather than wrap it. Layouts cap a figure by it, and change_pages
 *  refits a figure written in by it. */
export function figureTextScale(w: number, label: string): number {
  const room = Math.max(1, w - 2 * FIGURE_PAD_PX);
  const fontPx = room / (Math.max(1, [...label].length) * FIGURE_GLYPH_WIDTH);
  return Math.floor((fontPx / LABEL_FONT_PX.lg) * 100) / 100;
}

export function kit(box: LayoutBox): Kit {
  const r = (n: number) => Math.round(n);
  return {
    box,
    u: Math.min(box.width, box.height) / 100,
    wide: box.width > box.height * WIDE_RATIO,
    bleed: box.bleed ?? 0,
    ...(box.face ? { face: box.face } : {}),
    shape: (kind, x, y, w, h, extra = {}) => ({
      ...createShape(kind, r(box.x + x), r(box.y + y)),
      width: r(w),
      height: r(h),
      ...extra,
    }),
    callout: (x, y, w, h, extra = {}) => ({
      ...createCalloutCard(r(box.x + x), r(box.y + y)),
      width: r(w),
      height: r(h),
      ...extra,
    }),
    text: (x, y, w, h, label, extra = {}) => ({
      ...createText(r(box.x + x), r(box.y + y)),
      width: r(w),
      height: r(h),
      label,
      textSize: 'md',
      textAlignX: 'left',
      textAlignY: 'top',
      ...extra,
    }),
    // A headline sized to its box: large type scaled up (textScale, honoured on the canvas and in
    // every export alike) until one line fills the box's height or its width, whichever is first.
    title: (x, y, w, h, label) => {
      return {
        ...createText(r(box.x + x), r(box.y + y)),
        width: r(w),
        height: r(h),
        label,
        textSize: 'lg',
        textScale: headlineTextScale(w, h, label),
        textBold: true,
        textAlignX: 'left',
        textAlignY: 'middle',
      };
    },
    image: (x, y, w, h) => ({
      ...createImage(r(box.x + x), r(box.y + y)),
      width: r(w),
      height: r(h),
      objectFit: 'cover',
      borderRadius: 'lg',
      aspectLocked: false,
    }),
  };
}

// The headline every layout but the title page opens with, an optional lead line under it, and
// how far down the content starts.
export function heading(k: Kit, label: string, lead?: string): { els: Element[]; top: number } {
  const { u } = k;
  const h = u * 9;
  const els: Element[] = [k.title(0, 0, k.box.width * 0.85, h, label)];
  if (!lead) return { els, top: h + u * 6 };
  els.push(k.text(0, h + u * 2, k.box.width * 0.9, u * 9, lead, { textSize: 'lg' }));
  return { els, top: h + u * 15 };
}

// Numbered discs down the page, a step's name and note beside each, joined by arrows.
export function verticalSteps(
  k: Kit,
  top: number,
  rows: readonly (readonly [string, string])[],
  disc: (i: number) => string,
  discSize: TextElement['textSize'] = 'lg',
): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const rowH = (H - top) / rows.length;
  const d = Math.min(rowH * 0.6, u * 16);
  const els: Element[] = [];
  const discs: ShapeElement[] = [];
  rows.forEach(([name, note], i) => {
    const y = top + i * rowH;
    const c = k.shape('circle', 0, y, d, d, { label: disc(i), textBold: true, textSize: discSize });
    discs.push(c);
    els.push(
      c,
      k.text(d + u * 6, y, W - d - u * 6, u * 7, name, { textSize: 'lg', textBold: true }),
      k.text(d + u * 6, y + u * 8, W - d - u * 6, Math.max(u * 4, rowH - u * 9), note),
    );
  });
  for (let i = 1; i < discs.length; i += 1) {
    els.push(createPinnedArrow(discs[i - 1]!.id, 's', discs[i]!.id, 'n'));
  }
  return els;
}
