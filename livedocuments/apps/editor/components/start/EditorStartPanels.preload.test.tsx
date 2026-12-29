// @vitest-environment jsdom

// per-tab-storage.md "No blank gap before the start" (Work Tracker 2026): while the active tab loads, the code of what
// it shows once it lands is fetched ahead, by role: an Editor's template start, a Participant's or Viewer's
// empty-canvas card.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  value: {
    documentId: 'doc-1',
    authLoaded: true,
    accountUserId: 'u1',
    activeTab: { id: 'tab-1', name: 'Tab 1', elements: [] as unknown[] },
    activeTabLoadState: 'loading',
    isReadOnly: false,
  },
}));
const preloaded = vi.hoisted((): string[] => []);

vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChromeStore: () => ({ get: () => state.value }),
  useEditorChrome: (pick: (s: typeof state.value) => unknown) => pick(state.value),
}));
vi.mock('@/components/start/useTemplateStartShown', () => ({
  templateStartShownOf: () => false,
  emptyCardShownOf: () => false,
}));
vi.mock('@/components/start/useTemplatePickMove', () => ({ useTemplatePickMove: () => () => {} }));
vi.mock('@/components/start/ExampleContentTray', () => ({ ExampleContentTray: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@liveworkspace/ui/lazy-panel', () => ({
  lazyPanel: (name: string) =>
    Object.assign(() => null, {
      preload: () => {
        preloaded.push(name);
        return Promise.resolve();
      },
    }),
}));

const { EditorStartPanels } = await import('./EditorStartPanels');

afterEach(() => {
  cleanup();
  preloaded.length = 0;
  state.value.activeTabLoadState = 'loading';
  state.value.isReadOnly = false;
});

describe('EditorStartPanels while a tab loads', () => {
  it('fetches the template start for an Editor', () => {
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['StartFromTemplates']);
  });

  it('fetches the empty-canvas card for a Participant or Viewer', () => {
    state.value.isReadOnly = true;
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['EmptyCanvasBanner']);
  });

  it('fetches nothing once the tab has loaded', () => {
    state.value.activeTabLoadState = 'ready';
    render(<EditorStartPanels />);
    expect(preloaded).toEqual([]);
  });
});
