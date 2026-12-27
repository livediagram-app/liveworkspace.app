import { describe, expect, it } from 'vitest';
import {
  BOLD_EM,
  contrastRatio,
  isLargeText,
  labelDrawnPx,
  labelIsBold,
  LABEL_LINE_HEIGHT,
  layOutPages,
  mixHex,
  pageHasOrientation,
  pageSizesFor,
  textAdvanceEm,
  themedForTab,
  THEMES,
  type Element,
  type Page,
  type PageKind,
  type TextElement,
  type TextFace,
} from '@livedocuments/document';
import { buildPageLayout } from './page-layout-build';
import { kit } from './page-layout-kit';
import { PAGE_LAYOUTS } from './page-layouts';
import { accentShape, MUTED_INK, muted, onAccent, tinted } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", "Words that fit every page": every layout on every size and turn of
// page its kind offers, not only the A4, square and slide ones it was drawn on. A3 is A4's own shape, so it is left out.
const pagesOfKind = (kind: PageKind): Page[] =>
  pageSizesFor(kind)
    .filter((size) => size !== 'a3')
    .flatMap((size) => {
      const page = { id: 'p', kind, size, orientation: 'landscape' } as Page;
      return pageHasOrientation(page) ? [page, { ...page, orientation: 'portrait' }] : [page];
    });
const SETS = [
  ['infographic', PAGE_LAYOUTS],
  ['slide', SLIDE_LAYOUTS],
] as const;

// Inter's advances standing in for the canvas's measure.
const face: TextFace = {
  measure: (s, font) =>
    textAdvanceEm(s) * Number(/([\d.]+)px/.exec(font)![1]) * (/\b700\b/.test(font) ? BOLD_EM : 1),
  family: () => undefined,
};
// The leading of a line, which holds no glyph, and may run past the box.
const LEADING = 0.35;
// The advances are rounded up from what the canvas draws, capitals most.
const ADVANCE_SLACK = 1.2;

function misfit(el: TextElement): string | null {
  const px = labelDrawnPx(el);
  const em = (s: string) =>
    textAdvanceEm(el.textCase === 'upper' ? s.toUpperCase() : s) * (labelIsBold(el) ? BOLD_EM : 1) +
    (el.letterSpacing ?? 0) * [...s].length;
  let lines = 0;
  for (const words of el.label!.split('\n').map((p) => p.split(/\s+/).filter(Boolean))) {
    let line = '';
    lines += 1;
    for (const word of words) {
      if (em(word) * px > el.width * ADVANCE_SLACK)
        return `"${word}" is wider than its ${el.width} px box`;
      const next = line ? `${line} ${word}` : word;
      if (line && em(next) * px > el.width * ADVANCE_SLACK) {
        lines += 1;
        line = word;
      } else line = next;
    }
  }
  const need = lines * px * LABEL_LINE_HEIGHT;
  return need > el.height + px * LEADING ? `needs ${Math.round(need)} px, has ${el.height}` : null;
}

describe('every layout on every page its kind offers', () => {
  for (const [kind, layouts] of SETS)
    for (const measured of [true, false])
      it(
        `${kind}: words fit their boxes, inside the page (${measured ? 'measured' : 'estimated'})`,
        { timeout: 60_000 },
        () => {
          const found: string[] = [];
          for (const spec of pagesOfKind(kind)) {
            const [page] = layOutPages([spec]);
            const { x, y, width, height } = page!.rect;
            for (const layout of layouts) {
              const at = `${layout.id} ${spec.size} ${spec.orientation}`;
              const els = buildPageLayout(layout.id, page!, measured ? face : undefined);
              expect(new Set(els.map((e) => e.id)).size, at).toBe(els.length);
              for (const el of els) {
                if (el.type === 'arrow') continue;
                const b = el as TextElement;
                if (
                  b.x < x - 1 ||
                  b.y < y - 1 ||
                  b.x + b.width > x + width + 1 ||
                  b.y + b.height > y + height + 1
                )
                  found.push(`${at}: ${el.type} "${b.label ?? ''}" is off the page`);
                const wrong = el.type === 'text' && el.label?.trim() ? misfit(el) : null;
                if (wrong) found.push(`${at}: "${(b.label ?? '').slice(0, 40)}" ${wrong}`);
              }
            }
          }
          expect(found).toEqual([]);
        },
      );
});

// "Quieter ink": secondary words hold the text floor in every theme, on paper, on a dark page, on the Soft tint and on
// the solid accent.
describe('a layout’s quieter words read in every theme', () => {
  it('keeps muted words on a page and on a tint, and words on the accent, to 4.5:1', () => {
    const k = kit({ x: 0, y: 0, width: 1000, height: 1000 });
    const small = (label: string) => k.text(0, 0, 10, 10, label);
    const low: string[] = [];
    const hex = (c: string | undefined): c is string => /^#[0-9a-f]{6}$/i.test(c ?? '');
    for (const theme of THEMES)
      for (const page of ['#ffffff', '#0f172a', '#1e293b']) {
        const dark = page !== '#ffffff';
        const [quiet, tint, accent, over] = themedForTab(
          [
            muted(small('quiet')),
            tinted(k, 'square', 0, 0, 9, 9),
            accentShape(k, 'square', 0, 0, 9, 9),
            onAccent(muted(small('over'))),
          ] as Element[],
          theme.id,
          { dark },
        ) as TextElement[];
        const read = (what: string, el: TextElement, ground: string | undefined) => {
          if (!hex(el.textColor) || !hex(ground)) return;
          const ink = mixHex(el.textColor, ground, el.opacity ?? 1);
          const ratio = contrastRatio(ink, ground);
          if (ratio < (isLargeText(labelDrawnPx(el), labelIsBold(el)) ? 3 : 4.5))
            low.push(`${theme.id} ${what} on ${ground}: ${ratio.toFixed(2)}`);
        };
        expect(quiet!.opacity).toBe(MUTED_INK);
        read('muted', quiet!, page);
        read('muted on a tint', quiet!, tint!.fillColor);
        read('on the accent', over!, accent!.fillColor);
      }
    expect(low).toEqual([]);
  });
});
