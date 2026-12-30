// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorStartPanels } from './EditorStartPanels';

// What someone who cannot edit sees on a tab with no site yet (docs/specs/007-editor/new-site-route.md "The
// empty-canvas hint").

// The active tab's load and the person's role, as each test sets them; and the lazy panels whose code was fetched.
const tab = vi.hoisted(() => ({ loadState: 'ready', readOnly: true }));
const preloaded = vi.hoisted((): string[] => []);

vi.mock('@/app/site/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    hydrated: true,
    zenMode: false,
    embedMode: false,
    isReadOnly: tab.readOnly,
    activeTabConnected: false,
    activeTabLoadState: tab.loadState,
    activeTab: { id: 't1', name: 'Tab 1', elements: [] },
  }),
}));

vi.mock('@liveworkspace/ui/lazy-panel', () => ({
  lazyPanel: (name: string) =>
    Object.assign(() => <p>{name}</p>, {
      preload: () => {
        preloaded.push(name);
        return Promise.resolve();
      },
    }),
}));

afterEach(() => {
  cleanup();
  preloaded.length = 0;
  tab.loadState = 'ready';
  tab.readOnly = true;
});

describe('EditorStartPanels', () => {
  it('shows a Participant or Viewer the empty-canvas card, and an Editor nothing', () => {
    render(<EditorStartPanels />);
    expect(screen.getByText('EmptyCanvasBanner')).toBeTruthy();
    cleanup();
    tab.readOnly = false;
    render(<EditorStartPanels />);
    expect(screen.queryByText('EmptyCanvasBanner')).toBeNull();
  });

  // per-tab-storage.md "No blank gap before the start" and "No start over a loading tab".
  it('fetches the card while the tab loads, without showing it', () => {
    tab.loadState = 'loading';
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['EmptyCanvasBanner']);
    expect(screen.queryByText('EmptyCanvasBanner')).toBeNull();
  });
});
