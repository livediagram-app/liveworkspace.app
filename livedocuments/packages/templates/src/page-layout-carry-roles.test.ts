// Words carried into a new layout by role (docs/specs/007-editor/pages-mode.md "Content carries over", Work Tracker
// 1763), across the real catalogues: switching between layouts of different shapes in every category never loses a
// word, never puts words into a label unless they were one, and never shrinks them to unreadable.
import { describe, expect, it } from 'vitest';
import { labelFontPx, type Element, type TextElement } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { LAYOUT_CATEGORIES } from './layout-categories';
import { carryPageContent, isLabelText } from './page-layout-carry';
import { PAGE_LAYOUTS, type PageLayoutId } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

const TALL = { x: 0, y: 0, width: 760, height: 1075 };
const WIDE = { x: 0, y: 0, width: 1700, height: 956 };

const isText = (el: Element): el is TextElement => el.type === 'text';
const px = (el: TextElement) => labelFontPx(el.textSize) * (el.textScale ?? 1);
// A figure ("73%", "08:30") is its own role: a figure place set small takes figures, not labels.
const isFigure = (label: string) =>
  label.length <= 12 && /\d/.test(label) && !/\p{L}{3,}/u.test(label);
const isLabelPlace = (el: TextElement) => isLabelText(el) && !isFigure((el.label ?? '').trim());

/** The layout with every text of it written over by the person (its words with a mark of their own). */
function filled(id: PageLayoutId, box: typeof TALL): Element[] {
  return pageLayoutById(id)
    .build(box)
    .map((el, i) =>
      isText(el) && /[\p{L}\p{N}]/u.test(el.label ?? '')
        ? { ...el, label: `${el.label} ~${i}` }
        : el,
    );
}

/** Each carry rule, checked on one switch: from `page` (written) into layout `to`. */
function checkCarry(page: Element[], to: PageLayoutId, box: typeof TALL) {
  const placed = pageLayoutById(to).build(box);
  const out = carryPageContent(page, placed, box);
  const where = `into ${to}`;
  // Its own elements, same ids and order, and at most the one box of kept words after them.
  expect(
    out.slice(0, placed.length).map((el) => el.id),
    where,
  ).toEqual(placed.map((el) => el.id));
  expect(out.length - placed.length, where).toBeLessThanOrEqual(1);
  const written = new Map(page.filter(isText).map((el) => [el.label ?? '', el]));
  // Never lost: every written word shows somewhere, as a whole line.
  const lines = new Set(out.filter(isText).flatMap((el) => (el.label ?? '').split('\n')));
  for (const [label, el] of written) {
    if (!/~\d+$/.test(label)) continue;
    expect(lines.has(label), `${where}: "${label}" (from ${el.id})`).toBe(true);
  }
  placed.forEach((slot, i) => {
    const now = out[i]!;
    if (!isText(slot) || !isText(now)) return;
    const from = written.get(now.label ?? '');
    if (!from || !/~\d+$/.test(now.label ?? '')) return;
    // Nothing lands in a label unless it was one.
    if (isLabelPlace(slot))
      expect(isLabelText(from), `${where}: "${now.label}" in a label`).toBe(true);
    // Never shrunk to unreadable: 60% of the place's size at the least, and 14 px.
    const floor = Math.min(px(slot), Math.max(0.6 * px(slot), 14));
    expect(px(now), `${where}: "${now.label}" set at ${px(now)} px`).toBeGreaterThanOrEqual(
      floor - 0.01,
    );
  });
}

describe('carrying words between layouts of every category', () => {
  for (const [name, layouts, box] of [
    ['infographic', PAGE_LAYOUTS, TALL],
    ['slide', SLIDE_LAYOUTS, WIDE],
  ] as const) {
    const firstOf = LAYOUT_CATEGORIES.map((c) => layouts.find((l) => l.category === c.id)).filter(
      (l) => l !== undefined,
    );
    const lastOf = LAYOUT_CATEGORIES.map((c) =>
      layouts.findLast((l) => l.category === c.id),
    ).filter((l) => l !== undefined);
    it(`keeps every word, readable, out of labels, between ${name} layouts`, () => {
      for (const from of [...firstOf, ...lastOf]) {
        const page = filled(from.id, box);
        for (const to of firstOf) if (to.id !== from.id) checkCarry(page, to.id, box);
        for (const to of lastOf) if (to.id !== from.id) checkCarry(page, to.id, box);
      }
    });
  }
});

describe('the cases the browser checks saw (12 December)', () => {
  it('puts no Meeting Agenda item into Contents’ small capitals', () => {
    const page = filled('meeting-agenda', TALL);
    const placed = pageLayoutById('contents').build(TALL);
    const out = carryPageContent(page, placed, TALL);
    const labels = placed.filter(isText).filter(isLabelPlace);
    expect(labels.length).toBeGreaterThan(0);
    for (const slot of labels) {
      const now = out.find((el) => el.id === slot.id) as TextElement;
      const from = page.filter(isText).find((el) => el.label === now.label);
      // Its own words, or words that were a label too.
      if (from) expect(isLabelText(from), now.label).toBe(true);
    }
    checkCarry(page, 'contents', TALL);
  });

  it('never shrinks words carried into Structure’s Field card to tiny type', () => {
    const page = filled('slide-key-points' as PageLayoutId, WIDE);
    const placed = pageLayoutById('slide-structure' as PageLayoutId).build(WIDE);
    const out = carryPageContent(page, placed, WIDE);
    for (const el of out.filter(isText)) expect(px(el), el.label).toBeGreaterThanOrEqual(14);
    checkCarry(page, 'slide-structure' as PageLayoutId, WIDE);
  });
});
