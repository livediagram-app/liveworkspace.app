import type { ComponentType, ReactNode } from 'react';
import type { TextSizePreset } from '@liveworkspace/model-core/basics';
import type { ShapeMarker } from '@liveworkspace/model-core/shape-marker';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MarkerTilesProps = {
  marker: ShapeMarker | null;
  size: TextSizePreset;
  onSet: () => void;
  onSetSize: (size: TextSizePreset) => void;
};

export type MenuTileNamesBindings = {
  MarkerTiles: ComponentType<MarkerTilesProps>;
  TableCellMenu: ComponentType<never>;
  // A table of the product's own, one cell of it opened.
  table: unknown;
  // The product's editor round it, which its colour rows read the tab from.
  wrapper: ComponentType<{ children: ReactNode }>;
};

/** The menu's choices that are icons alone (docs/specs/008-canvas/canvas-and-palette.md): each has a name, and the
 *  chosen one is announced as pressed. The Line and Pointer tiles are the workbench's, tested there. */
export function describeMenuTileNames({
  MarkerTiles,
  TableCellMenu: ProductMenu,
  table,
  wrapper,
}: MenuTileNamesBindings): void {
  // Its table goes in as the product types it, so its props are checked where the product draws it.
  const TableCellMenu = ProductMenu as ComponentType<Record<string, unknown>>;
  const pressed = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed');

  describe('icon tiles of the menu', () => {
    beforeEach(() => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
    });
    afterEach(() => {
      cleanup();
      vi.unstubAllGlobals();
    });

    it("names a marker's sizes", () => {
      const onSetSize = vi.fn();
      render(<MarkerTiles marker="green-circle" size="md" onSet={vi.fn()} onSetSize={onSetSize} />);
      expect(['Scale', 'Small', 'Medium', 'Large'].map(pressed)).toEqual([
        'false',
        'false',
        'true',
        'false',
      ]);
      fireEvent.click(screen.getByRole('button', { name: 'Large' }));
      expect(onSetSize).toHaveBeenCalledWith('lg');
    });

    it("names a table cell's alignments", () => {
      const applyStyle = vi.fn();
      render(
        <TableCellMenu
          element={table}
          cells={[{ r: 0, c: 0 }]}
          anchor={{ r: 0, c: 0 }}
          position={{ x: 0, y: 0 }}
          onClose={vi.fn()}
          applyStyle={applyStyle}
          onClear={vi.fn()}
          textColor="#0f172a"
        />,
        { wrapper },
      );
      fireEvent.click(screen.getByRole('button', { name: /^Text Alignment/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Align Right' }));
      expect(applyStyle).toHaveBeenCalledWith({ alignX: 'right' });
      expect(screen.getByRole('button', { name: 'Align Left' })).toBeTruthy();
      expect(pressed('Align Centre')).toBe('true');
    });
  });
}
