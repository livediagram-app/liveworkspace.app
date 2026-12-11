// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOAST_BELL_ATTR, TOAST_FLOOR_SELECTOR } from '@liveworkspace/ui/toast';
import { ExplorerBottomBar } from './ExplorerBottomBar';

// The Explorer's bottom bar holds the notification bell to the right of Settings, and the toast stack stands on it
// (liveworkspace/docs/specs/016-notifications/toasts.md "The footer button" and "Placement").

afterEach(cleanup);

describe('ExplorerBottomBar', () => {
  it('is a floor the toasts stand on, with the bell after Settings', () => {
    const { container } = render(
      <ExplorerBottomBar
        appName={null}
        onOpenSearch={vi.fn()}
        onPrepareSearch={vi.fn()}
        settingsHref="/settings"
      />,
    );
    const bar = container.querySelector('[data-explorer-bottom-bar]')!;
    expect(bar.matches(TOAST_FLOOR_SELECTOR)).toBe(true);
    const bell = screen.getByRole('button', { name: 'Notifications' });
    expect(bell.hasAttribute(TOAST_BELL_ATTR)).toBe(true);
    const settings = screen.getByRole('link', { name: /Settings/ });
    expect(settings.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // Work Tracker 1674: Settings is an icon alone at every width, named on the button and in its hover card; Search
  // keeps its name beside its icon.
  it('draws Settings as an icon alone, named in its hover card, as a link or a button', async () => {
    const { rerender } = render(
      <ExplorerBottomBar
        appName={null}
        onOpenSearch={vi.fn()}
        onPrepareSearch={vi.fn()}
        settingsHref="/settings"
      />,
    );
    const link = screen.getByRole('link', { name: 'Settings' });
    expect(link.textContent).toBe('');
    expect(screen.getByRole('button', { name: 'Search' }).textContent).toBe('Search');
    rerender(
      <ExplorerBottomBar
        appName="liveplanner"
        onOpenSearch={vi.fn()}
        onPrepareSearch={vi.fn()}
        settingsHref={null}
        onOpenSettings={vi.fn()}
      />,
    );
    const button = screen.getByRole('button', { name: 'liveplanner Settings' });
    expect(button.textContent).toBe('');
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    expect((await screen.findByRole('tooltip')).textContent).toContain('liveplanner Settings');
  });
});
