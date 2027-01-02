// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOAST_BELL_ATTR, TOAST_FLOOR_SELECTOR } from '@liveworkspace/ui/toast';
import { emptyBarSlots } from '@liveworkspace/workbench/components/chrome/bar-gaps';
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
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      'Your liveplanner settings, kept for your account.',
    );
  });

  // drive.md "The Explorer's sync indicator": Google Drive's sync icon, handed over by the Explorer, sits immediately
  // left of Settings in the bar's own control chrome; without it, nothing.
  it('sets the Drive sync icon immediately left of Settings, in the bar’s chrome', () => {
    const sync = ({ className }: { className: string }) => (
      <button type="button" className={className}>
        Google Drive
      </button>
    );
    render(
      <ExplorerBottomBar
        appName={null}
        onOpenSearch={vi.fn()}
        onPrepareSearch={vi.fn()}
        settingsHref={null}
        onOpenSettings={vi.fn()}
        sync={sync}
      />,
    );
    const icon = screen.getByRole('button', { name: 'Google Drive' });
    const settings = screen.getByRole('button', { name: 'Settings' });
    const search = screen.getByRole('button', { name: 'Search' });
    expect(icon.className).toBe(search.className);
    expect(search.compareDocumentPosition(icon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(icon.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Nothing else sits between them: the icon is Settings' neighbour.
    expect(icon.nextElementSibling ?? icon.parentElement?.nextElementSibling).toBe(
      settings.closest('[data-explorer-bottom-bar] > *'),
    );
  });
});

// Work Tracker 1990: nothing hidden or empty stands in the bar's row, so no gap opens after Settings or the bell.
describe('ExplorerBottomBar leaves no empty slot', () => {
  it('takes no slot for a control hidden or empty, on a phone or wider', () => {
    const { container } = render(
      <ExplorerBottomBar
        appName="liveplanner"
        onOpenSearch={vi.fn()}
        onPrepareSearch={vi.fn()}
        settingsHref="/settings"
      />,
    );
    const bar = container.querySelector('[data-explorer-bottom-bar]')!;
    expect(emptyBarSlots(bar, 'phone').map((el) => el.outerHTML)).toEqual([]);
    expect(emptyBarSlots(bar, 'wide').map((el) => el.outerHTML)).toEqual([]);
  });
});
