// Words carried into a new layout by role (docs/specs/007-editor/pages-mode.md "Content carries over", Work Tracker
// 1763), across the real catalogues: switching between layouts of different shapes in every category never loses a
// word, never puts words into a label unless they were one, and never shrinks them to unreadable.
import { describe, expect, it } from 'vitest';
import { labelFontPx, type Element, type TextElement } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { LAYOUT_CATEGORIES } from './layout-categories';
import { carryPageContent, isLabelText, textRoles } from './page-layout-carry';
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
  const slotRoles = textRoles(placed.filter(isText));
  const fromRoles = textRoles(page.filter(isText));
  // In order: the items' headings land in the headings in reading order, and their details in the
  // details, so an item's heading stays with its detail.
  const fromOrder = [...fromRoles.keys()];
  const byId = new Map(out.map((el) => [el.id, el]));
  for (const role of ['head', 'detail'] as const) {
    const landed = [...slotRoles]
      .filter(([, r]) => r === role)
      .map(([slot]) => byId.get(slot.id) as TextElement)
      .map((now) =>
        fromOrder.findIndex(
          (el) =>
            el.label === now.label && fromRoles.get(el) === role && /~\d+$/.test(now.label ?? ''),
        ),
      )
      .filter((i) => i >= 0);
    expect(landed, `${where}: ${role}s out of order`).toEqual([...landed].sort((a, b) => a - b));
  }
  placed.forEach((slot, i) => {
    const now = out[i]!;
    if (!isText(slot) || !isText(now)) return;
    const from = written.get(now.label ?? '');
    if (!from || !/~\d+$/.test(now.label ?? '')) return;
    // Nothing lands in a label unless it was one.
    if (slotRoles.get(slot) === 'label')
      expect(fromRoles.get(from), `${where}: "${now.label}" in a label`).toBe('label');
    // Never shrunk to unreadable: 60% of the place's size at the least (a title, down to the large
    // size), and 14 px.
    const least = slotRoles.get(slot) === 'title' ? Math.min(0.6 * px(slot), 32) : 0.6 * px(slot);
    const floor = Math.min(px(slot), Math.max(least, 14));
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

const ordered = (page: Element[], to: PageLayoutId, box: typeof TALL, role: 'head' | 'detail') => {
  const placed = pageLayoutById(to).build(box);
  const out = carryPageContent(page, placed, box);
  const byId = new Map(out.map((el) => [el.id, el as TextElement]));
  return [...textRoles(placed.filter(isText))]
    .filter(([, r]) => r === role)
    .map(([slot]) => byId.get(slot.id)!.label ?? '');
};

describe('items keep their order between layouts (the browser check, 14 December)', () => {
  it('carries Key Points into Structure: the title, then the points and their reasons in order', () => {
    const page = filled('slide-key-points', WIDE);
    const roles = textRoles(page.filter(isText));
    const of = (role: string) => [...roles].filter(([, r]) => r === role).map(([el]) => el.label);
    const placed = pageLayoutById('slide-structure').build(WIDE);
    const out = carryPageContent(page, placed, WIDE);
    const titleSlot = [...textRoles(placed.filter(isText))].find(([, r]) => r === 'title')![0];
    expect((out.find((el) => el.id === titleSlot.id) as TextElement).label).toBe(of('title')[0]);
    expect(of('head')).toHaveLength(4);
    expect(ordered(page, 'slide-structure', WIDE, 'head').slice(0, 4)).toEqual(of('head'));
    expect(ordered(page, 'slide-structure', WIDE, 'detail').slice(0, 4)).toEqual(of('detail'));
  });

  it('carries a Meeting Agenda title and three items into Contents: the title, then rows one to three', () => {
    const built = pageLayoutById('meeting-agenda').build(TALL);
    const roles = textRoles(built.filter(isText));
    const title = [...roles].find(([, r]) => r === 'title')![0];
    const items = [...roles]
      .filter(([el, r]) => r === 'head' && el.width > 300)
      .slice(0, 3)
      .map(([el]) => el);
    const typed = new Map([title, ...items].map((el, i) => [el.id, `Typed ${i} ~${i}`]));
    const page = built.map((el) => (typed.has(el.id) ? { ...el, label: typed.get(el.id)! } : el));
    const placed = pageLayoutById('contents').build(TALL);
    const out = carryPageContent(page, placed, TALL);
    const slotRoles = textRoles(placed.filter(isText));
    const labelOfSlot = (slot: TextElement) =>
      (out.find((el) => el.id === slot.id) as TextElement).label;
    expect(labelOfSlot([...slotRoles].find(([, r]) => r === 'title')![0])).toBe('Typed 0 ~0');
    // The lead under Contents keeps its own words: nothing typed was a lead.
    expect(labelOfSlot([...slotRoles].find(([, r]) => r === 'lead')![0])).not.toMatch(/Typed/);
    expect(ordered(page, 'contents', TALL, 'head').slice(0, 3)).toEqual([
      'Typed 1 ~1',
      'Typed 2 ~2',
      'Typed 3 ~3',
    ]);
    expect(out).toHaveLength(placed.length);
  });

  it('keeps the order the other way too: Structure into Key Points, Contents into Meeting Agenda', () => {
    checkCarry(filled('slide-structure', WIDE), 'slide-key-points', WIDE);
    checkCarry(filled('contents', TALL), 'meeting-agenda', TALL);
    checkCarry(filled('meeting-agenda', TALL), 'contents', TALL);
  });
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
    const page = filled('slide-key-points', WIDE);
    const placed = pageLayoutById('slide-structure').build(WIDE);
    const out = carryPageContent(page, placed, WIDE);
    for (const el of out.filter(isText)) expect(px(el), el.label).toBeGreaterThanOrEqual(14);
    checkCarry(page, 'slide-structure', WIDE);
  });
});
