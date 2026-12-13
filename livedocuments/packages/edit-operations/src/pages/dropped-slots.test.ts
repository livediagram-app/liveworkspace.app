import { describe, expect, it } from 'vitest';
import {
  elementsOnPage,
  layOutPages,
  pagesOf,
  type Element,
  type Tab,
} from '@livedocuments/document';
import { applyPageChanges } from './page-changes';
import { DROPPED_SLOT, markDropped, withoutDroppedSlots } from './dropped-slots';

// docs/specs/007-editor/describe-a-page.md "Every kind": a slot the words leave empty goes from the page, with its
// card, its dot, or its stat, never keeping the layout's sample.
const tabOf = (kind: 'slide' | 'infographic'): Tab =>
  ({
    id: 't',
    name: 'T',
    elements: [],
    pages: [
      kind === 'slide'
        ? { id: 'p1', kind: 'slide', size: 'slide-16x9', orientation: 'landscape' }
        : { id: 'p1', kind: 'infographic', orientation: 'portrait' },
    ],
  }) as unknown as Tab;

const laid = (
  kind: 'slide' | 'infographic',
  layout: string,
  text: Parameters<typeof markDropped>[0],
) => {
  const out = applyPageChanges(tabOf(kind), [
    { op: 'layout', page: 'p1', layout, text: markDropped(text) },
  ]);
  if ('refusal' in out) throw new Error(out.refusal.message);
  return withoutDroppedSlots(out.tab);
};
const on = (tab: Tab) =>
  elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), 'p1') as (Element &
    Record<string, unknown>)[];
const words = (tab: Tab) =>
  on(tab).flatMap((el) => (typeof el.label === 'string' && el.label ? [el.label] : []));

describe('dropped slots', () => {
  it('marks only empty words, and leaves a table as given', () => {
    expect(
      markDropped({ title: ' ', subtitle: 'Sub', body: ['', 'b'], table: [['', 'x']] }),
    ).toEqual({
      title: DROPPED_SLOT,
      subtitle: 'Sub',
      body: [DROPPED_SLOT, 'b'],
      table: [['', 'x']],
    });
    expect(markDropped({})).toEqual({});
  });

  // The Persona's stat row (Key Stats left the catalogue in Work Tracker 1744, Profile in 1748).
  it('takes one figure of three off a stat row: its last stat goes, never "N/A" or a sample', () => {
    const tab = laid('infographic', 'persona', {
      title: 'Sam Patel',
      subtitle: 'Head of Research',
      figures: ['“', '9', ''],
      body: [
        'Acme · Who we build for',
        'Persona 2 of 3',
        'I want one place for what customers tell us.',
        'Goals',
        'Hear every customer',
        'Share what we learn',
        'Plan with evidence',
        'Frustrations',
        'Notes in ten places',
        'Calls with no summary',
        'Findings lost by Friday',
        'Years here',
        '120',
        'Interviews run',
        '',
      ],
    });
    const stats = on(tab)
      .filter((el) => Array.isArray(el.stats))
      .flatMap((el) => el.stats as { value: string; caption: string }[]);
    expect(stats.map((s) => s.value)).toEqual(['9', '120']);
    expect(stats.map((s) => s.caption)).toEqual(['Years here', 'Interviews run']);
    const all = words(tab).join(' ');
    expect(all).toContain('Sam Patel');
    expect(all).not.toContain('Countries');
    expect(all).not.toContain(DROPPED_SLOT);
  });

  // The Report Cover's figures (Facts Grid left the catalogue, Work Tracker 1744).
  it('takes a report cover’s unused figures off with their captions, and keeps the heading', () => {
    const tab = laid('infographic', 'report-cover', {
      body: ['Hartley Bee Trust', 'Annual review', 'bee species', '', '', 'hartleybees.org'],
      title: 'A year for the bees',
      subtitle: 'What forty new hives did for the valley.',
      figures: ['2027', '20,000', '', ''],
    });
    const all = words(tab);
    expect(all).toContain('Hartley Bee Trust');
    expect(all).toContain('20,000');
    expect(all).not.toContain('communities supported');
    expect(all).not.toContain('12,400');
    expect(all.join(' ')).not.toContain(DROPPED_SLOT);
  });

  it('drops a bullet with its dot, and leaves a tab with no marks as it is', () => {
    const bullets = (count: number) =>
      on(
        laid('slide', 'slide-key-points', {
          title: 'Plan',
          bullets: Array.from({ length: count }, (_, i) => (i < 2 ? `Point ${i}` : '')),
        }),
      ).filter((el) => el.type === 'shape' && el.shape === 'circle').length;
    expect(bullets(6)).toBeLessThanOrEqual(2);
    const plain = tabOf('slide');
    expect(withoutDroppedSlots(plain)).toBe(plain);
  });

  // A card a dropped figure sat in (Facts Grid's, before it left in Work Tracker 1744): emptied of words, it goes with
  // the icon drawn inside it; a card still holding words stays.
  it('takes off a card left without words, with what is drawn inside it', () => {
    const box = (id: string, x: number, extra: Record<string, unknown> = {}) => ({
      id,
      type: 'shape',
      shape: 'square',
      x,
      y: 0,
      width: 100,
      height: 100,
      ...extra,
    });
    const text = (id: string, x: number, label: string) => ({
      id,
      type: 'text',
      x: x + 10,
      y: 40,
      width: 80,
      height: 20,
      label,
    });
    const tab = {
      ...tabOf('infographic'),
      elements: [
        box('card1', 0),
        box('icon1', 10, { shape: 'icon', width: 20, height: 20 }),
        text('fig1', 0, DROPPED_SLOT),
        box('card2', 200),
        text('fig2', 200, DROPPED_SLOT),
        text('cap2', 200, 'Kept'),
        box('card3', 400),
      ],
    } as unknown as Tab;
    expect(withoutDroppedSlots(tab).elements.map((el) => el.id)).toEqual([
      'card2',
      'cap2',
      'card3',
    ]);
  });

  it('clears a half-marked row and keeps a compound with rows left', () => {
    const tab = {
      ...tabOf('slide'),
      elements: [
        {
          id: 's',
          type: 'shape',
          shape: 'stat-row',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          stats: [
            { value: '1', caption: DROPPED_SLOT },
            { value: DROPPED_SLOT, caption: DROPPED_SLOT },
            { value: DROPPED_SLOT, caption: '' },
          ],
          processSteps: ['a', DROPPED_SLOT],
          checklistItems: [{ text: DROPPED_SLOT }, { text: 'keep' }, 'odd'],
          conceptRows: [{ label: 'L', note: DROPPED_SLOT }],
        },
        { id: 'img', type: 'shape', shape: 'square', label: DROPPED_SLOT, stats: [{ value: 'x' }] },
      ],
    } as unknown as Tab;
    const [el] = withoutDroppedSlots(tab).elements as unknown as Record<string, unknown>[];
    expect(el!.stats).toEqual([{ value: '1', caption: '' }]);
    expect(el!.processSteps).toEqual(['a']);
    expect(el!.checklistItems).toEqual([{ text: 'keep' }, 'odd']);
    expect(el!.conceptRows).toEqual([{ label: 'L', note: '' }]);
    const allGone = {
      ...tab,
      // Placed, with no size of its own: the box it leaves is a point.
      elements: [
        { id: 'p', type: 'shape', shape: 'process', x: 0, y: 0, processSteps: [DROPPED_SLOT] },
      ],
    } as unknown as Tab;
    expect(withoutDroppedSlots(allGone).elements).toEqual([]);
    // Not yet placed (no box): a marked text first on the tab, with nothing before it, and an emptied compound.
    const unplaced = {
      ...tab,
      elements: [
        { id: 'a', type: 'text', label: DROPPED_SLOT },
        { id: 'c', type: 'shape', shape: 'process', processSteps: [DROPPED_SLOT] },
        { id: 'k', type: 'text', label: 'Kept' },
      ],
    } as unknown as Tab;
    expect(withoutDroppedSlots(unplaced).elements.map((el) => el.id)).toEqual(['k']);
  });
});
