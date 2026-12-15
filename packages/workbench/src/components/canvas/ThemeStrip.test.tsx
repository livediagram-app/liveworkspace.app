// @vitest-environment jsdom
// Style, the Theme & Canvas brush (each editor's docs/specs/011-theme/canvas-and-theme-dialog.md): a fixed control of
// the bottom-right cluster (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Defaults and what stays fixed"),
// saying whether the Tab Style dialog is open, and absent for a session without it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeStrip } from './ThemeStrip';

afterEach(cleanup);

describe('ThemeStrip', () => {
  it('opens the dialog and reads as expanded while it is open', () => {
    const onOpenTheme = vi.fn();
    const { rerender } = render(<ThemeStrip onOpenTheme={onOpenTheme} open={false} />);
    expect(screen.queryByRole('button', { name: 'Open Layers' })).toBeNull();
    const theme = screen.getByRole('button', { name: 'Theme and canvas' });
    expect(theme.getAttribute('aria-expanded')).toBe('false');
    expect(theme.getAttribute('data-tour-id')).toBe('canvas-theme');
    fireEvent.click(theme);
    expect(onOpenTheme).toHaveBeenCalled();
    rerender(<ThemeStrip onOpenTheme={onOpenTheme} open />);
    expect(theme.getAttribute('aria-expanded')).toBe('true');
    expect(theme.closest('[data-dock-button]')).not.toBeNull();
  });

  it('names itself after its own title, and says nothing of a dialog it is not told about', () => {
    render(<ThemeStrip onOpenTheme={() => {}} title="Style" description="Your pages' design." />);
    expect(screen.getByRole('button', { name: 'Style' }).hasAttribute('aria-expanded')).toBe(false);
  });

  it('draws nothing without the dialog to open', () => {
    const { container } = render(<ThemeStrip />);
    expect(container.innerHTML).toBe('');
  });
});
