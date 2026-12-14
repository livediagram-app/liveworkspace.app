import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { PAGE_LAYOUTS } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": the Posters category's layouts.
const POSTER_IDS = ['coming-soon', 'travel-poster'] as const;

const TALL = { x: 0, y: 0, width: 680, height: 960 };
const WIDE = { x: 0, y: 0, width: 960, height: 680 };
const SQUARE = { x: 0, y: 0, width: 930, height: 930 };

const build = (id: string, box: typeof TALL) => PAGE_LAYOUTS.find((l) => l.id === id)!.build(box);

describe('posters layouts', () => {
  it('are filed under the category of their job', () => {
    // Work Tracker 1728: the eleven categories file each by its job.
    expect(POSTER_IDS.map((id) => [id, PAGE_LAYOUTS.find((l) => l.id === id)!.category])).toEqual([
      ['coming-soon', 'media'],
      ['travel-poster', 'media'],
    ]);
    for (const l of PAGE_LAYOUTS.filter((p) => (POSTER_IDS as readonly string[]).includes(p.id))) {
      expect(l.label).toMatch(/^[A-Z]/);
      expect(l.description.includes(String.fromCharCode(0x2014))).toBe(false);
    }
  });

  it('carry no colours of their own', () => {
    for (const id of POSTER_IDS) {
      for (const box of [TALL, WIDE, SQUARE]) {
        for (const el of build(id, box)) {
          expect('fillColor' in el ? el.fillColor : undefined).toBeUndefined();
          expect('textColor' in el ? el.textColor : undefined).toBeUndefined();
        }
      }
    }
  });

  it('set a wide page side by side and stack a tall one', () => {
    // The teaser's key image runs down the left beside the words when wide, and across the page
    // over them when tall.
    const photo = (els: Element[]) => els.find((e) => e.type === 'image')!;
    expect(photo(build('coming-soon', WIDE)).x).toBe(WIDE.x);
    expect(photo(build('coming-soon', WIDE)).height).toBe(WIDE.height);
    expect(photo(build('coming-soon', TALL)).width).toBe(TALL.width);
  });
});
