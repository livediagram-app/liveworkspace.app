// @vitest-environment jsdom
// The Toolbar layout's menu button (docs/specs/007-editor/toolbar-layout.md): it toggles the Explorer and
// hands itself over as the popover's anchor.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToolbarExplorerButton } from './ToolbarExplorerButton';

const viewport = vi.hoisted(() => ({ phone: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => viewport.phone,
}));

afterEach(() => {
  cleanup();
  viewport.phone = false;
});

describe('ToolbarExplorerButton', () => {
  // It got in the way of the Explorer's app switcher (Work Tracker #101); the aria-label still names it.
  it('shows no hover card on the menu button, and keeps its accessible name', () => {
    render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Explorer' });
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    fireEvent.focus(button);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Explorer');
  });

  it('passes its own element to the toggle, to anchor the popover under it', () => {
    const onToggle = vi.fn();
    render(<ToolbarExplorerButton open={false} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Explorer' });
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledWith(button);
  });

  it('reports whether the Explorer is open', () => {
    const { rerender } = render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Explorer' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
    rerender(<ToolbarExplorerButton open onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Explorer' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('keeps its focus as the Explorer opens, so a keyboard opener is not dropped to the page', () => {
    // It used to lose its hover card on open, which re-parented the button and remounted it.
    const { rerender } = render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Explorer' });
    button.focus();
    rerender(<ToolbarExplorerButton open onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Explorer' })).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it("sits inside the dock's outside-click exemption", () => {
    // Otherwise pressing it while the Explorer is open would close the panel
    // on pointer-down and reopen it on click.
    render(<ToolbarExplorerButton open onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Explorer' }).closest('[data-dock-button]')).not.toBe(
      null,
    );
  });

  // The canvas's capture-phase gestures skip floating chrome: without the marker a press on the
  // card with a Draw pen in hand started a stroke instead.
  it('marks its card as floating chrome, so a Draw tool in hand never takes the press', () => {
    render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: 'Explorer' }).closest('[data-floating-panel]'),
    ).not.toBeNull();
  });
});

// docs/specs/007-editor/pages-mode.md "Joined to the menu box": heading the docked Contents sidebar, the box drops its
// own frame and reaches across the sidebar; its button and name stay as they are.
describe('the menu box joined to the Contents sidebar', () => {
  const card = () => document.querySelector<HTMLElement>('[data-toolbar-menu]')!;

  it('is its usual card unjoined', () => {
    render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} />);
    expect(card().hasAttribute('data-menu-joined')).toBe(false);
    expect(card().style.width).toBe('');
    expect(card().className.split(' ')).not.toContain('border-transparent!');
  });

  it('joined, drops its frame and spans the sidebar less the strip’s gap, at the toolbar’s scale', () => {
    render(<ToolbarExplorerButton open={false} onToggle={vi.fn()} joinedWidth={236} />);
    expect(card().hasAttribute('data-menu-joined')).toBe(true);
    expect(card().className.split(' ')).toContain('border-transparent!');
    expect(card().className.split(' ')).toContain('bg-transparent!');
    expect(card().style.width).toBe('216px');
    // The logo is the button, its wordmark kept while the card heads the sidebar.
    const logo = screen.getByRole('button', { name: 'Explorer' });
    expect(logo.hasAttribute('data-explorer-logo')).toBe(true);
    expect(logo.querySelector('[data-logotype]')?.className).toContain(
      '[[data-menu-joined]_&]:inline',
    );
  });

  it('never joins inline in the strip’s row', () => {
    render(<ToolbarExplorerButton open={false} inline onToggle={vi.fn()} joinedWidth={236} />);
    expect(card().hasAttribute('data-menu-joined')).toBe(false);
  });
});

// Work Tracker 2042 (owner, 2026-12-29: "remove the hamburger menu and make it so the logo click on desktop opens the
// explorer panel rather than the explorer page navigation"): on a computer the logo is the button.
describe('the logo opens the Explorer panel', () => {
  it('is the app’s logo, a button for the panel, with no hamburger and no link to the Explorer page', () => {
    const onToggle = vi.fn();
    render(<ToolbarExplorerButton open={false} onToggle={onToggle} />);
    const logo = screen.getByRole('button', { name: 'Explorer' });
    expect(logo.hasAttribute('data-explorer-logo')).toBe(true);
    expect(logo.querySelector('[data-logotype]')).not.toBeNull();
    expect(logo.getAttribute('aria-haspopup')).toBe('dialog');
    expect(logo.querySelector('path[d="M4 6h12M4 10h12M4 14h12"]')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(logo);
    expect(onToggle).toHaveBeenCalledWith(logo);
  });
});
