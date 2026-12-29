// @vitest-environment jsdom

// An empty page's layout card (docs/specs/007-editor/pages-mode.md "Layouts").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, newWireframePage } from '@livesites/design';
import { EmptyPageLayouts } from './EmptyPageLayouts';

afterEach(() => cleanup());

describe('EmptyPageLayouts', () => {
  it('hides on Escape pressed inside the card, keeping the press from the canvas', () => {
    const [page] = layOutPages([newWireframePage('w')]);
    const onHide = vi.fn();
    const onCanvasKey = vi.fn();
    render(
      <div onKeyDown={onCanvasKey}>
        <EmptyPageLayouts page={page!} zoom={1} onApply={vi.fn()} onHide={onHide} />
      </div>,
    );
    const hide = screen.getByRole('button', { name: 'Hide' });
    fireEvent.keyDown(hide, { key: 'Enter' });
    expect(onHide).not.toHaveBeenCalled();
    expect(onCanvasKey).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(hide, { key: 'Escape' });
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onCanvasKey).toHaveBeenCalledTimes(1);
  });

  it('hands the focus to the canvas when Escape or Hide puts the card away', () => {
    const [page] = layOutPages([newWireframePage('w')]);
    // The host takes the card away once it is hidden, as CanvasPages does.
    function Host() {
      const [shown, setShown] = useState(true);
      return (
        <main tabIndex={0} aria-label="Canvas" data-canvas-a11y-root="">
          {shown ? (
            <EmptyPageLayouts
              page={page!}
              zoom={1}
              onApply={vi.fn()}
              onHide={() => setShown(false)}
            />
          ) : null}
        </main>
      );
    }
    const { unmount } = render(<Host />);
    const hide = screen.getByRole('button', { name: 'Hide' });
    hide.focus();
    fireEvent.keyDown(hide, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('main', { name: 'Canvas' }));
    unmount();
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(document.activeElement).toBe(screen.getByRole('main', { name: 'Canvas' }));
  });
});
