// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlignMenuButton, AlignRows } from './AlignMenu';

// liveworkspace/docs/specs/011-workbench/align-and-distribute.md "Where it is": the rows, each with its key.
afterEach(cleanup);

describe('AlignRows', () => {
  it('lists the six aligns with their keys, and Distribute only when offered', () => {
    const onAlign = vi.fn();
    const view = render(<AlignRows onAlign={onAlign} distribute={false} />);
    for (const name of [
      'Align Left',
      'Align Centre',
      'Align Right',
      'Align Top',
      'Align Middle',
      'Align Bottom',
    ]) {
      expect(screen.getByRole('button', { name: new RegExp(name) })).toBeTruthy();
    }
    expect(screen.getByText('⌥A')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Distribute/ })).toBeNull();
    view.rerender(<AlignRows onAlign={onAlign} distribute />);
    fireEvent.click(screen.getByRole('button', { name: /Distribute Vertically/ }));
    expect(onAlign).toHaveBeenCalledWith({ kind: 'distribute', axis: 'vertical' });
    expect(screen.getByText('⌥⇧V')).toBeTruthy();
  });

  it('names one element aligning to its page by the edge alone, with no Distribute', () => {
    render(<AlignRows onAlign={vi.fn()} distribute toPage />);
    expect(screen.getByRole('button', { name: /^Left/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Distribute/ })).toBeNull();
  });
});

describe('AlignMenuButton', () => {
  it('opens the rows under it, and a row runs and closes', async () => {
    const onAlign = vi.fn();
    render(<AlignMenuButton onAlign={onAlign} distribute />);
    const button = screen.getByRole('button', { name: 'Align selected elements' });
    fireEvent.click(button);
    fireEvent.click(await screen.findByRole('menuitem', { name: /Align Middle/ }));
    expect(onAlign).toHaveBeenCalledWith({ kind: 'align', edge: 'middle' });
    expect(screen.queryByRole('menuitem', { name: /Align Middle/ })).toBeNull();
  });
});
