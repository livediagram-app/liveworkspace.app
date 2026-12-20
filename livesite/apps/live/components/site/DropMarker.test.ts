import { describe, expect, it } from 'vitest';
import { dropWords } from './DropMarker';
import { addMenuRows } from './AddSectionMenu';
import { SAVED_CATEGORY } from './bar/site-bar-categories';
import { SITE_BAR_ORDER } from './bar/site-bar-model';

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
  it("lists the bar's kinds in its order, then Connected, then Saved when there is one", () => {
    const rows = addMenuRows(0);
    expect(rows.slice(0, SITE_BAR_ORDER.length).map((r) => r.id)).toEqual([...SITE_BAR_ORDER]);
    expect(rows.find((r) => r.id === 'testimonials')!.label).toBe('Testimonials');
    expect(rows.some((r) => r.id === SAVED_CATEGORY)).toBe(false);
    expect(addMenuRows(2).at(-1)!.id).toBe(SAVED_CATEGORY);
  });
});
