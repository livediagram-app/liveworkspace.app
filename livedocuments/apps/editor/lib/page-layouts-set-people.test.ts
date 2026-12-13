import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from '@livedocuments/document';
import { PAGE_LAYOUTS } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": the People and Ideas set.
const TALL = { x: 0, y: 0, width: 683, height: 1000 };
const WIDE = { x: 0, y: 0, width: 1000, height: 683 };
const STORY = { x: 0, y: 0, width: 929, height: 1769 };
const build = (id: string, box = TALL) => PAGE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[], kind: string) =>
  els.filter((e): e is ShapeElement => e.type === 'shape' && e.shape === kind);
const labels = (els: Element[]) => els.map((e) => ('label' in e ? (e.label ?? '') : ''));

const IDS = ['org-chart', 'meet-the-speakers', 'persona'];

describe('People and Ideas layouts', () => {
  it('are filed under the category of their job, each with its own label', () => {
    // Work Tracker 1728: the eleven categories file each by its job.
    expect(IDS.map((id) => [id, PAGE_LAYOUTS.find((l) => l.id === id)!.category])).toEqual([
      ['org-chart', 'design'],
      ['meet-the-speakers', 'closing'],
      ['persona', 'detail'],
    ]);
    const people = PAGE_LAYOUTS.filter((l) => IDS.includes(l.id));
    expect(new Set(people.map((l) => l.label)).size).toBe(IDS.length);
  });

  it('org chart: a lead over three crews, joined by lines', () => {
    const els = build('org-chart');
    expect(labels(els)).toEqual(expect.arrayContaining(['Hannah Brooks', 'Marcus Bell']));
    // The lead's card and three crew cards.
    expect(shapes(els, 'square').filter((e) => e.height > 100)).toHaveLength(4);
    // A story page closes on the team's numbers.
    expect(shapes(build('org-chart', STORY), 'stat-row')).toHaveLength(1);
    expect(shapes(els, 'stat-row')).toHaveLength(0);
  });

  it('speakers: four photos with times, four across when wide, two when tall', () => {
    const rows = (box: typeof TALL) =>
      new Set(
        build('meet-the-speakers', box)
          .filter((e) => e.type === 'image')
          .map((e) => (e.type === 'image' ? e.y : 0)),
      ).size;
    expect(rows(WIDE)).toBe(1);
    expect(rows(TALL)).toBe(2);
    expect(shapes(build('meet-the-speakers'), 'stadium')).toHaveLength(4);
    expect(shapes(build('meet-the-speakers'), 'banner')).toHaveLength(1);
  });

  it('persona: a quote, goals and frustrations, and two traits', () => {
    for (const box of [TALL, WIDE]) {
      const els = build('persona', box);
      expect(shapes(els, 'speech-bubble')).toHaveLength(1);
      expect(labels(els)).toEqual(expect.arrayContaining(['Goals', 'Frustrations']));
      expect(shapes(els, 'progress-bar')).toHaveLength(2);
    }
  });
});
