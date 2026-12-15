import { beforeAll, describe, expect, it } from 'vitest';

import { SHAPE_KINDS } from '@livedocuments/document';

import { PALETTE_TILES, type PaletteTileDef } from '@/components/palette/palette-tile-defs';
import { paletteOffer } from '@/components/palette/palette-layouts';
import type { PaletteKind } from '@/lib/palette-kind';
import { buildPaletteSearchItems as buildFor } from '@/lib/palette-search';
import { SHAPE_KEYWORDS } from '@/lib/palette-tile-keywords';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';

beforeAll(() => ensureIconCatalogs());

// Drift guard. The "Add to canvas" catalogue used to be a hand-written list of shapes that fell behind the palette,
// then the whole tile catalogue, offered whatever the page's palette showed. It now derives from what the palette on
// screen offers (paletteOffer, docs/specs/008-canvas/canvas-and-palette.md "Search panel"), and these tests exist so
// that stays true.

const KINDS = ['design', 'slide', 'article', 'flashcard'] as const satisfies readonly PaletteKind[];
const offerFor = (pagesKind: PaletteKind) => paletteOffer({ pagesKind });
// The Design palette's list, unless a test names a kind.
function buildPaletteSearchItems(
  opts: {
    pagesKind?: PaletteKind;
    hasImage?: boolean;
    catalogues?: boolean;
    brands?: boolean;
  } = {},
) {
  const { pagesKind = 'design', ...rest } = opts;
  return buildFor({ offer: offerFor(pagesKind), ...rest });
}
const idsFor = (pagesKind: PaletteKind) =>
  new Set(buildPaletteSearchItems({ pagesKind }).map((i) => i.id));

// The id a tile's search item takes (palette-search's shapeTileSearchItem and otherTileItems).
function itemId(t: PaletteTileDef): string | null {
  const a = t.action;
  if (a.type === 'shape') {
    if (a.kind === 'icon' || a.kind === 'sticker') return null;
    return a.variant ? `shape:${a.kind}:${a.variant}` : `shape:${a.kind}`;
  }
  if (['icon', 'tech-icon', 'sticker'].includes(a.type)) return null;
  return `tile:${t.id}`;
}

// Every tile some page kind's palette offers: each must be findable from Search on that kind.
const offeredTiles = [
  ...new Map(KINDS.flatMap((k) => offerFor(k).tiles.map((t) => [t.id, t] as const))).values(),
];
const shapeTiles = offeredTiles.filter(
  (t) => t.action.type === 'shape' && t.action.kind !== 'icon' && t.action.kind !== 'sticker',
);
const allIds = () => new Set(KINDS.flatMap((k) => [...idsFor(k)]));

describe('buildPaletteSearchItems', () => {
  it.each(KINDS)("offers exactly the tiles the %s page's palette offers", (kind) => {
    const expected = offerFor(kind)
      .tiles.map(itemId)
      .filter((id): id is string => id !== null);
    const tileItems = buildPaletteSearchItems({ pagesKind: kind })
      .map((i) => i.id)
      .filter((id) => /^(shape|tile):/.test(id));
    expect(tileItems.toSorted()).toEqual(expected.toSorted());
  });

  it("offers every tile from some page kind's palette: none is reachable only from Search", () => {
    const offered = new Set(offeredTiles.map((t) => t.id));
    const orphans = PALETTE_TILES.filter((t) => !t.parentOf && !offered.has(t.id)).map((t) => t.id);
    expect(orphans).toEqual([]);
  });

  it('offers the hand-drawn tools and the technology marks where the palette does', () => {
    for (const kind of ['design', 'slide', 'article'] as const) {
      const ids = idsFor(kind);
      for (const id of ['tile:tools:polygon', 'tile:tools:arrow', 'tile:tools:line'])
        expect(ids, `${kind} ${id}`).toContain(id);
      expect(
        [...ids].some((id) => id.startsWith('tech:')),
        kind,
      ).toBe(true);
    }
    // A card holds text only: its palette offers nothing, so Search adds nothing.
    expect(idsFor('flashcard').size).toBe(0);
    // A slide has no website Header.
    expect(idsFor('design')).toContain('tile:components:header');
    expect(idsFor('slide')).not.toContain('tile:components:header');
  });

  it('offers every shape-placing palette tile', () => {
    const ids = allIds();
    const missing = shapeTiles
      .map((t) => {
        // Tiles that differ only by their creation-time choice (the five
        // reactions, the three session tools) each get their own id, or the
        // panel would show one of them and silently drop the rest.
        const a = t.action as {
          kind: string;
          session?: string;
          reaction?: string;
          mode?: string;
          estimateScale?: string;
          plan?: string;
          variant?: string;
        };
        const choice = a.session ?? a.reaction ?? a.mode ?? a.estimateScale ?? a.plan ?? a.variant;
        return choice ? `shape:${a.kind}:${choice}` : `shape:${a.kind}`;
      })
      .filter((id) => !ids.has(id));
    expect(missing).toEqual([]);
  });

  it('offers every non-shape palette tile too (text, arrow, table, embeds, ...)', () => {
    const ids = allIds();
    const missing = offeredTiles
      .filter((t) => !['shape', 'icon', 'tech-icon', 'sticker'].includes(t.action.type))
      .map((t) => `tile:${t.id}`)
      .filter((id) => !ids.has(id));
    expect(missing).toEqual([]);
    for (const id of [
      'tile:tools:text-paragraph',
      'tile:tools:arrow',
      'tile:tools:table',
      'tile:tools:sticky',
    ])
      expect(ids).toContain(id);
  });

  it('hides the image-upload tiles when the editor has no image support', () => {
    const ids = new Set(buildPaletteSearchItems({ hasImage: false }).map((i) => i.id));
    const imageTiles = PALETTE_TILES.filter((t) => t.needsImage && t.action.type !== 'shape');
    expect(imageTiles.length).toBeGreaterThan(0);
    for (const t of imageTiles) expect(ids).not.toContain(`tile:${t.id}`);
  });

  it('covers the element types the palette added most recently', () => {
    // Named explicitly rather than left to the derivation above, so a
    // regression that dropped these from the PALETTE_TILES filter still fails
    // rather than agreeing with itself.
    const ids = new Set(buildPaletteSearchItems().map((i) => i.id));
    for (const kind of ['phone', 'bar-chart']) {
      expect(ids.has(`shape:${kind}`)).toBe(true);
    }
  });

  it('offers no tab window: it is retired (docs/specs/009-elements/tab-window.md)', () => {
    const items = buildPaletteSearchItems();
    expect(items.some((i) => i.id.includes('tab-window'))).toBe(false);
    expect(
      PALETTE_TILES.some((t) => t.action.type === 'shape' && t.action.kind === 'tab-window'),
    ).toBe(false);
  });

  it('names each entry from the tile, not from its id', () => {
    const cylinder = buildPaletteSearchItems().find((i) => i.id === 'shape:cylinder');
    expect(cylinder?.name).toBe('Cylinder');
    // The tile's description feeds the keywords, so the sentence the palette
    // already writes about an element is searchable without being restated.
    expect(cylinder?.keywords).toContain('database');
  });

  it('emits no duplicate ids', () => {
    const ids = buildPaletteSearchItems().map((i) => i.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('keys its synonym map on real shape kinds only', () => {
    for (const item of buildPaletteSearchItems()) {
      if (!item.id.startsWith('shape:')) continue;
      expect(SHAPE_KINDS.has(item.id.split(':')[1]!)).toBe(true);
    }
  });
  it('gives every searchable shape tile its own synonyms', () => {
    // The help registry makes keywords mandatory for an article (AGENTS.md)
    // because a reader who does not know the title cannot find it otherwise.
    // The palette search has the same problem and no such rule: SHAPE_KEYWORDS
    // is Partial, so a new element joins the panel matching only its own name
    // and description. `?? ''` then hides the omission — nothing renders
    // wrong, the element is just harder to find than its neighbours.
    //
    // The comment pin, done check and reaction pad had all shipped that way.
    // Someone typing "emoji", "tick" or "annotate" found nothing.
    //
    // Derived from the tiles, not from SHAPE_KINDS: `icon` and `sticker` are
    // real kinds whose catalogues are enumerated separately, so they have no
    // shape tile and correctly have no synonyms.
    const missing = buildPaletteSearchItems()
      .filter((i) => i.id.startsWith('shape:'))
      // Strip any creation-time choice suffix back to the kind, which is what
      // the synonym map is keyed on.
      .map((i) => i.id.split(':')[1]!)
      .filter((kind) => !(SHAPE_KEYWORDS as Record<string, string | undefined>)[kind]?.trim());
    expect(missing).toEqual([]);
  });

  // Before the icon chunk lands the catalogues hold nothing; a caller passes the subscription's value so the
  // React Compiler rebuilds the list when it does (useIconCatalogs.guard.test.ts).
  it('lists no catalogue entries until the catalogues have loaded, and every tile either way', () => {
    const before = buildPaletteSearchItems({ catalogues: false });
    expect(before.some((i) => /^(icon|sticker|tech):/.test(i.id))).toBe(false);
    const after = buildPaletteSearchItems();
    expect(after.filter((i) => /^(shape|tile):/.test(i.id))).toEqual(before);
  });
});

describe('buildPaletteSearchItems: Brands (docs/specs/010-palette/brand-icons.md)', () => {
  it('adds the brand marks once they have loaded, each placing as a technology mark', () => {
    expect(buildPaletteSearchItems().some((i) => i.id.startsWith('brand:'))).toBe(false);
    const jira = buildPaletteSearchItems({ brands: true }).find((i) => i.id === 'brand:brand-jira');
    expect(jira?.name).toBe('Jira');
    expect(jira?.add).toEqual({ type: 'tech', iconId: 'brand-jira' });
    expect(jira?.keywords).toContain('atlassian');
  });

  it('offers no brand where the palette has no Brands category', () => {
    const card = buildPaletteSearchItems({ pagesKind: 'flashcard', brands: true });
    expect(card.some((i) => i.id.startsWith('brand:'))).toBe(false);
  });
});
