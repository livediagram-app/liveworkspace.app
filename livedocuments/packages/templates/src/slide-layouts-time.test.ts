import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { TIME_SLIDE_LAYOUTS } from './slide-layouts-time';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { pageLayoutById } from './layout-catalogue';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Time (Work Tracker 1735): every part inside the slide's box on a
// 16:9 and a 4:3 slide, every text in a column wider than its words, today and the milestones drawn by the kit's
// markers, and every span and date something an author edits.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) => TIME_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const labelled = (els: Element[], label: string) => shapes(els).filter((s) => s.label === label);

describe('each Time slide', () => {
  for (const layout of TIME_SLIDE_LAYOUTS) {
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

    it(`${layout.id}: draws no picture, and is filed under Time with when to use it`, () => {
      const els = layout.build(WIDE);
      expect(els.some((el) => el.type === 'image')).toBe(false);
      expect(layout.category).toBe('time');
      expect(layout.whenToUse).toMatch(/\bNot\b/);
      expect(layout.whenToUse).toMatch(/\bFill\b/);
    });
  }

  it('lays the roadmap’s work out in three lanes by state, today and the launch marked', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-roadmap-lanes', box);
      const committed = shapes(els).filter(
        (s) => s.colorPreset === 'bold' && s.shape === 'square' && s.label,
      );
      expect(committed.map((s) => s.label)).toEqual([
        'Voice notes',
        'Branded reports',
        'EU data residency',
        'Public API',
      ]);
      expect(
        shapes(els)
          .filter((s) => s.colorPreset === 'outline' && s.fillColor === 'transparent' && s.label)
          .map((s) => s.label),
      ).toEqual(['Photo checks', 'Client portal']);
      // Shipped work outlined at full strength, so it reads on a dark page (never faded).
      const shipped = shapes(els).filter(
        (s) => s.fillColor === 'transparent' && !s.colorPreset && s.label,
      );
      expect(shipped.map((s) => s.label)).toEqual(['Offline sync', 'SSO']);
      for (const s of shipped) expect(s.opacity).toBeUndefined();
      // Today: one slate line and its pill, the line drawn under the bars so it never runs through their words.
      const line = shapes(els).find((s) => s.colorPreset === 'slate' && !s.label)!;
      const pill = labelled(els, 'TODAY')[0]!;
      expect(Math.abs(line.x + line.width / 2 - (pill.x + pill.width / 2))).toBeLessThanOrEqual(1);
      expect(els.indexOf(line)).toBeLessThan(els.indexOf(committed[0]!));
      // The launch: an accent diamond.
      expect(
        shapes(els).filter((s) => s.shape === 'diamond' && s.colorPreset === 'bold'),
      ).toHaveLength(1);
    }
  });

  it('runs the milestones down a rail that never crosses a ring, the latest one in the accent', () => {
    const els = build('slide-milestone-story');
    const rings = shapes(els).filter((s) => s.shape === 'circle');
    expect(rings).toHaveLength(5);
    expect(rings.slice(0, 4).every((r) => r.fillColor === 'transparent')).toBe(true);
    expect(rings[4]!.colorPreset).toBe('bold');
    const rail = shapes(els).filter((s) => s.shape === 'square' && s.width < s.height);
    expect(rail).toHaveLength(4);
    for (const seg of rail) {
      for (const r of rings) {
        const overlaps = seg.y < r.y + r.height && r.y < seg.y + seg.height;
        expect(overlaps, seg.id).toBe(false);
      }
    }
    // The years quieter, all but the latest.
    const years = texts(els).filter((t) => /^20\d\d$/.test(t.label ?? ''));
    expect(years.map((y) => y.opacity === undefined)).toEqual([false, false, false, false, true]);
  });

  it('leads Now, Next, Later with Now on a card and a solid pill, Later quieter', () => {
    const els = build('slide-horizons');
    expect(labelled(els, 'NOW')[0]!.colorPreset).toBe('bold');
    expect(labelled(els, 'NEXT')[0]!.colorPreset).toBe('soft');
    expect(labelled(els, 'LATER')[0]!.fillColor).toBe('transparent');
    expect(texts(els).find((t) => t.label === 'Client portal')!.opacity).toBeUndefined();
    expect(texts(els).find((t) => t.label === 'Contractor app')!.opacity).toBeLessThan(1);
  });

  it('spans each workstream with a real progress bar on its weeks, the late one in the accent pill', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-gantt-plan', box);
      const bars = shapes(els).filter((s) => s.shape === 'progress-bar');
      expect(bars.map((b) => b.progress)).toEqual([100, 80, 40, 30, 0]);
      for (const b of bars) {
        expect(b.progressHidePercent).toBe(true);
        // One element per span, so it moves as one: its track in the Tinted preset, which reads on a dark page.
        expect(b.colorPreset).toBe('tinted');
        expect(
          shapes(els).filter((s) => s !== b && s.x === b.x && s.width === b.width),
          b.id,
        ).toEqual([]);
      }
      // Today's line is drawn before every bar, so it runs under their fills.
      const line = els.findIndex((el) => el.type === 'shape' && el.colorPreset === 'slate');
      expect(line).toBeLessThan(els.indexOf(bars[0]!));
      // The bars start in week order.
      expect(bars.map((b) => b.x)).toEqual([...bars.map((b) => b.x)].sort((a, b) => a - b));
      const late = shapes(els).filter((s) => s.colorPreset === 'bold' && s.shape === 'square');
      expect(late.map((s) => s.label)).toEqual(['3 DAYS LATE']);
      expect(labelled(els, 'TODAY')).toHaveLength(1);
      expect(shapes(els).filter((s) => s.shape === 'diamond')).toHaveLength(1);
    }
  });

  it('sets the countdown’s days largest, and the next gate alone in the accent', () => {
    const els = build('slide-countdown');
    const days = texts(els).find((t) => t.label === '38')!;
    for (const t of texts(els)) {
      if (t !== days) expect(t.textScale ?? 0).toBeLessThan(days.textScale!);
    }
    expect(
      shapes(els)
        .filter((s) => s.colorPreset === 'bold')
        .map((s) => s.label),
    ).toEqual(['24 SEP']);
    expect(
      shapes(els)
        .filter((s) => s.colorPreset === 'soft')
        .map((s) => s.label),
    ).toEqual(['6 OCT', '14 OCT']);
  });

  it('draws the next key date’s tile in the accent, its words in near white', () => {
    const els = build('slide-key-dates');
    const tiles = shapes(els).filter((s) => s.shape === 'square' && s.borderRadius === 'lg');
    expect(tiles).toHaveLength(4);
    expect(tiles.map((t) => t.colorPreset === 'bold')).toEqual([false, true, false, false]);
    const onAccent = texts(els).filter((t) => t.textColor);
    expect(onAccent.map((t) => t.label)).toEqual(['30', 'SEP']);
    expect(new Set(onAccent.map((t) => t.textColor))).toEqual(new Set(['#fbfcfd']));
  });

  it('bands the phases with the current one solid, gates at their ends and we are here over it', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-phase-band', box);
      const current = labelled(els, 'Build')[0]!;
      expect(current.colorPreset).toBe('bold');
      expect(labelled(els, 'Discover')[0]!.colorPreset).toBe('soft');
      expect(labelled(els, 'Roll out')[0]!.fillColor).toBe('transparent');
      const gates = shapes(els).filter(
        (s) => s.shape === 'diamond' && s.y < current.y + current.height,
      );
      expect(gates.map((g) => g.colorPreset ?? 'outline')).toEqual(['slate', 'slate', 'outline']);
      const here = labelled(els, 'WE ARE HERE')[0]!;
      expect(here.x).toBeGreaterThan(current.x);
      expect(here.x + here.width / 2).toBeLessThan(current.x + current.width);
      expect(here.y + here.height).toBeLessThanOrEqual(current.y);
    }
  });

  it('is the whole Time category, at least six jobs, with names of its own', () => {
    const time = SLIDE_LAYOUTS.filter((l) => l.category === 'time');
    expect(time.map((l) => l.id)).toEqual(TIME_SLIDE_LAYOUTS.map((l) => l.id));
    expect(time.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.label)).size).toBe(SLIDE_LAYOUTS.length);
    for (const gone of [
      'slide-timeline',
      'slide-milestones',
      'slide-roadmap',
      'slide-now-next-later',
      'slide-project-plan',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
});
