// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  DIAGRAMS_GROUP_KEY,
  diagramsGalleryGroups,
  PaletteDiagramsTab,
} from './DiagramsCategoryTab';
import { BrowseLayoutContext } from './PaletteCategoryBrowser';
import { paletteCategoriesFor } from './palette-layouts';
import { PALETTE_TILES, type PaletteTileDef } from './palette-tile-defs';
import type { PaletteTileActions } from './PaletteTileGrid';

// docs/specs/010-palette/palette-top-level-categories.md "Diagrams is a gallery of previews" (Work Tracker 1922).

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

const DIAGRAMS = paletteCategoriesFor('diagram').find((c) => c.id === 'concepts')!.tiles!;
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

describe('the Diagrams gallery’s groups', () => {
  it('names the four groups, each with its glyph and remembered id', () => {
    const groups = diagramsGalleryGroups(DIAGRAMS);
    expect(groups.map((g) => [g.id, g.label, g.items.length])).toEqual([
      ['structures', 'Structures', 4],
      ['layers', 'Layers', 3],
      ['process', 'Process', 4],
      ['relationships', 'Relationships', 2],
    ]);
    expect(groups[1]!.icon).toBe(tile('concepts:pyramid').icon);
  });

  it('keeps tiles the layout leaves unnamed together, under the category’s name', () => {
    const groups = diagramsGalleryGroups([tile('concepts:cycle'), tile('concepts:hub')]);
    expect(groups.map((g) => [g.id, g.label])).toEqual([['concepts:cycle', 'Diagrams']]);
    expect(groups[0]!.icon).toBe(tile('concepts:cycle').icon);
  });
});

describe('the Diagrams gallery’s cards', () => {
  it('remembers the group picked on this device', () => {
    show(DIAGRAMS);
    fireEvent.click(screen.getByRole('button', { name: /^Process/ }));
    expect(localStorage.getItem(DIAGRAMS_GROUP_KEY)).toBe('process');
    expect(screen.getByRole('button', { name: 'Sankey' })).toBeTruthy();
  });

  it('greys out a refused card, with no press, drag or hint', () => {
    const a = actions();
    const refused = { ...tile('concepts:pyramid'), disabled: { reason: 'Not on this tab' } };
    show([refused], a);
    const card = screen.getByRole('button', { name: 'Pyramid' });
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.getAttribute('title')).toBe('Not on this tab');
    expect(card.getAttribute('aria-description')).toBeNull();
    expect(card.getAttribute('draggable')).toBeNull();
    fireEvent.click(card);
    expect(a.addShape).not.toHaveBeenCalled();
  });

  it('shows the tile’s glyph for a tile that places nothing a preview can draw', () => {
    show([tile('tools:pencil')]);
    const card = screen.getByRole('button', { name: /Pencil|Freehand/ });
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('svg')).not.toBeNull();
  });

  it('draws the armed card pressed, and clears the drag ghost when a drag ends', () => {
    show(DIAGRAMS, actions(), { type: 'shape', kind: 'mind-node' } as never);
    const card = screen.getByRole('button', { name: 'Mind Node' });
    expect(card.getAttribute('aria-pressed')).toBe('true');
    fireEvent.dragEnd(card);
    expect(
      screen.getByRole('button', { name: 'Org Chart' }).getAttribute('aria-pressed'),
    ).toBeNull();
  });
});
