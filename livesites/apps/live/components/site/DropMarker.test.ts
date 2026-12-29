import { describe, expect, it } from 'vitest';
import { dropWords } from './DropMarker';
import { addMenuRows } from './AddSectionMenu';
import { SAVED_CATEGORY } from './bar/site-bar-categories';
import { SITE_GALLERIES } from './bar/site-galleries';

describe('dropWords', () => {
  it('names the section a drop goes before, else the end', () => {
    const own = [{ kind: 'hero' as const }, { kind: 'features' as const }];
    expect(dropWords(own, 0)).toBe('Drops Before Hero');
    expect(dropWords(own, 1)).toBe('Drops Before Features');
    expect(dropWords(own, 2)).toBe('Drops at the End');
    expect(dropWords([], 0)).toBe('Drops at the End');
  });
});

describe('addMenuRows', () => {
  it("lists the bar's galleries with their kinds, then Connected and Concepts, then Saved when there is one", () => {
    const rows = addMenuRows(0);
    expect(rows.map((r) => r.id)).toEqual([
      ...SITE_GALLERIES.map((g) => g.id),
      'connected',
      'concepts',
    ]);
    expect(rows.find((r) => r.id === 'concepts')!.kinds).toBe('Layers, Process, Relationships');
    expect(rows.find((r) => r.id === 'proof')!.kinds).toBe('Testimonials, Logos, Stats');
    expect(rows.some((r) => r.id === SAVED_CATEGORY)).toBe(false);
    expect(addMenuRows(1).at(-1)).toMatchObject({ id: SAVED_CATEGORY, kinds: '1 component' });
    expect(addMenuRows(2).at(-1)!.kinds).toBe('2 components');
  });
});
