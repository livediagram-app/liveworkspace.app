import { describe, expect, it } from 'vitest';
import {
  describeBoxedExport,
  growTextToLabel,
  LABEL_FONT_PX,
  LABEL_LINE_HEIGHT,
  labelCssFont,
  roomBoxesOf,
  shrinkTextToColumn,
  textWordsWidth,
  wrapLabel,
  type Element,
  type TextElement,
  type TextFace,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Stacks measured as the canvas sets them" (Work Tracker 1769) and
// docs/specs/008-canvas/canvas-and-palette.md "It keeps to its room" (Work Tracker 1768).

// Content boxes (the page less its margins) of an A4 page, a square and a 16:9 one.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  wide: { x: 64, y: 64, width: 1792, height: 952, bleed: 64 },
};

// A browser's measure stand-in that reads the CSS font it is given: a glyph is 0.5 em at the medium weight, wider
// bold, and a narrow letter or a space narrower, so lines break unevenly as real words do.
const measure = (s: string, font: string) => {
  const [weight, size] = font.split(' ');
  const em = weight === '700' ? 0.56 : weight === '500' ? 0.5 : 0.48;
  let w = 0;
  for (const ch of s) w += /[ iljt.,']/.test(ch) ? em * 0.5 : /[mwMW]/.test(ch) ? em * 1.5 : em;
  return w * parseFloat(size!);
};
const face: TextFace = { measure, family: () => undefined };

const texts = (els: readonly Element[]) =>
  els.filter((el): el is TextElement => el.type === 'text' && !!el.label?.trim());

// The lines a PNG, PDF or SVG export breaks a text into: its label wrapped across its room in its own weight and size.
function exportLines(el: TextElement): number {
  const label = describeBoxedExport(el).label!;
  const font = labelCssFont({
    weight: label.weight ?? (label.bold ? 600 : 400),
    italic: label.italic,
    px: label.size,
    family: label.fontFamily,
  });
  return wrapLabel(label.text, label.maxWidth, (s) => measure(s, font), true).length;
}

// A part as tall as its words (`block`): its box holds a whole number of lines at its size, and 2 px under them.
function blockLines(el: TextElement): number | null {
  const lineH = LABEL_FONT_PX.lg * (el.textScale ?? 1) * 1.25;
  const n = Math.round((el.height - 2) / lineH);
  return n > 0 && Math.abs(Math.ceil(n * lineH) + 2 - el.height) < 0.5 ? n : null;
}

const CONTENT = PAGE_LAYOUTS.filter((l) => l.category === 'content');

describe('a layout stack measured as the canvas sets it', () => {
  it('holds exactly the lines every export breaks its words into, on A4, a square and 16:9', () => {
    let parts = 0;
    for (const layout of CONTENT)
      for (const [shape, box] of Object.entries(BOXES)) {
        for (const el of texts(pageLayoutById(layout.id).build({ ...box, face }))) {
          const lines = blockLines(el);
          if (lines === null) continue;
          parts += 1;
          // No spare blank line: the box ends under the last line the export sets.
          expect(exportLines(el), `${layout.id} ${shape} "${el.label}"`).toBe(lines);
          expect(el.height).toBeLessThan(
            (lines + 1) * LABEL_FONT_PX.lg * (el.textScale ?? 1) * LABEL_LINE_HEIGHT,
          );
        }
      }
    expect(parts).toBeGreaterThan(100);
  });

  it('is tighter than the cautious estimate, which left a spare line under some parts', () => {
    let tighter = 0;
    for (const layout of CONTENT)
      for (const box of Object.values(BOXES)) {
        const measured = texts(pageLayoutById(layout.id).build({ ...box, face }));
        const estimated = texts(pageLayoutById(layout.id).build(box));
        measured.forEach((el, i) => {
          if (el.height < (estimated[i]?.height ?? 0)) tighter += 1;
        });
      }
    expect(tighter).toBeGreaterThan(0);
  });
});

describe('a layout text typed over keeps to its column', () => {
  const longer = (el: TextElement): TextElement => ({
    ...el,
    label: `${el.label} and a great many more words besides`,
  });

  it('wraps a longer value name in Our Values on A4, a square and 16:9 rather than growing across We Do', () => {
    for (const box of Object.values(BOXES)) {
      const els = pageLayoutById('values').build(box);
      const name = texts(els).find((t) => t.label === 'Dignity first')!;
      const typed = { ...name, label: 'Dignity first, always and for everyone' };
      const kept = growTextToLabel(name, typed, [...roomBoxesOf(els), box]);
      expect(kept.width).toBe(name.width);
      expect(kept.x).toBe(name.x);
      // Its type then steps down so the wrapped words stay in the row (livedocuments' commit).
      expect(shrinkTextToColumn(kept).width).toBe(name.width);
    }
  });

  it('never grows any layout text, slide or infographic, into a neighbour or out of its page', () => {
    for (const layout of [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS])
      for (const box of Object.values(BOXES)) {
        const els = layout.build(box);
        const around = [...roomBoxesOf(els), box];
        for (const el of texts(els)) {
          const typed = longer(el);
          const grown = growTextToLabel(el, typed, around);
          if (grown === typed) continue;
          // A text set inside the page's content box stays in it (one a layout bleeds past the margin is not held).
          if (el.x >= box.x - 0.5 && el.x + el.width <= box.x + box.width + 0.5) {
            expect(grown.x + grown.width, layout.id).toBeLessThanOrEqual(box.x + box.width + 0.5);
            expect(grown.x, layout.id).toBeGreaterThanOrEqual(box.x - 0.5);
          }
          for (const other of els) {
            if (other.id === el.id || other.type === 'arrow') continue;
            const o = other as TextElement;
            const clearBefore =
              Math.min(el.x + el.width, o.x + o.width) - Math.max(el.x, o.x) <= 0.5 ||
              Math.min(el.y + el.height, o.y + o.height) - Math.max(el.y, o.y) <= 0.5;
            const clearAfter =
              Math.min(grown.x + grown.width, o.x + o.width) - Math.max(grown.x, o.x) <= 0.5 ||
              Math.min(el.y + el.height, o.y + o.height) - Math.max(el.y, o.y) <= 0.5;
            if (clearBefore) expect(clearAfter, `${layout.id} "${el.label}"`).toBe(true);
          }
        }
      }
  });

  it('still grows a text in open room, as a free text sized to its words does', () => {
    const box = BOXES.wide;
    const els = pageLayoutById('values').build(box);
    const name = texts(els).find((t) => t.label === 'Dignity first')!;
    const free = { ...name, width: textWordsWidth(name) };
    const typed = { ...free, label: 'Dignity first, always' };
    expect(growTextToLabel(free, typed, [box]).width).toBe(textWordsWidth(typed));
  });
});
