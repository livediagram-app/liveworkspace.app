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

// docs/specs/007-editor/pages-mode.md "Design infographics", "Detail infographics" and "Closing infographics" (Work
// Tracker 1747 to 1749): no title, lead or caption ends on a word alone, in the export's wrap or in the editor's.
// The editor wraps with the
// canvas's 2D measure (layoutTextFace); this stands in Inter's own advances for it, the face the canvas sets them in,
// and wraps as the canvas does: greedily, in the box less its padding and a pixel's reserve. The browser sets Inter's
// display sizes tighter than its advances: Hub and Spokes' "Drop-offs in the" fits a 169px A4 spoke line in the editor,
// where the advances make it 184px (9% over), and "Collecting in the" a 236px square one at 246px (4% over). So the
// editor's wrap is checked from the width as measured to a tenth wider, the range the layouts hold it to
// (CANVAS_SLACK); the export's wrap is its own and checked as drawn. A caption of two words must keep to one line.
const CANVAS_RANGE = [1, 1.05, 1.1];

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

// The captions: Pillars' points and base (page-layouts-set-design-4.ts PILLARS), the Detail pages' foot lines (footLine), Hub and Spokes' hub line and spoke lines (page-layouts-set-design-4.ts HUB), Sweet Spot's qualities and their lines and its figure's line (page-layouts-set-design-2.ts SWEET), the
// Spec Sheet's figure's line and the Persona's role (page-layouts-set-detail-4.ts SPEC and PERSONA).
const CAPTIONS = new Set([
  'Phonics in every class',
  'Coaching for every teacher',
  'Twenty minutes every day',
  'Library visits every week',
  'Books home every Friday',
  'Reading cafés for parents',
  'Safe, happy classrooms where every child is known',
  'harbourdesk.co.uk · no joining fee · leave with a month’s notice',
  'Prices a month for each club, VAT included. Cancel at any time.',
  'Over twelve years the heat pump saves about £4,000 and 25 tonnes of carbon.',
  'Trial from July · we review it together in December',
  'Ashby, since 1906',
  'Class visits every week',
  'CVs checked on Tuesdays',
  'Books delivered every month',
  'Ten days a month at any free desk',
  'A lockable room for a team of four',
  'Your own desk, open all hours',
  'Running cost a year',
  'A chain opening at the retail park',
  'Nine groups, all ages',
  'Drop-offs in the foyer',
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
  // Closing (page-layouts-set-closing-2.ts to -4.ts): In Summary's takeaway lines, Call to Action's step lines and
  // deadline, Thank You's figure captions and line, Get in Touch's notes and urgent line, Resources' first line.
  'Reading ages rose seven months on average',
  'The gap to girls closed from nine months to three',
  'Two in three now read at home most nights',
  'Five minutes, no experience needed',
  'Free sessions every Saturday in July',
  'The same hour, the same day each week',
  'Places close on 31 July · 40 schools are waiting',
  'raised for food and fuel',
  'meals cooked and served',
  'volunteers on the rota',
  'To the 214 people and nine local firms who gave this winter. Here is what you made possible.',
  'Monday to Friday 8am to 6pm, Saturday 9am to 1pm',
  'We reply within one working day',
  'Report a repair at any time',
  'Tuesday and Thursday, 10am to 4pm',
  'For quick questions',
  '0800 111 999 for a gas leak or a flood, at any hour',
  'Fill it in before you write a word of the bid.',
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
  // The title is the largest words set at the page's left edge (a figure such as "£240" or a letter is not, nor a
  // diagram's own words, such as Pillars' aim on its roof).
  const left = Math.min(...texts.map((t) => t.x));
  const words = texts.filter(
    (t) => (t.label ?? '').trim().split(/\s+/).length > 1 && Math.abs(t.x - left) < 1,
  );
  const title = words.reduce((a, b) => (fontPx(b) > fontPx(a) ? b : a));
  const lead = texts.find(
    (t) =>
      t !== title &&
      Math.abs(t.x - title.x) < 1 &&
      t.y >= title.y + title.height - 1 &&
      t.y <= title.y + title.height + fontPx(title) * 3 &&
      t.width >= title.width * 0.5,
  );
  return [title, ...(lead ? [lead] : []), ...texts.filter((t) => CAPTIONS.has(t.label ?? ''))];
}

describe('Design, Detail and Closing titles, leads and captions never end on a word alone', () => {
  const layouts = PAGE_LAYOUTS.filter((l) => ['design', 'detail', 'closing'].includes(l.category));

  it('covers the three sets', () => {
    expect(layouts).toHaveLength(21);
  });

  it("sets each Pillars name on one line, in the editor's wrap and the export's, on every shape", () => {
    const names = new Set(['Teaching', 'Reading', 'Families']);
    const broken: string[] = [];
    for (const [name, spec] of SHAPES) {
      const [page] = layOutPages([spec as unknown as Page]);
      for (const face of [interFace, undefined]) {
        const found = buildPageLayout('pillars', page as never, face).filter(
          (e): e is TextElement => e.type === 'text' && names.has(e.label ?? ''),
        );
        expect(found, name).toHaveLength(3);
        for (const el of found)
          if (exportLines(el).length > 1 || CANVAS_RANGE.some((f) => editorLines(el, f).length > 1))
            broken.push(`${name}: ${el.label}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('catches the lines the editor stranded a word on, which the measure alone set whole', () => {
    // Hub and Spokes' Food bank line as the editor placed it on A4 (169px at 24px) and on a square (236px at 31px):
    // the measure breaks before the third word, the browser fitted it and left the last word alone.
    const line = (label: string, width: number, px: number) =>
      ({
        type: 'text',
        label,
        width,
        textScale: px / labelFontPx(readTextSize(undefined)),
      }) as TextElement;
    for (const el of [
      line('Drop-offs in the foyer', 169, 24),
      line('Collecting in the foyer', 236, 31.04),
    ]) {
      expect(endsAlone(editorLines(el))).toBe(false);
      expect(CANVAS_RANGE.some((f) => endsAlone(editorLines(el, f)))).toBe(true);
    }
  });

  it('keeps a Closing number (a phone number, an amount) on one line, in both wraps, on every shape', () => {
    // A line ending in digits with the next starting in digits has broken a number such as "0800 111 / 999".
    const splits = (lines: readonly string[]) =>
      lines.some((l, i) => i > 0 && /\d$/.test(lines[i - 1]!.trim()) && /^\d/.test(l.trim()));
    const found: string[] = [];
    for (const [name, spec] of SHAPES) {
      const [page] = layOutPages([spec as unknown as Page]);
      for (const face of [interFace, undefined])
        for (const l of layouts.filter((x) => x.category === 'closing'))
          for (const el of buildPageLayout(l.id, page as never, face)) {
            if (el.type !== 'text' || !/\d \d/.test(el.label ?? '')) continue;
            if (splits(exportLines(el)) || CANVAS_RANGE.some((f) => splits(editorLines(el, f))))
              found.push(`${name} ${l.id}: ${el.label}`);
          }
    }
    expect(found).toEqual([]);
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
            const words = (el.label ?? '').trim().split(/\s+/).length;
            if (words < 2 || (words === 2 && !CAPTIONS.has(el.label ?? ''))) continue;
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
