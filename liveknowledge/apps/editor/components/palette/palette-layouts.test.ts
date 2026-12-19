import { describe, expect, it } from 'vitest';
import { PALETTE_CATEGORIES } from './palette-categories';
import { CATALOGUE_CATEGORIES, PALETTE_LAYOUT, paletteCategoriesFor } from './palette-layouts';

// The palette's one layout (docs/specs/007-editor/toolbar-layout.md): what a drawing is drawn with.
const ids = () => paletteCategoriesFor().map((c) => c.id);
const tileIds = (category: string) =>
  paletteCategoriesFor()
    .find((c) => c.id === category)!
    .tiles!.map((t) => t.id);

describe('palette layout', () => {
  it('names only known categories, once each, and gives a catalogue no tiles', () => {
    const known = new Set(PALETTE_CATEGORIES.map((c) => c.id));
    const seen = PALETTE_LAYOUT.categories.map((e) => e.id);
    expect(new Set(seen).size).toBe(seen.length);
    for (const e of PALETTE_LAYOUT.categories) expect(known.has(e.id), e.id).toBe(true);
    for (const c of paletteCategoriesFor()) {
      if (CATALOGUE_CATEGORIES.has(c.id)) expect(c.tiles, c.id).toBeNull();
    }
  });

  it('offers what a drawing is drawn with, and no Components, Library, Media or Data', () => {
    expect(ids()).toEqual(['shapes', 'write', 'concepts', 'icons']);
  });

  it('offers every mark in the one Icons category, with no Brands category (Work Tracker 1910)', () => {
    const ids = paletteCategoriesFor().map((c) => c.id);
    expect(ids).toContain('icons');
    expect(ids).not.toContain('brands');
    expect(ids).not.toContain('technology');
  });

  it('files the Sankey last in Concepts, and keeps Write to its notes', () => {
    expect(tileIds('concepts')).toContain('tools:timeline');
    expect(tileIds('concepts').at(-1)).toBe('tools:sankey');
    expect(tileIds('write')).toEqual([
      'tools:text-title',
      'tools:text-subtitle',
      'tools:text-heading',
      'tools:text-subheading',
      'tools:text-paragraph',
      'tools:text-quote',
      'tools:sticky',
      'tools:pointer-note',
    ]);
  });

  it('leaves mind nodes, lanes, frames and entities out', () => {
    const everywhere = paletteCategoriesFor().flatMap((c) => (c.tiles ?? []).map((t) => t.id));
    for (const id of ['tools:mind-node', 'tools:lane', 'tools:entity']) {
      expect(everywhere, id).not.toContain(id);
    }
    expect(ids()).not.toContain('build');
  });

  it('shares no tile between two categories', () => {
    const seen = new Map<string, string>();
    for (const c of paletteCategoriesFor()) {
      for (const t of c.tiles ?? []) {
        expect(seen.get(t.id), `${t.id} in ${c.id}`).toBeUndefined();
        seen.set(t.id, c.id);
      }
    }
  });
});
