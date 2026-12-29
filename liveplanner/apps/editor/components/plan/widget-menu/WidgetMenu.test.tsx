// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WidgetMenu } from './WidgetMenu';

// docs/specs/026-plan/board-widgets.md "The widget menu", keyboard: ArrowDown and ArrowUp move between the rows,
// wrapping at either end.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
afterEach(cleanup);

function open(customise: boolean) {
  const onCustomise = vi.fn();
  const onRemove = vi.fn();
  const onClose = vi.fn();
  render(
    <WidgetMenu
      at={{ x: 40, y: 40 }}
      title="Budget Sum"
      onCustomise={customise ? onCustomise : undefined}
      onRemove={onRemove}
      onClose={onClose}
    />,
  );
  return { onCustomise, onRemove, onClose };
}

const row = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });

describe('WidgetMenu arrow keys', () => {
  it('moves down, up, and wraps at both ends', async () => {
    open(true);
    await screen.findByRole('dialog', { name: 'Widget menu' });
    row('Customise…').focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(row('Remove'));
    press('ArrowDown');
    expect(document.activeElement).toBe(row('Customise…'));
    press('ArrowUp');
    expect(document.activeElement).toBe(row('Remove'));
    press('ArrowUp');
    expect(document.activeElement).toBe(row('Customise…'));
  });

  it('keeps the one row focused when Remove is all there is', async () => {
    open(false);
    await screen.findByRole('dialog', { name: 'Widget menu' });
    row('Remove').focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(row('Remove'));
    press('ArrowUp');
    expect(document.activeElement).toBe(row('Remove'));
  });

  it('leaves other keys alone, and a row closes the menu before it acts', async () => {
    const { onRemove, onClose } = open(true);
    await screen.findByRole('dialog', { name: 'Widget menu' });
    row('Customise…').focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(row('Customise…'));
    fireEvent.click(row('Remove'));
    expect(onClose).toHaveBeenCalled();
    expect(onRemove).toHaveBeenCalled();
  });
});
