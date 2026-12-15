import { beforeAll, describe, expect, it } from 'vitest';

import { SHAPE_KINDS } from '@livedesign/design';

import { PALETTE_TILES, type PaletteTileDef } from '@/components/palette/palette-tile-defs';
import { paletteOffer } from '@/components/palette/palette-layouts';
import type { PaletteKind } from '@/lib/palette-kind';
import { buildPaletteSearchItems } from '@/lib/palette-search';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';

beforeAll(() => ensureIconCatalogs());
import { SHAPE_KEYWORDS } from '@/lib/palette-tile-keywords';

// Drift guard. The "Add to canvas" catalogue used to be a hand-written list of shapes that fell behind the palette,
// then the whole tile catalogue, which offered tiles no page's palette shows. It now derives from what the palette on
// screen offers (paletteOffer, docs/specs/008-canvas/canvas-and-palette.md "Search panel"), and these tests exist so
// that stays true.

const KINDS = ['design', 'wireframe', 'logo'] as const satisfies readonly PaletteKind[];
const offerFor = (pagesKind: PaletteKind) => paletteOffer('pages', { pagesKind });
const itemsFor = (pagesKind: PaletteKind = 'design', opts: { hasImage?: boolean } = {}) =>
  buildPaletteSearchItems({ offer: offerFor(pagesKind), ...opts });
const idsFor = (pagesKind: PaletteKind = 'design') => new Set(itemsFor(pagesKind).map((i) => i.id));

// The id a tile's search item takes (palette-search's shapeTileSearchItem and otherTileItems).
function itemId(t: PaletteTileDef): string | null {
  const a = t.action;
  if (a.type === 'shape') {
    if (a.kind === 'icon' || a.kind === 'sticker') return null;
    return a.variant ? `shape:${a.kind}:${a.variant}` : `shape:${a.kind}`;
  }
  if (['icon', 'sticker'].includes(a.type)) return null;
  return `tile:${t.id}`;
}

describe('buildPaletteSearchItems', () => {
  it.each(KINDS)("offers exactly the tiles the %s page's palette offers", (kind) => {
    const expected = offerFor(kind)
      .tiles.map(itemId)
      .filter((id): id is string => id !== null);
    const tileItems = itemsFor(kind)
      .map((i) => i.id)
      .filter((id) => /^(shape|tile):/.test(id));
    expect(tileItems.toSorted()).toEqual(expected.toSorted());
  });

  it('offers a tile only on the page kinds whose palette offers it', () => {
    // A chart is a Design page's (Data), never a logo's.
    expect(idsFor('design')).toContain('shape:bar-chart');
    expect(idsFor('logo')).not.toContain('shape:bar-chart');
    // A wireframe's Elements are its own.
    expect(idsFor('wireframe')).toContain('shape:square:wf-button');
    expect(idsFor('design')).not.toContain('shape:square:wf-button');
    // The Pen is a logo's Draw.
    expect(idsFor('logo')).toContain('tile:logo:pen');
    expect(idsFor('design')).not.toContain('tile:logo:pen');
    // The Devices row is swapped for the frames it gathers, and never offered as a row that only opens.
    expect(idsFor('design')).toContain('shape:phone');
    expect(idsFor('design')).not.toContain('tile:components:devices');
    expect(idsFor('wireframe')).not.toContain('shape:phone');
  });

  it("offers no tile that no page kind's palette offers", () => {
    const offered = new Set(KINDS.flatMap((k) => [...idsFor(k)]));
    for (const id of [
      'tile:tools:arrow',
      'tile:tools:line',
      'tile:tools:highlighter',
      'tile:tools:annotation',
      'shape:page',
      'shape:frame',
    ])
      expect(offered, id).not.toContain(id);
  });

  it('offers the catalogues the palette offers: stickers beside the icons, but not on a logo', () => {
    const catalogues = (kind: PaletteKind) =>
      new Set(itemsFor(kind).map((i) => i.id.split(':')[0]));
    expect(catalogues('design').has('icon')).toBe(true);
    expect(catalogues('design').has('sticker')).toBe(true);
    expect(catalogues('logo').has('icon')).toBe(true);
    expect(catalogues('logo').has('sticker')).toBe(false);
    for (const kind of KINDS) expect(catalogues(kind).has('tech')).toBe(false);
  });

  it('hides the image-upload tiles when the editor has no image support', () => {
    const ids = new Set(itemsFor('design', { hasImage: false }).map((i) => i.id));
    const imageTiles = offerFor('design').tiles.filter(
      (t) => t.needsImage && t.action.type !== 'shape',
    );
    expect(imageTiles.length).toBeGreaterThan(0);
    for (const t of imageTiles) expect(ids).not.toContain(`tile:${t.id}`);
  });

  it('offers no tab window: it is retired (docs/specs/009-elements/tab-window.md)', () => {
    const items = KINDS.flatMap((k) => itemsFor(k));
    expect(items.some((i) => i.id.includes('tab-window'))).toBe(false);
    expect(
      PALETTE_TILES.some((t) => t.action.type === 'shape' && t.action.kind === 'tab-window'),
    ).toBe(false);
  });

  it('names each entry from the tile, not from its id', () => {
    const cylinder = itemsFor().find((i) => i.id === 'shape:cylinder');
    expect(cylinder?.name).toBe('Cylinder');
    // The tile's description feeds the keywords, so the sentence the palette
    // already writes about an element is searchable without being restated.
    expect(cylinder?.keywords).toContain('database');
  });

  it.each(KINDS)('emits no duplicate ids on a %s page', (kind) => {
    const ids = itemsFor(kind).map((i) => i.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('keys its synonym map on real shape kinds only', () => {
    for (const item of KINDS.flatMap((k) => itemsFor(k))) {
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
    const missing = KINDS.flatMap((k) => itemsFor(k))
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
    const offer = offerFor('design');
    const before = buildPaletteSearchItems({ offer, catalogues: false });
    expect(before.some((i) => /^(icon|sticker|tech):/.test(i.id))).toBe(false);
    const after = buildPaletteSearchItems({ offer });
    expect(after.filter((i) => /^(shape|tile):/.test(i.id))).toEqual(before);
  });
});

// docs/specs/010-palette/brand-icons.md: the Search panel finds a Brands mark by name or alias once its chunk has
// loaded, where the palette offers the category, and places it through addIcon (which keeps it standalone).
describe('Brands in the Search panel', () => {
  beforeAll(() => ensureIconCatalogs());

  it('lists the marks only once they have loaded', () => {
    const brandIds = (brands: boolean) =>
      buildPaletteSearchItems({ offer: offerFor('design'), brands })
        .filter((i) => i.id.startsWith('brand:'))
        .map((i) => i.id);
    expect(brandIds(false)).toEqual([]);
    expect(brandIds(true)).toContain('brand:brand-jira');
    const jira = buildPaletteSearchItems({ offer: offerFor('design'), brands: true }).find(
      (i) => i.id === 'brand:brand-jira',
    );
    expect(jira?.add).toEqual({ type: 'icon', iconId: 'brand-jira' });
    expect(jira?.keywords).toContain('atlassian');
  });
});
