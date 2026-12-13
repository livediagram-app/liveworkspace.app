import { describe, expect, it } from 'vitest';
import {
  labelFontPx,
  labelWeight,
  layOutPages,
  PADDING_PX,
  readTextSize,
  renderElementsToSvg,
  TEXT_MEASURE_RESERVE_PX,
  type Element,
  type Page,
  type TextElement,
  type TextFace,
} from '@livedocuments/document';
import { buildPageLayout, PAGE_LAYOUTS } from '@livedocuments/templates';
import { BOLD_EM, textAdvanceEm } from '@liveworkspace/model-core/text-advance';

// docs/specs/007-editor/pages-mode.md "Design infographics" and "Detail infographics" (Work Tracker 1747, 1748): no
// title, lead or caption ends on a word alone, in the export's wrap or in the editor's. The editor wraps with the
// canvas's 2D measure (layoutTextFace); this stands in Inter's own advances for it, the face the canvas sets them in,
// and wraps as the canvas does: greedily, in the box less its padding and a pixel's reserve. The browser sets Inter's
// display sizes tighter than its advances (Hub and Spokes' "Collecting in the" fits a square's 236px spoke line in the
// browser, where the advances make it 246px, 4% over), so the editor's wrap is checked from the width as measured to a
// twentieth wider, the range the layouts hold it to (CANVAS_SLACK); the export's wrap is its own and checked as drawn.
const CANVAS_RANGE = [1, 1.05];

const interFace: TextFace = {
  measure: (s, font) => {
    const px = Number(/(\d+(?:\.\d+)?)px/.exec(font)![1]);
    const weight = Number(/(\d{3})/.exec(font)?.[1] ?? 500);
    return textAdvanceEm(s) * px * (weight >= 700 ? BOLD_EM : 1);
  },
  family: () => undefined,
};

function editorLines(el: TextElement, slack = 1): string[] {
  const px = labelFontPx(readTextSize(el.textSize)) * (el.textScale ?? 1);
  const font = `${labelWeight(el)} ${px}px Inter`;
  const room = el.width * slack - 2 * PADDING_PX[el.padding ?? 'none'] - TEXT_MEASURE_RESERVE_PX;
  const lines: string[] = [];
  let line = '';
  for (const word of (el.label ?? '').split(/\s+/).filter(Boolean)) {
    if (line && interFace.measure(`${line} ${word}`, font) > room) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return [...lines, line];
}

const exportLines = (el: TextElement) =>
  [
    ...renderElementsToSvg({ id: 'm', name: 'm', elements: [el] }, {}).matchAll(
      /<tspan[^>]*>([^<]*)<\/tspan>/g,
    ),
  ].map((m) => m[1]!);

const endsAlone = (lines: readonly string[]) =>
  lines.length > 1 && !lines[lines.length - 1]!.trim().includes(' ');

// The captions: the Detail pages' foot lines (footLine), Hub and Spokes' hub line and spoke lines (page-layouts-set-design-4.ts HUB), Sweet Spot's qualities and their lines and its figure's line (page-layouts-set-design-2.ts SWEET), the
// Spec Sheet's figure's line and the Persona's role (page-layouts-set-detail-4.ts SPEC and PERSONA).
const CAPTIONS = new Set([
  'harbourdesk.co.uk · no joining fee · leave with a month’s notice',
  'Prices a month for each club, VAT included. Cancel at any time.',
  'Over twelve years the heat pump saves about £4,000 and 25 tonnes of carbon.',
  'Trial from July · we review it together in December',
  'Ashby, since 1906',
  'Class visits every week',
  'CVs checked on Tuesdays',
  'Books delivered every month',
  'Drop-offs in the foyer',
  'Nine groups, all ages',
  'Advice desk on Fridays',
  'What you love doing',
  'Time flies when you do it',
  'What you are good at',
  'Friends ask you for help with it',
  'What people pay for',
  'Open jobs near you now',
  'people we advised last year found work in their sweet spot within six months',
  'on one charge, in eco mode',
  'Secretary, Calder Town FC under-12s',
]);

const SHAPES = [
  ['A4', { id: 'p', size: 'a4' }],
  ['square', { id: 'p', size: 'square' }],
  ['A4 landscape', { id: 'p', size: 'a4', orientation: 'landscape' }],
] as const;

const fontPx = (el: TextElement) => labelFontPx(readTextSize(el.textSize)) * (el.textScale ?? 1);

/** A layout's title (its largest words), the lead under it, and its captions. */
function checked(els: readonly Element[]): TextElement[] {
  const texts = els.filter((e): e is TextElement => e.type === 'text' && !!e.label?.trim());
  // The title is the largest words (a figure such as "£240" or a letter is not).
  const words = texts.filter((t) => (t.label ?? '').trim().split(/\s+/).length > 1);
  const title = words.reduce((a, b) => (fontPx(b) > fontPx(a) ? b : a));
  const lead = texts.find(
    (t) =>
      t !== title &&
      Math.abs(t.x - title.x) < 1 &&
      t.y >= title.y + title.height - 1 &&
      t.y <= title.y + title.height + fontPx(title) &&
      t.width >= title.width * 0.5,
  );
  return [title, ...(lead ? [lead] : []), ...texts.filter((t) => CAPTIONS.has(t.label ?? ''))];
}

describe('Design and Detail titles, leads and captions never end on a word alone', () => {
  const layouts = PAGE_LAYOUTS.filter((l) => l.category === 'design' || l.category === 'detail');

  it('covers both sets', () => {
    expect(layouts).toHaveLength(14);
  });

  for (const [name, spec] of SHAPES) {
    for (const [how, face] of [
      ['in the editor', interFace],
      ['placed without a measure', undefined],
    ] as const) {
      it(`on ${name}, ${how}`, () => {
        const [page] = layOutPages([spec as unknown as Page]);
        const found: string[] = [];
        for (const l of layouts) {
          for (const el of checked(buildPageLayout(l.id, page as never, face))) {
            if ((el.label ?? '').split(/\s+/).length < 3) continue;
            for (const f of CANVAS_RANGE)
              if (endsAlone(editorLines(el, f)))
                found.push(`${l.id} editor at ${f}: ${editorLines(el, f).join(' / ')}`);
            if (endsAlone(exportLines(el)))
              found.push(`${l.id} export: ${exportLines(el).join(' / ')}`);
          }
        }
        expect(found).toEqual([]);
      });
    }
  }
});
