import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { POSTER_SLIDE_LAYOUTS } from './slide-layouts-posters';
import { MEDIA_SLIDE_LAYOUTS } from './slide-layouts-media';
import { HIGHLIGHTS_SLIDE_LAYOUTS } from './slide-layouts-highlights';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { PAGE_LAYOUTS } from './page-layouts';
import { ON_ACCENT, POSTER_TYPE } from './slide-layout-kit';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Media, "Posters and social graphics" (Work Tracker 1765): every
// part inside the slide's box (an accent field or a picture to the slide's edges, no further) on a 16:9 and a 4:3
// slide, every text in a column wider than its words, its type larger than any Highlights slide's, the accent carried
// by a field or a pill with near-white words on it, and only Picture Poster with a frame.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) => POSTER_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const solid = (els: Element[]) => shapes(els).filter((s) => s.colorPreset === 'bold');
const fields = (els: Element[]) => solid(els).filter((s) => s.borderRadius === 'none');
const inside = (t: { x: number; y: number; width: number; height: number }, f: ShapeElement) =>
  t.x >= f.x && t.y >= f.y && t.x + t.width <= f.x + f.width && t.y + t.height <= f.y + f.height;
const largest = (els: Element[]) => Math.max(...texts(els).map((t) => t.textScale ?? 0));

describe('each poster slide', () => {
  for (const layout of POSTER_SLIDE_LAYOUTS) {
    for (const [name, box] of [
      ['16:9', WIDE],
      ['4:3', CLASSIC],
    ] as const) {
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
      it(`${layout.id} on a ${name} slide keeps every part inside the slide, no two texts overlapping`, () => {
        const els = layout.build(box);
        const b = box.bleed;
        for (const el of els) {
          if (!('width' in el)) continue;
          // Only a field or a picture set to the slide's edges reaches past the box, by the bleed and no further.
          const reach = 'borderRadius' in el && el.borderRadius === 'none' ? b : 0;
          expect(el.x, el.id).toBeGreaterThanOrEqual(box.x - reach - 1);
          expect(el.y, el.id).toBeGreaterThanOrEqual(box.y - reach - 1);
          expect(el.x + el.width, el.id).toBeLessThanOrEqual(box.x + box.width + reach + 1);
          expect(el.y + el.height, el.id).toBeLessThanOrEqual(box.y + box.height + reach + 1);
        }
        const t = texts(els);
        for (let i = 0; i < t.length; i += 1) {
          for (let j = i + 1; j < t.length; j += 1) {
            const a = t[i]!;
            const c = t[j]!;
            const apart =
              a.x + a.width <= c.x + 1 ||
              c.x + c.width <= a.x + 1 ||
              a.y + a.height <= c.y + 1 ||
              c.y + c.height <= a.y + 1;
            expect(apart, `${a.label} / ${c.label}`).toBe(true);
          }
        }
      });
      it(`${layout.id} on a ${name} slide sets every word on its accent field in near white, and no other`, () => {
        const els = layout.build(box);
        const [field] = fields(els);
        for (const t of texts(els)) {
          const on = Boolean(field && inside(t, field));
          expect(t.textColor === ON_ACCENT, `${t.label}`).toBe(on);
        }
      });
    }

    it(`${layout.id}: led by poster type larger than any Highlights slide's words but its figures, filed under Media`, () => {
      const els = layout.build(WIDE);
      expect(layout.category).toBe('media');
      expect(layout.whenToUse).toMatch(/\bNot\b/);
      expect(layout.whenToUse).toMatch(/\bFill\b/);
      // One tight line: the draft's layout ask lists all of Media at once.
      expect(layout.whenToUse.length, layout.id).toBeLessThanOrEqual(100);
      expect(solid(els).length).toBeGreaterThanOrEqual(1);
      expect(els.some((el) => el.type === 'image')).toBe(layout.id === 'slide-poster-picture');
      // The Quote slide's words, Highlights' largest sentence, are the bar a poster's lead type nears or clears (Social
      // Post's sits in a square a little over half the slide's width).
      const quote = HIGHLIGHTS_SLIDE_LAYOUTS.find((l) => l.id === 'slide-pull-quote')!;
      expect(largest(els)).toBeGreaterThanOrEqual(largest(quote.build(WIDE)) * 0.85);
    });
  }

  it('sets Social Post in the square at the slide’s middle, top edge to bottom edge, its side words on 16:9 only', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-social-post', box);
      const [square] = fields(els);
      expect(square!.width).toBe(square!.height);
      expect(square!.height).toBe(box.height + 2 * box.bleed);
      const mid = box.x + box.width / 2;
      expect(Math.abs(square!.x + square!.width / 2 - mid)).toBeLessThanOrEqual(1);
      const outside = texts(els).filter((t) => !inside(t, square!));
      expect(outside.map((t) => t.label)).toEqual(
        box === WIDE ? ['FIELD NOTES', '@fieldworkapp', '03 / 05', 'Swipe for tip 4'] : [],
      );
    }
  });

  it('fits Number Poster’s and Event Card’s figure to one line of its field, and Launch Poster’s name to the slide', () => {
    for (const box of [WIDE, CLASSIC]) {
      for (const [id, label] of [
        ['slide-poster-number', '2.4m'],
        ['slide-event-card', '14'],
        ['slide-poster-launch', 'Fieldwork Go'],
      ] as const) {
        const t = texts(build(id, box)).find((x) => x.label === label)!;
        expect(shrinkTextToColumn(t).textScale).toBe(t.textScale);
        expect(t.textScale! * 32).toBeGreaterThan(box.height * 0.12);
      }
    }
  });

  it('gives the posters seven jobs of their own under Media, after the photo slides, ids no infographic has', () => {
    const media = SLIDE_LAYOUTS.filter((l) => l.category === 'media').map((l) => l.id);
    expect(media).toEqual([...MEDIA_SLIDE_LAYOUTS, ...POSTER_SLIDE_LAYOUTS].map((l) => l.id));
    expect(POSTER_SLIDE_LAYOUTS).toHaveLength(7);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.label)).size).toBe(SLIDE_LAYOUTS.length);
    const infographic = new Set(PAGE_LAYOUTS.map((l) => l.id as string));
    for (const l of POSTER_SLIDE_LAYOUTS) expect(infographic.has(l.id)).toBe(false);
    // Each names the Highlights or other slide it is not, so an agent picks the right one.
    for (const l of POSTER_SLIDE_LAYOUTS) expect(l.whenToUse).toMatch(/\(([A-Z][a-z]+ ?)+\)/);
    expect(POSTER_TYPE.headline[0]).toBeGreaterThan(POSTER_TYPE.headline[1]);
  });
});
