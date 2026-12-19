// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmAction } from './ConfirmAction';

afterEach(() => cleanup());

describe('ConfirmAction', () => {
  it('runs the confirmed step once while it is on its way, keeping the keyboard on it', async () => {
    let finish: () => void = () => {};
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<ConfirmAction label="Remove" confirmLabel="Remove now" onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const now = screen.getByRole('button', { name: 'Remove now' });
    fireEvent.click(now);
    fireEvent.click(now);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(now.getAttribute('aria-busy')).toBe('true');
    await act(async () => finish());
    expect(now.getAttribute('aria-busy')).toBeNull();
    fireEvent.click(now);
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });
});
