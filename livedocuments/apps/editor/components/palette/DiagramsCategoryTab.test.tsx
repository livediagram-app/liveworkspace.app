// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  CONCEPTS_GROUP_KEY,
  diagramsGalleryGroups,
  PaletteDiagramsTab,
} from './DiagramsCategoryTab';
import { DiagramPreviewLookProvider } from './diagram-preview-look';
import { barCategoriesFor } from './bar-categories';
import { BrowseLayoutContext } from '@liveworkspace/document-editor/components/palette/PaletteCategoryBrowser';
import { paletteCategoriesFor } from './palette-layouts';
import { paletteCategoryTabs } from './palette-category-tabs';
import { PALETTE_TILES, tileDisplayName, type PaletteTileDef } from './palette-tile-defs';
import type { PaletteTileActions } from './PaletteTileGrid';

// docs/specs/010-palette/palette-top-level-categories.md "Concepts is a gallery of previews" (Work Tracker 1955).

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
});

const CONCEPTS = paletteCategoriesFor().find((c) => c.id === 'concepts')!.tiles!;
const tile = (id: string) => PALETTE_TILES.find((t) => t.id === id)!;
const actions = () =>
  new Proxy<Record<string, unknown>>(
    { hasImage: true },
    {
      get: (t, k: string) => (k in t ? t[k] : (t[k] = vi.fn())),
    },
  ) as unknown as PaletteTileActions;

const show = (tiles: PaletteTileDef[], a = actions(), pendingDraw = null as never) =>
  render(
    <BrowseLayoutContext.Provider value="rail">
      <PaletteDiagramsTab tiles={tiles} actions={a} pendingDraw={pendingDraw} />
    </BrowseLayoutContext.Provider>,
  );

describe('the Concepts gallery’s groups', () => {
  it('names the three groups, each with its glyph and remembered id, every tile in one', () => {
    const groups = diagramsGalleryGroups(CONCEPTS);
    expect(groups.map((g) => [g.id, g.label, g.items.map((t) => t.id)])).toEqual([
      ['layers', 'Layers', ['concepts:layer-stack', 'concepts:pyramid', 'concepts:onion']],
      [
        'process',
        'Process',
        ['concepts:funnel', 'concepts:chevrons', 'tools:timeline', 'tools:sankey'],
      ],
      ['relationships', 'Relationships', ['concepts:cycle', 'concepts:hub']],
    ]);
    expect(groups[0]!.icon).toBe(tile('concepts:pyramid').icon);
  });

  it('keeps a tile no group names, under the category’s name', () => {
    const groups = diagramsGalleryGroups([tile('concepts:cycle'), tile('tools:sticky')]);
    expect(groups.map((g) => [g.id, g.label])).toEqual([
      ['relationships', 'Relationships'],
      ['tools:sticky', 'Concepts'],
    ]);
  });
});

describe('the Concepts gallery’s cards', () => {
  it('opens on Layers, then remembers the group picked on this device', async () => {
    show(CONCEPTS);
    expect(screen.getAllByRole('button', { name: 'Pyramid' }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /^Process/ }));
    expect(localStorage.getItem(CONCEPTS_GROUP_KEY)).toBe('process');
    expect(await screen.findByRole('button', { name: 'Sankey' })).toBeTruthy();
  });

  it('draws each card as a picture of what it places, in the tab’s look, once its code is in', async () => {
    render(
      <DiagramPreviewLookProvider tab={{ theme: 'forest' }}>
        <BrowseLayoutContext.Provider value="rail">
          <PaletteDiagramsTab tiles={CONCEPTS} actions={actions()} pendingDraw={null} />
        </BrowseLayoutContext.Provider>
      </DiagramPreviewLookProvider>,
    );
    const card = screen.getByRole('button', { name: 'Pyramid' });
    await waitFor(() =>
      expect(card.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/),
    );
    // Drawn in the tab's look: the same picture the previews draw for it.
    const { diagramPreview } = await import('@/lib/diagram-previews');
    expect(card.querySelector('img')?.getAttribute('src')).toBe(
      diagramPreview(
        'concepts:pyramid',
        tile('concepts:pyramid').action,
        { theme: 'forest' },
        'light',
      ).src,
    );
  });

  it('places the graphic on a press, as its tile does', () => {
    const a = actions();
    show(CONCEPTS, a);
    fireEvent.click(screen.getByRole('button', { name: 'Pyramid' }));
    expect(a.addShape).toHaveBeenCalledWith('pyramid', expect.anything());
  });

  it('greys out a refused card, with no press, drag or hint', () => {
    const a = actions();
    const refused = { ...tile('concepts:pyramid'), disabled: { reason: 'Not on this tab' } };
    show([refused], a);
    const card = screen.getByRole('button', { name: 'Pyramid' });
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.getAttribute('draggable')).toBeNull();
    fireEvent.click(card);
    expect(a.addShape).not.toHaveBeenCalled();
  });

  it('shows the tile’s glyph for a tile that places nothing a preview can draw', () => {
    show([tile('tools:sticky')]);
    const card = screen.getByRole('button', { name: tileDisplayName(tile('tools:sticky')) });
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('svg')).not.toBeNull();
  });

  it('draws the armed card pressed, and clears the drag ghost when a drag ends', () => {
    show(CONCEPTS, actions(), { type: 'shape', kind: 'pyramid' } as never);
    const card = screen.getByRole('button', { name: 'Pyramid' });
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.getAttribute('draggable')).toBe('true');
    fireEvent.dragEnd(card);
    expect(
      screen.getByRole('button', { name: 'Layer Stack' }).getAttribute('aria-pressed'),
    ).toBeNull();
  });
});

describe('where the gallery shows', () => {
  it('is the category bar’s Concepts flyout, at the preview gallery’s width', () => {
    const bar = barCategoriesFor(paletteCategoriesFor().map((c) => ({ ...c, content: null })));
    const concepts = bar.find((c) => c.id === 'concepts')!;
    expect(concepts.tiles).toBeNull();
    expect(concepts.width).toBeGreaterThan(bar.find((c) => c.id === 'shapes')!.width!);
  });

  it('is the Concepts category’s body in the Palette panel', () => {
    const tabs = paletteCategoryTabs({
      categories: paletteCategoriesFor(),
      pendingDraw: null,
      tileActions: actions(),
      // The other categories' deps: unused by Concepts.
      ...({} as Omit<
        Parameters<typeof paletteCategoryTabs>[0],
        'categories' | 'pendingDraw' | 'tileActions'
      >),
    });
    const concepts = tabs.find((c) => c.id === 'concepts')!;
    expect((concepts.content as { type: unknown }).type).toBe(PaletteDiagramsTab);
  });
});
