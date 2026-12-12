import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { PAGE_LAYOUTS } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": the Explainers layouts left after the Content ones were rebuilt
// (Work Tracker 1741, page-layouts-set-content.test.ts in the templates package), each a page that teaches one thing.
// A4's content boxes, portrait and landscape, and a square's.
const TALL = { x: 0, y: 0, width: 682, height: 1011 };
const WIDE = { x: 0, y: 0, width: 1011, height: 682 };
const SQUARE = { x: 0, y: 0, width: 928, height: 928 };

const IDS = ['explain-how-it-works', 'explain-anatomy', 'explain-formula'] as const;

const layout = (id: (typeof IDS)[number]) => PAGE_LAYOUTS.find((l) => l.id === id)!;
const kinds = (els: Element[]) =>
  els.map((e) => (e.type === 'shape' ? e.shape : e.type)).filter(Boolean);

describe('explainer layouts', () => {
  it('are filed under the category of their job, with Title Case labels', () => {
    // Work Tracker 1728: the eleven categories file each by its job.
    expect(IDS.map((id) => [id, PAGE_LAYOUTS.find((l) => l.id === id)!.category])).toEqual([
      ['explain-how-it-works', 'steps'],
      ['explain-anatomy', 'design'],
      ['explain-formula', 'design'],
    ]);
    for (const l of PAGE_LAYOUTS.filter((p) => (IDS as readonly string[]).includes(p.id))) {
      expect(l.label).toMatch(/^[A-Z][a-z]*( (and|[A-Z][a-z]*))*$/);
      expect(l.description).not.toMatch(/\u2014/);
    }
  });

  it('How It Works puts a numbered hotspot on its image for each step of its key', () => {
    for (const page of [TALL, WIDE, SQUARE]) {
      const els = layout('explain-how-it-works').build(page);
      expect(els.filter((e) => e.type === 'image')).toHaveLength(1);
      // Four hotspots and four key discs.
      for (const n of ['1', '2', '3', '4']) {
        expect(els.filter((e) => e.type === 'shape' && e.label === n)).toHaveLength(2);
      }
    }
  });

  it('Anatomy joins each of its six labels to a spot on the image by a headless leader', () => {
    const els = layout('explain-anatomy').build(TALL);
    const leaders = els.filter((e) => e.type === 'arrow');
    expect(leaders).toHaveLength(6);
    for (const a of leaders) expect(a.type === 'arrow' && a.arrowEnds).toBe('none');
  });

  it('Formula Explained leads each term to its meaning only where they sit in a row', () => {
    const lines = (page: typeof TALL) =>
      layout('explain-formula')
        .build(page)
        .filter((e) => e.type === 'arrow').length;
    expect(lines(WIDE)).toBe(4);
    expect(lines(SQUARE)).toBe(4);
    expect(lines(TALL)).toBe(0);
    expect(kinds(layout('explain-formula').build(TALL))).toContain('bar-chart');
  });
});
