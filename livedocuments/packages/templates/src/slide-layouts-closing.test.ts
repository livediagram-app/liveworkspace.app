import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { CLOSING_SLIDE_LAYOUTS } from './slide-layouts-closing';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { pageLayoutById } from './layout-catalogue';
import { NEW_SLIDE_ROTATION } from './next-slide-layout';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Closing (Work Tracker 1738): every part inside the slide's box on
// a 16:9 and a 4:3 slide, every text in a column wider than its words, the accent on the one part each slide is about,
// drawn after the words it sits beside, words on the accent near white, and a picture only where the job is a person.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) =>
  CLOSING_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const text = (els: Element[], label: string) => texts(els).find((t) => t.label === label)!;
const accents = (els: Element[]) => shapes(els).filter((s) => s.colorPreset === 'bold');
const lastText = (els: Element[]) => Math.max(...texts(els).map((t) => els.indexOf(t)));
const PEOPLE = new Set(['slide-the-team']);

describe('each Closing slide', () => {
  for (const layout of CLOSING_SLIDE_LAYOUTS) {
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
      it(`${layout.id} on a ${name} slide draws every accent after the words, so none reads as a bullet`, () => {
        const els = layout.build(box);
        const marks = accents(els);
        // Team leads with words and faces; every other Closing slide puts the accent on one part.
        expect(marks.length > 0).toBe(!PEOPLE.has(layout.id));
        for (const m of marks) expect(els.indexOf(m)).toBeGreaterThan(lastText(els));
      });
    }

    it(`${layout.id}: is filed under Closing with when to use it, when not and what to fill in`, () => {
      expect(layout.category).toBe('closing');
      expect(layout.whenToUse).toMatch(/\bNot\b/);
      expect(layout.whenToUse).toMatch(/\bFill\b/);
      expect(layout.whenToUse.length).toBeLessThanOrEqual(90);
      // A picture only where the job is a person, and round.
      const frames = layout.build(WIDE).filter((el) => el.type === 'image');
      expect(frames.length > 0).toBe(PEOPLE.has(layout.id));
      for (const f of frames) expect(f.type === 'image' && f.borderRadius).toBe('full');
    });
  }

  it('numbers the three takeaways in accent discs beside the bottom line, set largest', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-takeaways', box);
      expect(accents(els).map((s) => s.label)).toEqual(['1', '2', '3']);
      const line = text(els, 'Fieldwork pays for itself inside a year');
      for (const t of texts(els))
        if (t !== line) expect(t.textScale!).toBeLessThan(line.textScale!);
    }
  });

  it('sets the ask largest, its kind in the one accent pill, three facts under it', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-the-ask', box);
      expect(accents(els).map((s) => s.label)).toEqual(['DECISION NEEDED']);
      const ask = texts(els).find((t) => t.label?.startsWith('Approve'))!;
      for (const t of texts(els)) if (t !== ask) expect(t.textScale!).toBeLessThan(ask.textScale!);
      for (const v of ['£240k', '11 months', 'March 2028'])
        expect(text(els, v).textBold).toBe(true);
    }
  });

  it('gives each action an owner and a date pill, only the first solid', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-actions-owners', box);
      const pills = shapes(els).filter((s) => s.borderRadius === 'full');
      expect(pills.map((s) => s.label)).toEqual(['THIS WEEK', '20 JAN', '14 FEB', '6 MAR']);
      expect(pills.map((s) => s.colorPreset === 'bold')).toEqual([true, false, false, false]);
      // Each row's action, owner and date share its band.
      const action = text(els, 'Train the first ten inspectors');
      const owner = text(els, 'Dana Whitfield');
      expect(owner.y).toBe(action.y);
      expect(pills[1]!.y).toBeGreaterThan(action.y);
      expect(pills[1]!.y + pills[1]!.height).toBeLessThan(action.y + action.height);
    }
  });

  it('frames four people, each with a role and what to ask them about', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-the-team', box);
      const frames = els.filter((el) => el.type === 'image');
      expect(frames).toHaveLength(4);
      for (const f of frames) expect(f.width).toBe(f.height);
      expect(texts(els).filter((t) => t.label === 'ASK ABOUT')).toHaveLength(4);
      expect(text(els, 'Priya Shah').textBold).toBe(true);
      expect(text(els, 'Product lead').opacity).toBeLessThan(1);
    }
  });

  it('sets Questions? largest under a solid accent disc holding a question mark', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-open-questions', box);
      const disc = accents(els);
      // In the Bold preset's own ink: a colour of its own would drop the preset's solid fill.
      expect(disc.map((s) => [s.shape, s.label, s.textColor])).toEqual([
        ['circle', '?', undefined],
      ]);
      const title = text(els, 'Questions?');
      for (const t of texts(els))
        if (t !== title) expect(t.textScale!).toBeLessThan(title.textScale!);
      expect(texts(els).filter((t) => t.label?.endsWith('?') && t !== title)).toHaveLength(3);
    }
  });

  it('pills each resource by its kind, the first solid', () => {
    const els = build('slide-resources-grid');
    const pills = shapes(els).filter((s) => s.borderRadius === 'full');
    expect(pills.map((s) => s.label)).toEqual(['GUIDE', 'VIDEO', 'TEMPLATE', 'COMMUNITY']);
    expect(pills.map((s) => s.colorPreset === 'bold')).toEqual([true, false, false, false]);
  });

  it('sets Thank you largest, the speaker’s initials in an accent disc at the foot', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-thank-you', box);
      const thanks = text(els, 'Thank you');
      for (const t of texts(els))
        if (t !== thanks) expect(t.textScale!).toBeLessThan(thanks.textScale!);
      const disc = accents(els);
      expect(disc.map((s) => [s.shape, s.label])).toEqual([['circle', 'MO']]);
      expect(disc[0]!.y).toBeGreaterThan(thanks.y + thanks.height);
    }
  });

  it('is the whole Closing category, at least six jobs, with names of its own', () => {
    const closing = SLIDE_LAYOUTS.filter((l) => l.category === 'closing');
    expect(closing.map((l) => l.id)).toEqual(CLOSING_SLIDE_LAYOUTS.map((l) => l.id));
    expect(closing.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.label)).size).toBe(SLIDE_LAYOUTS.length);
    for (const gone of [
      'slide-summary',
      'slide-cta',
      'slide-next-steps',
      'slide-team',
      'slide-team-three',
      'slide-contact',
      'slide-questions',
      'slide-closing',
      'slide-thanks-image',
      'slide-resources',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
      expect(NEW_SLIDE_ROTATION).not.toContain(gone);
    }
  });
});
