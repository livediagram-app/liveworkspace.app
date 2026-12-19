// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FindReplacePeekBar } from './FindReplacePeekBar';

// The phone's peek bar (docs/specs/007-editor/find-and-replace.md "Going to a match"): which match, Previous and
// Next, Show List; Escape does as Show List unless something nearer took it.

afterEach(cleanup);

function mount() {
  const p = { onPrevious: vi.fn(), onNext: vi.fn(), onBack: vi.fn() };
  render(<FindReplacePeekBar line="Match 3 of 14" {...p} />);
  return p;
}

describe('FindReplacePeekBar', () => {
  it('says which match, and steps and goes back', () => {
    const p = mount();
    expect(screen.getByRole('status').textContent).toBe('Match 3 of 14');
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show List' }));
    expect(p.onPrevious).toHaveBeenCalledTimes(1);
    expect(p.onNext).toHaveBeenCalledTimes(1);
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });

  it('goes back on Escape, but not on another key or an Escape already taken', () => {
    const p = mount();
    fireEvent.keyDown(window, { key: 'a' });
    const taken = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    taken.preventDefault();
    window.dispatchEvent(taken);
    expect(p.onBack).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });
});
