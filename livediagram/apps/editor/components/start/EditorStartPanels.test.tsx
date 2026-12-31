// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveTabLoadState, type TabLoadState } from '@/app/document/[id]/editor-page-helpers';
import { EditorStartPanels } from './EditorStartPanels';

// docs/specs/006-document/per-tab-storage.md "No start over a loading tab": switching to a tab whose content has not
// landed shows the tab loader (Canvas's TabLoadOverlay) from its first frame, never the start; the start shows only
// once the tab has loaded and is empty.

let ctx: Record<string, unknown> = {};
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/replay/replay-store', () => ({ useReplayState: () => ({ active: false }) }));
vi.mock('@/components/start/useTemplatePickMove', () => ({ useTemplatePickMove: () => vi.fn() }));
// The template start is loaded on demand (a lazy panel): stand in for it so the test reads only whether it shows, and
// count its code being fetched ahead (per-tab-storage.md "No blank gap before the start").
const preloadStart = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@liveworkspace/ui/lazy-panel', () => ({
  lazyPanel: () =>
    Object.assign(
      function TemplateStart({ mode }: { mode: string }) {
        return <section aria-label={`Start ${mode}`} />;
      },
      { preload: preloadStart },
    ),
}));
vi.mock('@liveworkspace/workbench/components/start/StartAgainTray', () => ({
  StartAgainTray: () => null,
}));
vi.mock('@/components/start/ExampleContentTray', () => ({ ExampleContentTray: () => null }));
vi.mock('@/components/canvas/EmptyCanvasBanner', () => ({
  EmptyCanvasBanner: ({ participant }: { participant?: boolean }) => (
    <section aria-label="Empty canvas">{participant ? 'May add' : 'Looks only'}</section>
  ),
}));

afterEach(() => {
  cleanup();
  preloadStart.mockClear();
});

// The editor as it stands on the active tab: `loaded` and `errored` as the per-tab load leaves them.
function editorOn(tab: {
  loaded: boolean;
  errored?: boolean;
  elements: number;
  readOnly?: boolean;
}): Record<string, unknown> {
  const activeTabLoadState: TabLoadState = deriveTabLoadState({
    hydrated: true,
    hasDocument: true,
    loaded: tab.loaded,
    errored: tab.errored ?? false,
    elementsLength: tab.elements,
    templateChosen: false,
  });
  return {
    hydrated: true,
    zenMode: false,
    embedMode: false,
    pendingDraw: null,
    isReadOnly: tab.readOnly ?? false,
    activeTabConnected: false,
    activeTabLoadState,
    editorMode: { mode: 'diagram' },
    documentId: 'doc-1',
    can: { addContent: false },
    chooseTemplate: vi.fn(),
    activeTab: {
      id: 'tab-2',
      name: 'Tab 2',
      elements: Array.from({ length: tab.elements }, (_, i) => ({ id: `e${i}` })),
    },
  };
}

describe('EditorStartPanels on a lazily loaded tab', () => {
  it('shows no start while the tab has not loaded, so the tab loader shows from the first frame', () => {
    ctx = editorOn({ loaded: false, elements: 0 });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Start diagram' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Empty canvas' })).toBeNull();
  });

  it('shows no start, nor the empty-canvas card, over a tab whose load failed (offline included)', () => {
    ctx = editorOn({ loaded: false, errored: true, elements: 0 });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Start diagram' })).toBeNull();
    ctx = editorOn({ loaded: false, errored: true, elements: 0, readOnly: true });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Empty canvas' })).toBeNull();
  });

  it('shows the start once the tab has loaded and is empty', async () => {
    ctx = editorOn({ loaded: true, elements: 0 });
    render(<EditorStartPanels />);
    expect(await screen.findByRole('region', { name: 'Start diagram' })).toBeTruthy();
  });

  it('shows a Viewer the empty-canvas card once the tab has loaded and is empty, never before', async () => {
    ctx = editorOn({ loaded: false, elements: 0, readOnly: true });
    const { unmount } = render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Empty canvas' })).toBeNull();
    unmount();
    ctx = editorOn({ loaded: true, elements: 0, readOnly: true });
    render(<EditorStartPanels />);
    expect(await screen.findByRole('region', { name: 'Empty canvas' })).toBeTruthy();
  });

  it('shows no start on a loaded tab with content, nor on one a peer delivered before its fetch', () => {
    ctx = editorOn({ loaded: true, elements: 3 });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Start diagram' })).toBeNull();
    cleanup();
    ctx = editorOn({ loaded: false, elements: 2 });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Start diagram' })).toBeNull();
  });
});

describe('EditorStartPanels while a tab loads', () => {
  it('fetches the start’s code for an Editor, so the loader hands straight over to it', () => {
    ctx = editorOn({ loaded: false, elements: 0 });
    render(<EditorStartPanels />);
    expect(screen.queryByRole('region', { name: 'Start diagram' })).toBeNull();
    expect(preloadStart).toHaveBeenCalledTimes(1);
  });

  it('fetches nothing for a Viewer, who gets no start, nor once the tab has loaded', () => {
    ctx = editorOn({ loaded: false, elements: 0, readOnly: true });
    render(<EditorStartPanels />);
    cleanup();
    ctx = editorOn({ loaded: true, elements: 3 });
    render(<EditorStartPanels />);
    expect(preloadStart).not.toHaveBeenCalled();
  });
});

// liveworkspace/docs/specs/011-workbench/first-edit.md "The empty-canvas card": a Participant reads what they may add
// only while the tab takes it.
describe('the empty-canvas card for a Participant', () => {
  const participant = () => ({
    ...editorOn({ loaded: true, elements: 0, readOnly: true }),
    can: { addContent: true },
    createBlocked: false,
  });

  it('points at what they may add', () => {
    ctx = participant();
    render(<EditorStartPanels />);
    expect(screen.getByRole('region', { name: 'Empty canvas' }).textContent).toBe('May add');
  });

  it("is the Viewer's on a locked tab or layer", () => {
    ctx = { ...participant(), createBlocked: true };
    render(<EditorStartPanels />);
    expect(screen.getByRole('region', { name: 'Empty canvas' }).textContent).toBe('Looks only');
  });
});
