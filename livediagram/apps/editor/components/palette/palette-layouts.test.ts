import { openerById } from './palette-openers';
import { describe, expect, it } from 'vitest';
import { PALETTE_CATEGORIES } from './palette-categories';
import {
  CATALOGUE_CATEGORIES,
  DIVIDE,
  PALETTE_LAYOUTS,
  paletteCategoriesFor,
  paletteCategoryOffered,
  paletteLandingCategory,
  participantTiles,
} from './palette-layouts';
import { tileById, tilesForCategory } from './palette-tile-defs';

// The palette per mode (docs/specs/007-editor/editor-modes.md "The palette per mode").
const ids = (mode: 'diagram' | 'draw' | 'workshop', esBoard = false) =>
  paletteCategoriesFor(mode, { esBoard }).map((c) => c.id);
const tileIds = (mode: 'diagram' | 'draw' | 'workshop', category: string) =>
  paletteCategoriesFor(mode)
    .find((c) => c.id === category)!
    .tiles!.map((t) => t.id);

describe('palette layouts', () => {
  it('name only known categories, once each, and only known tiles', () => {
    const known = new Set(PALETTE_CATEGORIES.map((c) => c.id));
    for (const [mode, layout] of Object.entries(PALETTE_LAYOUTS)) {
      const seen = layout.categories.map((e) => e.id);
      expect(new Set(seen).size, mode).toBe(seen.length);
      for (const e of layout.categories) {
        expect(known.has(e.id), `${mode}: ${e.id}`).toBe(true);
        for (const t of e.tiles ?? [])
          if (t !== DIVIDE) expect(tileById(t) ?? openerById(t), `${mode}: ${t}`).toBeDefined();
        if (CATALOGUE_CATEGORIES.has(e.id)) expect(e.tiles, `${mode}: ${e.id}`).toBeUndefined();
      }
      expect(seen, `${mode} lands on one of its own`).toContain(layout.landing);
    }
  });

  it('gives Diagram Popular, then every category but the mock-up kit, the charts and the session kit', () => {
    expect(ids('diagram')).toEqual([
      'popular',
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

  // The Callout is a Card preset, not a Write tile (owner, 2026-11-19; docs/specs/007-editor/toolbar-layout.md).
  it("leaves the Callout out of Diagram's Write, the Card's presets offering it", () => {
    const write = paletteCategoriesFor('diagram').find((c) => c.id === 'write')!;
    expect(write.tiles!.map((t) => t.id)).not.toContain('components:callout');
    const card = paletteCategoriesFor('diagram')
      .flatMap((c) => c.tiles ?? [])
      .find((t) => t.id === 'components:card')!;
    expect(card.variants?.map((v) => v.id).join(' ')).toMatch(/callout/);
  });

  it('offers every Data tile in Workshop', () => {
    const data = tilesForCategory('data').map((t) => t.id);
    expect(tileIds('workshop', 'data')).toEqual(data);
    // The Timeline is a concept graphic (docs/specs/009-elements/concept-graphics.md "Timeline"), in Concepts.
    expect(tileIds('diagram', 'concepts')).toContain('tools:timeline');
  });

  // Comments and assigned actions belong to every mode (docs/specs/012-collaboration/workshop-mode.md).
  it("keeps the Comment panel and the Action card at the end of Diagram's Write", () => {
    const write = paletteCategoriesFor('diagram').find((c) => c.id === 'write')!;
    expect(write.tiles!.slice(-2).map((t) => t.id)).toEqual([
      'collab:comment-pin',
      'collab:action-card',
    ]);
  });

  // Workshop mode (docs/specs/012-collaboration/workshop-mode.md "The palette").
  it('gives Workshop Popular, the drawing basics, Layout, the six Collaborate categories, the decorations and the charts', () => {
    expect(ids('workshop')).toEqual([
      'popular',
      'shapes',
      'my-shapes',
      'write',
      'draw',
      'layout',
      'collab-ask',
      'collab-tools',
      'collab-record',
      'collab-react',
      'collab-mode',
      'collab-navigate',
      'icons',
      'data',
    ]);
    expect(paletteLandingCategory('workshop', false)).toBe('popular');
  });

  it("puts the session kit on Workshop's Popular as four openers", () => {
    const popular = paletteCategoriesFor('workshop').find((c) => c.id === 'popular')!;
    expect(popular.tiles!.map((t) => t.id)).toEqual([
      'shapes:square',
      'tools:sticky',
      'tools:text',
      'tools:frame',
      'tools:arrow',
      'tools:image',
      'open:collab-ask',
      'open:collab-tools',
      'open:collab-record',
      'open:collab-react',
    ]);
    // A divider of its own between the tiles and the openers, here only.
    expect(popular.tiles!.filter((t) => t.dividerAfter).map((t) => t.id)).toContain('tools:image');
    // Each opens a category Workshop offers.
    const offered = new Set(paletteCategoriesFor('workshop').map((c) => c.id));
    for (const t of popular.tiles!)
      if (t.action.type === 'open') expect(offered.has(t.action.category), t.id).toBe(true);
  });

  // Media merged into Layout (owner, 2026-11-16): Diagram and Workshop end Layout with the image and the avatar, apart
  // from its parts, then Embed File in a group of its own (Work Tracker 1375), leaving the other embeds out; no
  // divider at the very end.
  it('ends Layout with Image and Avatar, then Embed File and File, apart, and no other embeds, where Media merged in', () => {
    for (const mode of ['diagram', 'workshop'] as const) {
      const cats = paletteCategoriesFor(mode);
      expect(
        cats.some((c) => c.id === 'media'),
        mode,
      ).toBe(false);
      const layout = cats.find((c) => c.id === 'layout')!;
      const ids = layout.tiles!.map((t) => t.id);
      expect(ids.slice(-4), mode).toEqual([
        'tools:image',
        'tools:avatar',
        'media:embed-live',
        'media:file',
      ]);
      expect(ids, mode).not.toContain('media:embed-website');
      expect(layout.tiles!.at(-5)?.dividerAfter, mode).toBe(true);
      expect(layout.tiles!.at(-3)?.dividerAfter, mode).toBe(true);
      expect(layout.tiles!.at(-1)?.dividerAfter, mode).toBeFalsy();
    }
  });

  it('holds every Collaborate tile in Workshop, across its six categories', () => {
    const held = paletteCategoriesFor('workshop')
      .filter((c) => c.id.startsWith('collab-'))
      .flatMap((c) => c.tiles!.map((t) => t.id));
    expect(held.sort()).toEqual(
      tilesForCategory('behaviour')
        .map((t) => t.id)
        .sort(),
    );
  });

  it("leaves Page, Annotation, Shape Pen and Polygon out of Workshop's Write and Draw, and gives it Diagram's Layout", () => {
    const tilesOf = (id: string) =>
      paletteCategoriesFor('workshop')
        .find((c) => c.id === id)!
        .tiles!.map((t) => t.id);
    const write = paletteCategoriesFor('workshop').find((c) => c.id === 'write')!;
    expect(write.label).toBe('Text');
    expect(tilesOf('write')).toEqual([
      'tools:text',
      'tools:sticky',
      'tools:pointer-note',
      'tools:table',
      'tools:checklist',
    ]);
    // Diagram's Layout, with the Timeline after the containers: Workshop has no Concepts to find it in. Its Table is
    // in Write, and it has no Infrastructure tile (the C4 tiles are Diagram's).
    const layout = tileIds('diagram', 'layout').filter(
      (id) => id !== 'tools:table' && id !== 'layout:infrastructure',
    );
    expect(layout).not.toContain('tools:timeline');
    expect(tilesOf('layout')).toEqual([
      ...layout.slice(0, layout.indexOf('tools:boundary') + 1),
      'tools:timeline',
      ...layout.slice(layout.indexOf('tools:boundary') + 1),
    ]);
    expect(tilesOf('draw')).toEqual(['tools:pencil', 'tools:highlighter']);
  });

  // Work Tracker 1977 (Thomas, 2026-12-19: "In fact move Arrow and Line to Basic Shapes from Draw"): in every mode the
  // Arrow and the Line are Shapes' last basics, each once, and Draw keeps only its pens and the Polygon.
  it.each(['diagram', 'draw', 'workshop'] as const)(
    'puts the Arrow and the Line in Shapes, not Draw, in %s',
    (mode) => {
      const shapes = tileIds(mode, 'shapes');
      const basics = tilesForCategory('shapes').map((t) => t.id);
      expect(shapes.slice(0, basics.length + 2)).toEqual([...basics, 'tools:arrow', 'tools:line']);
      expect(tileIds(mode, 'draw')).not.toContain('tools:arrow');
      expect(tileIds(mode, 'draw')).not.toContain('tools:line');
      expect(tileIds(mode, 'draw')).toContain('tools:pencil');
      // No category but Popular repeats them.
      for (const id of ['tools:arrow', 'tools:line']) {
        const holders = paletteCategoriesFor(mode)
          .filter((c) => c.id !== 'popular' && c.tiles?.some((t) => t.id === id))
          .map((c) => c.id);
        expect(holders, id).toEqual(['shapes']);
      }
    },
  );

  it("keeps Diagram's Draw as the pens, then the Polygon", () => {
    expect(tileIds('diagram', 'draw')).toEqual([
      'tools:pencil',
      'tools:shape-pen',
      'tools:highlighter',
      'tools:polygon',
    ]);
  });

  it('gives a Workshop Participant Sticky and Text, and an image', () => {
    expect(participantTiles('workshop', false).map((t) => t.id)).toEqual([
      'tools:sticky',
      'tools:text',
      'tools:image',
    ]);
  });

  it('offers Event Storming on a board only', () => {
    expect(ids('diagram', true)).toContain('event-storming');
    expect(paletteCategoryOffered('diagram', 'event-storming')).toBe(false);
  });

  it('lands every mode on its Popular, a board on its notation', () => {
    expect(paletteLandingCategory('diagram', false)).toBe('popular');
    expect(paletteLandingCategory('workshop', false)).toBe('popular');
    expect(paletteLandingCategory('diagram', true)).toBe('event-storming');
  });

  it('holds the same tile in different categories per mode: Page is in Write for Diagram only', () => {
    expect(tileIds('diagram', 'write')).toContain('tools:page');
    expect(tileIds('workshop', 'write')).not.toContain('tools:page');
  });

  // Every Popular tile is in another category of its mode too: the category bar has no Popular.
  it('offers every Popular tile in another category of its mode', () => {
    for (const mode of ['diagram', 'workshop'] as const) {
      const cats = paletteCategoriesFor(mode);
      // On a strip, or in a strip tile's popover (Layout's Infrastructure holds the Entity).
      const elsewhere = new Set(
        cats
          .filter((c) => c.id !== 'popular')
          .flatMap((c) =>
            (c.tiles ?? []).flatMap((t) => [t.id, ...(t.variants ?? []).map((v) => v.id)]),
          ),
      );
      for (const tile of cats.find((c) => c.id === 'popular')?.tiles ?? [])
        if (tile.action.type !== 'open')
          expect(elsewhere.has(tile.id), `${mode} ${tile.id}`).toBe(true);
    }
  });

  // Concepts' Process group ends on the Sankey; Relationships (Cycle, Hub) close the category (owner, 2026-11-19).
  it('files the Sankey under Concepts, not Build, in Diagram', () => {
    const concepts = tileIds('diagram', 'concepts');
    expect(concepts).toContain('tools:sankey');
    expect(concepts.at(-1)).toBe('concepts:hub');
    expect(paletteCategoriesFor('diagram').map((c) => c.id)).not.toContain('build');
  });

  it('defaults a category to its own tiles', () => {
    expect(tileIds('workshop', 'collab-ask')).toEqual(
      tilesForCategory('collab-ask').map((t) => t.id),
    );
  });

  // docs/specs/009-elements/bpmn.md and docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's
  // groups" (Work Tracker 1965): the shapes, BPMN, the other notations' own tiles, then the tiles they borrow.
  it("gives Diagram's Shapes the BPMN group and every notation's tiles, each once", () => {
    const shapes = tileIds('diagram', 'shapes');
    expect(
      shapes.slice(0, tilesForCategory('shapes').length + 2 + tilesForCategory('bpmn').length),
    ).toEqual([
      ...tilesForCategory('shapes').map((t) => t.id),
      'tools:arrow',
      'tools:line',
      ...tilesForCategory('bpmn').map((t) => t.id),
    ]);
    expect(new Set(shapes).size).toBe(shapes.length);
    expect(shapes).toEqual(
      expect.arrayContaining([
        ...tilesForCategory('notations').map((t) => t.id),
        'tools:entity',
        'tools:sequence',
        'tools:boundary',
        'diagrams:c4-person',
        'devices:browser',
      ]),
    );
    expect(
      tileIds('workshop', 'shapes').some(
        (id) => !id.startsWith('shapes:') && id !== 'tools:arrow' && id !== 'tools:line',
      ),
    ).toBe(false);
  });

  it("fills Diagram's Popular with the shapes, the structures and the AWS marks", () => {
    expect(tileIds('diagram', 'popular')).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:text',
      'tools:arrow',
      'tools:frame',
      'tools:mind-node',
      'tools:flowchart',
      'tools:sankey',
      'tools:table',
      'open:technology/aws',
      'tools:entity',
    ]);
  });

  it('opens on Popular, or on the notation on an event-storming board', () => {
    expect(paletteLandingCategory('diagram', false)).toBe('popular');
    expect(paletteLandingCategory('diagram', true)).toBe('event-storming');
  });
});
