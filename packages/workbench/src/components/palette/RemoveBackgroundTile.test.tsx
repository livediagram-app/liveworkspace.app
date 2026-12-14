// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  RemoveBackgroundTile,
  hasRemoveBackgroundTile,
  imageTileCols,
} from './RemoveBackgroundTile';

// liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor" and "Share roles": Remove Background, or
// Restore Original once cut out, only where the picture may change.

const handlers = () => ({
  onRemoveBackground: vi.fn(),
  onRestoreOriginal: vi.fn(),
  onClose: vi.fn(),
});

describe('RemoveBackgroundTile', () => {
  it('starts Remove Background on this picture and closes the menu', async () => {
    const h = handlers();
    render(<RemoveBackgroundTile target={{ id: 'img' }} {...h} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Background' }));
    expect(h.onRemoveBackground).toHaveBeenCalledWith('img');
    expect(h.onRestoreOriginal).not.toHaveBeenCalled();
    expect(h.onClose).toHaveBeenCalled();
  });

  it('is Restore Original on a cut-out', async () => {
    const h = handlers();
    render(<RemoveBackgroundTile target={{ id: 'img', originalImageId: 'orig' }} {...h} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Original' }));
    expect(h.onRestoreOriginal).toHaveBeenCalledWith('img');
    expect(h.onRemoveBackground).not.toHaveBeenCalled();
  });

  it('draws nothing without its handler', () => {
    const { container } = render(
      <RemoveBackgroundTile target={{ id: 'img', originalImageId: 'orig' }} onClose={vi.fn()} />,
    );
    expect(container.innerHTML).toBe('');
    expect(hasRemoveBackgroundTile({ id: 'img' }, {})).toBe(false);
    expect(hasRemoveBackgroundTile({ id: 'img' }, { onRemoveBackground: vi.fn() })).toBe(true);
  });

  it('lays three tiles in a row and any other count two by two', () => {
    expect([2, 3, 4, 5].map(imageTileCols)).toEqual([2, 3, 2, 2]);
  });
});
