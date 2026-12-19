import { describe, expect, it } from 'vitest';
import { barCategoriesFor } from './bar-categories';
import { flyoutGroups } from './category-flyout-groups';
import { tilesForCategory } from './palette-tile-defs';
import { paletteCategoriesFor } from './palette-layouts';
import { FACILITATE_CATEGORY_ID, FACILITATE_GROUP_IDS } from './facilitate-category';
import type { EditorMode } from '@livediagram/document';

// What the category bar offers (docs/specs/007-editor/toolbar-layout.md "The category bar").

const bar = (mode: EditorMode) =>
  barCategoriesFor(
    paletteCategoriesFor(mode).map((c) => ({ ...c, content: null })),
    (groups) => groups.map((g) => g.id).join(','),
  );

describe('the category bar’s categories', () => {
  it('drops Popular and offers Text, Draw, Diagrams and Containers apart in Diagram', () => {
    // My shapes is in the layout; the palette leaves it out until the Library holds an item to place.
    expect(bar('diagram').map((c) => c.id)).toEqual([
      'shapes',
      'my-shapes',
      'write',
      'draw',
      'concepts',
      'layout',
      // Tech and Brands are the Icons category's sides (Work Tracker 1910).
      'icons',
    ]);
  });

  // docs/specs/007-editor/toolbar-layout.md "What is on it": Draw holds only what a stroke or a drag makes.
  it('keeps the words and comments out of Draw', () => {
    for (const mode of ['diagram', 'workshop'] as const) {
      const draw = bar(mode).find((c) => c.id === 'draw')!;
      expect(draw.label).toBe('Draw');
      for (const id of draw.tiles!.map((t) => t.id))
        expect(id, `${mode} ${id}`).toMatch(
          /^tools:(pencil|shape-pen|highlighter|polygon|arrow|line)$/,
        );
    }
  });

  // docs/specs/010-palette/build-category.md "In Diagram: Diagrams and Layout".
  // Since 2026-11-19 the builders open Concepts (its Diagrams group) and Entity sits in Layout's Infrastructure tile.
  it('offers every Build tile in Diagram through Layout or Concepts, each once', () => {
    const cats = bar('diagram');
    const ids = (id: string) => cats.find((c) => c.id === id)!.tiles!.map((t) => t.id);
    // A tile, or a tile offered in a Layout tile's popover (Infrastructure holds the C4 tiles and the Entity).
    const inPopovers = cats
      .find((c) => c.id === 'layout')!
      .tiles!.flatMap((t) => (t.variants ?? []).map((v) => v.id));
    // Diagrams is its gallery on the bar (no tiles of its own there): its tiles are the layout's.
    const concepts = paletteCategoriesFor('diagram')
      .find((c) => c.id === 'concepts')!
      .tiles!.map((t) => t.id);
    const placed = [...ids('layout'), ...concepts, ...inPopovers];
    expect(cats.map((c) => c.id)).not.toContain('build');
    expect(cats.map((c) => c.id)).not.toContain('diagrams');
    for (const tile of tilesForCategory('build'))
      expect(
        placed.filter((id) => id === tile.id),
        tile.id,
      ).toHaveLength(1);
  });

  it('heads the Diagram flyouts’ groups', () => {
    const tilesOf = (id: string) =>
      bar('diagram').find((c) => c.id === id)!.tiles ??
      paletteCategoriesFor('diagram').find((c) => c.id === id)!.tiles!;
    const groups = (id: string) => flyoutGroups(id, tilesOf(id)).map((g) => g.title);
    expect(groups('write')).toEqual(['Words', 'Notes', 'Comments']);
    expect(groups('draw')).toEqual(['Pens', 'Outlines']);
    expect(groups('layout')).toEqual(['Grouping', 'Parts', 'Pictures', 'Files']);
    expect(groups('concepts')).toEqual(['Structures', 'Layers', 'Process', 'Relationships']);
  });

  // docs/specs/010-palette/palette-top-level-categories.md "Diagrams" (Work Tracker 1922): its flyout is its gallery.
  it('shows Diagrams as its gallery of previews rather than its tiles', () => {
    const diagrams = bar('diagram').find((c) => c.id === 'concepts')!;
    expect(diagrams.label).toBe('Diagrams');
    expect(diagrams.tiles).toBeNull();
    expect(bar('diagram').find((c) => c.id === 'layout')!.tiles).not.toBeNull();
  });

  // Work Tracker 1987: Ask folded into Session, renamed Polls & Votes and Facilitate.
  it('gathers every Workshop Collaborate category into Facilitate, Polls & Votes first, where Ask stood', () => {
    const cats = bar('workshop');
    expect(cats.map((c) => c.id)).toEqual([
      'shapes',
      'my-shapes',
      'write',
      'draw',
      'layout',
      FACILITATE_CATEGORY_ID,
      'icons',
      'data',
    ]);
    const facilitate = cats.find((c) => c.id === FACILITATE_CATEGORY_ID)!;
    expect(facilitate.label).toBe('Facilitate');
    expect(facilitate.tiles).toBeNull();
    // Its body is drawn from the groups it gathered, in order, Polls & Votes first.
    expect(FACILITATE_GROUP_IDS[0]).toBe('collab-ask');
    expect(facilitate.content).toBe(FACILITATE_GROUP_IDS.join(','));
  });

  // Work Tracker 1641: a name says what is inside, in at most two words, and shows once on a bar, apart from a
  // mode's name ("Draw") and from the heads of its own flyout's groups.
  it('names every category for what it holds, once, in at most two words', () => {
    for (const mode of ['diagram', 'workshop'] as const) {
      const labels = bar(mode).map((c) => c.label);
      expect(new Set(labels).size, mode).toBe(labels.length);
      for (const label of labels) {
        expect(label.split(' ').length, `${mode} ${label}`).toBeLessThanOrEqual(2);
        expect(label, mode).not.toMatch(/&/);
        // Never the name of a mode the bar shows in. Draw is a mode too, but the bar never shows in Draw mode, and the
        // owner named the category Draw (Work Tracker 1921; palette-top-level-categories.md "Names that say what is
        // inside").
        expect(['Diagram', 'Workshop'], `${mode} ${label}`).not.toContain(label);
      }
      for (const c of bar(mode).filter((x) => x.tiles))
        expect(
          flyoutGroups(c.id, c.tiles!).map((g) => g.title),
          `${mode} ${c.label}`,
        ).not.toContain(c.label);
    }
  });
});
