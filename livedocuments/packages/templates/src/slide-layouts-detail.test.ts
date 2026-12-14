import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { DETAIL_SLIDE_LAYOUTS } from './slide-layouts-detail';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { pageLayoutById } from './layout-catalogue';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Detail (Work Tracker 1737): every part inside the slide's box on a
// 16:9 and a 4:3 slide, every text in a column wider than its words, the accent on the one part each slide is about, words
// on the accent near white, and the feature grid one real table an author edits.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) => DETAIL_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const labelled = (els: Element[], label: string) => shapes(els).filter((s) => s.label === label);

describe('each Detail slide', () => {
  for (const layout of DETAIL_SLIDE_LAYOUTS) {
    for (const [name, box] of [
      ['16:9', WIDE],
      ['4:3', CLASSIC],
    ] as const) {
      // Typed longer words wrap or shrink in the text's own column, never widen it across its neighbours (canvas "Text
      // sized to its words"), so each box is wider than its sample's one line.
      it(`${layout.id} on a ${name} slide keeps every text's column when longer words are typed`, () => {
        const grows = texts(layout.build(box))
          .filter(
            (t) =>
              growTextToLabel(t, { ...t, label: `${t.label} and a good many more words` }).width !==
              t.width,
          )
          .map((t) => `${t.label} (${Math.round(t.width)} wide, words ${textWordsWidth(t)})`);
        expect(grows.join(' | ')).toBe('');
      });
      it(`${layout.id} on a ${name} slide fits each sample at the layout's size`, () => {
        const shrinks = texts(layout.build(box))
          .filter((t) => shrinkTextToColumn(t).textScale !== t.textScale)
          .map((t) => `${t.label} (${t.textScale} to ${shrinkTextToColumn(t).textScale})`);
        expect(shrinks.join(' | ')).toBe('');
      });
      it(`${layout.id} on a ${name} slide keeps every part inside its box, no two texts overlapping`, () => {
        const els = layout.build(box);
        for (const el of els) {
          if (!('width' in el)) continue;
          expect(el.x, el.id).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, el.id).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, el.id).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, el.id).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const t = texts(els);
        for (let i = 0; i < t.length; i += 1) {
          for (let j = i + 1; j < t.length; j += 1) {
            const a = t[i]!;
            const b = t[j]!;
            const apart =
              a.x + a.width <= b.x + 1 ||
              b.x + b.width <= a.x + 1 ||
              a.y + a.height <= b.y + 1 ||
              b.y + b.height <= a.y + 1;
            expect(apart, `${a.label} / ${b.label}`).toBe(true);
          }
        }
      });
    }

    it(`${layout.id}: is filed under Detail with when to use it, when not and what to fill in`, () => {
      expect(layout.category).toBe('detail');
      expect(layout.whenToUse).toMatch(/\bNot\b/);
      expect(layout.whenToUse).toMatch(/\bFill\b/);
      expect(layout.whenToUse.length).toBeLessThanOrEqual(90);
      // A picture only where the job is a person.
      expect(layout.build(WIDE).some((el) => el.type === 'image')).toBe(
        layout.id === 'slide-persona',
      );
    });
  }

  it('picks out the recommended option: its soft column, the one accent pill, its values bold', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-options-compared', box);
      const pill = shapes(els).filter((s) => s.colorPreset === 'bold');
      expect(pill.map((s) => s.label)).toEqual(['RECOMMENDED']);
      const column = shapes(els).find((s) => s.borderRadius === 'lg')!;
      expect(pill[0]!.x).toBeGreaterThanOrEqual(column.x);
      for (const value of ['£92k', '3 months', 'Low', 'The provider']) {
        const t = texts(els).find((e) => e.label === value)!;
        expect(t.textBold, value).toBe(true);
        expect(t.x).toBeGreaterThanOrEqual(column.x);
        expect(t.x + t.width).toBeLessThanOrEqual(column.x + column.width);
      }
      expect(texts(els).find((e) => e.label === '£180k')!.textBold).toBeUndefined();
    }
  });

  it('marks each point’s winner with an accent dot on its side, drawn after the words', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-head-to-head', box);
      const dots = shapes(els).filter((s) => s.shape === 'circle' && s.colorPreset === 'bold');
      expect(dots).toHaveLength(5);
      const mid = box.x + box.width / 2;
      expect(dots.map((d) => d.x > mid)).toEqual([true, true, false, true, true]);
      const lastText = Math.max(...texts(els).map((t) => els.indexOf(t)));
      for (const d of dots) expect(els.indexOf(d)).toBeGreaterThan(lastText);
      // The winner's value bold, the loser's quieter.
      expect(texts(els).find((t) => t.label === '25 minutes')!.textBold).toBe(true);
      expect(texts(els).find((t) => t.label === '2 hours')!.opacity).toBeLessThan(1);
      expect(texts(els).find((t) => t.label === 'Nothing')!.textBold).toBe(true);
      expect(texts(els).find((t) => t.label === '4 wins')!.textBold).toBe(true);
      expect(texts(els).find((t) => t.label === '1 win')!.opacity).toBeLessThan(1);
    }
  });

  it('lays the feature grid out as one real table of ticks and crosses, Team washed', () => {
    const els = build('slide-feature-matrix');
    const tables = els.filter((el) => el.type === 'table');
    expect(tables).toHaveLength(1);
    const table = tables[0]!;
    if (table.type !== 'table') throw new Error('not a table');
    expect(table.highlightColumn).toBe(2);
    expect(table.tableRules).toBe('rows');
    expect(table.cells[0]).toEqual(['', 'Solo', 'Team', 'Council']);
    expect(table.cells.flat().filter((c) => c === '✓')).toHaveLength(8);
    expect(table.cells.flat().filter((c) => c === '✗')).toHaveLength(4);
  });

  it('raises the popular plan on the accent, its words and pill near white', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-pricing-plans', box);
      const plan = shapes(els).find((s) => s.colorPreset === 'bold' && s.borderRadius === 'lg')!;
      const others = shapes(els).filter((s) => s.borderRadius === 'lg' && s !== plan);
      expect(others).toHaveLength(2);
      for (const o of others) expect(o.y).toBeGreaterThan(plan.y);
      const onIt = texts(els).filter(
        (t) => t.x >= plan.x && t.x + t.width <= plan.x + plan.width && t.y >= plan.y,
      );
      expect(onIt.map((t) => t.label)).toEqual([
        'Team',
        '£12',
        'A practice of up to fifty',
        'Unlimited reports',
        'Branded PDFs',
        'Client portal',
      ]);
      for (const t of onIt) expect(t.textColor).toBe('#fbfcfd');
      const pill = labelled(els, 'MOST POPULAR')[0]!;
      expect(pill.textColor).toBe('#fbfcfd');
      expect(pill.y).toBeGreaterThanOrEqual(plan.y);
      // The price the largest words on each card after the headline.
      const price = texts(els).find((t) => t.label === '£12')!;
      expect(price.textScale).toBeGreaterThan(
        texts(els).find((t) => t.label === 'Team')!.textScale!,
      );
    }
  });

  it('tiles the SWOT letters, the two the headline names solid, each after its name', () => {
    const els = build('slide-swot');
    const tiles = shapes(els).filter((s) => ['S', 'W', 'O', 'T'].includes(s.label ?? ''));
    expect(tiles.map((s) => s.label)).toEqual(['S', 'W', 'O', 'T']);
    expect(tiles.map((s) => s.colorPreset === 'bold')).toEqual([true, false, false, true]);
    for (const [letter, name] of [
      ['S', 'Strengths'],
      ['T', 'Threats'],
    ] as const) {
      const tile = labelled(els, letter)[0]!;
      const words = texts(els).find((t) => t.label === name)!;
      expect(els.indexOf(tile)).toBeGreaterThan(els.indexOf(words));
    }
  });

  it('sets the persona’s name largest, a tall frame for the portrait and the quote in bold', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-persona', box);
      const frame = els.find((el) => el.type === 'image')!;
      expect(frame.height).toBeGreaterThan(frame.width);
      const name = texts(els).find((t) => t.label === 'Dana Whitfield')!;
      for (const t of texts(els))
        if (t !== name) expect(t.textScale!).toBeLessThan(name.textScale!);
      expect(texts(els).find((t) => t.label?.startsWith('“'))!.textBold).toBe(true);
    }
  });

  it('sets the spec sheet’s hero figure largest, eight specs in two columns', () => {
    const els = build('slide-spec-sheet');
    const figure = texts(els).find((t) => t.label === '14 h')!;
    for (const t of texts(els))
      if (t !== figure) expect(t.textScale!).toBeLessThan(figure.textScale!);
    const labels = texts(els).filter(
      (t) => /^[A-Z ]+$/.test(t.label ?? '') && !t.label?.includes('SPECS'),
    );
    expect(labels).toHaveLength(8);
    expect(new Set(labels.map((t) => t.x)).size).toBe(2);
  });

  it('is the whole Detail category, at least six jobs, with names of its own', () => {
    const detail = SLIDE_LAYOUTS.filter((l) => l.category === 'detail');
    expect(detail.map((l) => l.id)).toEqual(DETAIL_SLIDE_LAYOUTS.map((l) => l.id));
    expect(detail.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.label)).size).toBe(SLIDE_LAYOUTS.length);
    for (const gone of ['slide-comparison', 'slide-compare-cards', 'slide-pricing-table']) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
});
