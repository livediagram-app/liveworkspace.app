// @vitest-environment jsdom

// A tile with presets on the Toolbar strip (docs/specs/009-elements/card.md "Card presets"): drawn as an opener with a
// caret, and pressing it opens its presets rather than placing the element.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useContext } from 'react';
import { IconsSideOverride } from '@liveworkspace/workbench/components/palette/IconsCategoryTab';
import { StripOpenedBody, tileItems, type useStripOpeners } from './strip-rail-items';
import { BrowseStartGroup } from './PaletteCategoryBrowser';
import { tileById } from './palette-tile-defs';
import { BADGE_PRESET_TILES, CARD_PRESET_TILES } from './palette-element-presets';
import type { PaletteTileActions } from './PaletteTileGrid';

afterEach(cleanup);

describe('a tile with presets on the strip', () => {
  it('opens the Card presets instead of placing a card', () => {
    const card = tileById('components:card')!;
    const toggleOpen = vi.fn();
    const openers = { isOpen: () => false, toggleOpen } as unknown as ReturnType<
      typeof useStripOpeners
    >;
    const actions = { onAddShape: vi.fn() } as unknown as PaletteTileActions;
    render(<>{tileItems([card], new Set(), actions, null, openers)}</>);
    const button = screen.getByRole('button', { name: 'Card' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button);
    expect(toggleOpen).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'components:card',
        label: 'Card',
        variants: expect.objectContaining({ tiles: CARD_PRESET_TILES }),
      }),
      expect.any(HTMLElement),
    );
    expect(
      (actions as unknown as { onAddShape: ReturnType<typeof vi.fn> }).onAddShape,
    ).not.toHaveBeenCalled();
  });

  it('offers six presets, each a card tile with its own variant', () => {
    expect(CARD_PRESET_TILES.map((t) => t.caption)).toEqual([
      'Service',
      'Compact',
      'Panel',
      'Person',
      'Accent',
      'Callout',
    ]);
    for (const t of CARD_PRESET_TILES)
      expect(t.action).toMatchObject({ type: 'shape', kind: 'card' });
    expect(new Set(CARD_PRESET_TILES.map((t) => t.id)).size).toBe(6);
  });

  it('opens the Badge presets too, six badges each with its own variant', () => {
    const toggleOpen = vi.fn();
    const openers = { isOpen: () => false, toggleOpen } as unknown as ReturnType<
      typeof useStripOpeners
    >;
    render(
      <>
        {tileItems(
          [tileById('components:badge')!],
          new Set(),
          {} as PaletteTileActions,
          null,
          openers,
        )}
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Badge' }));
    expect(toggleOpen).toHaveBeenCalledWith(
      expect.objectContaining({ variants: expect.objectContaining({ tiles: BADGE_PRESET_TILES }) }),
      expect.any(HTMLElement),
    );
    expect(BADGE_PRESET_TILES.map((t) => t.caption)).toEqual([
      'New',
      'Beta',
      'Version',
      'Count',
      'Draft',
      'Warning',
    ]);
    for (const t of BADGE_PRESET_TILES)
      expect(t.action).toMatchObject({ type: 'shape', kind: 'badge' });
  });
});

// An opener that names a retired catalogue (Popular's `open:technology/aws`) shows the Icons category on that side,
// at its group, without moving the side the category remembers (Work Tracker 1910).
describe('StripOpenedBody', () => {
  function Side() {
    const pinned = useContext(IconsSideOverride);
    const start = useContext(BrowseStartGroup);
    return <p>{`${pinned ?? 'remembered'} ${start?.id ?? 'grid'}`}</p>;
  }

  it('pins the side a retired catalogue id stands for, and opens its group bare', () => {
    render(
      <StripOpenedBody
        opened={{ key: 'open:technology/aws', category: 'technology', group: 'aws', label: 'AWS' }}
        content={<Side />}
      />,
    );
    expect(screen.getByText('tech aws')).toBeTruthy();
    expect(window.localStorage.getItem('palette:icons-side')).toBeNull();
  });

  it("follows the remembered side for Icons' own groups and for More", () => {
    render(
      <StripOpenedBody
        opened={{ key: 'people', category: 'icons', group: 'people', label: 'People' }}
        content={<Side />}
      />,
    );
    expect(screen.getByText('remembered people')).toBeTruthy();
    cleanup();
    render(<StripOpenedBody opened={null} content={<Side />} />);
    expect(screen.getByText('remembered grid')).toBeTruthy();
  });
});
