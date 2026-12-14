// @vitest-environment jsdom

// A cell's Add Card (docs/specs/026-plan/plan-board.md "Add a card") on a touch screen
// (docs/specs/004-interface-design/touch-targets.md): a 44px-tall row to tap, which opens the cell's title box.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddCardButton } from './AddCardButton';
import { planPalette } from './plan-palette';

afterEach(cleanup);

describe('AddCardButton', () => {
  it('is at least 44px tall on a coarse pointer', () => {
    render(
      <AddCardButton
        palette={planPalette('light', {})}
        label="Add Your First Card"
        onStart={() => {}}
      />,
    );
    const button = screen.getByRole('button', { name: /Add Your First Card/ });
    expect(button.className).toMatch(/\bpointer-coarse:min-h-11\b/);
  });

  it('asks the board to open the title box, and opens no menu', () => {
    const onStart = vi.fn();
    render(<AddCardButton palette={planPalette('light', {})} onStart={onStart} />);
    const button = screen.getByRole('button', { name: 'Add Card' });
    expect(button.getAttribute('aria-haspopup')).toBeNull();
    fireEvent.click(button);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('is a + named for its column in a slot column head, lit while its box is open', () => {
    const onStart = vi.fn();
    render(
      <AddCardButton
        compact
        open
        palette={planPalette('light', {})}
        label="Add a card to To Do"
        onStart={onStart}
      />,
    );
    const button = screen.getByRole('button', { name: 'Add a card to To Do' });
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(button);
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
