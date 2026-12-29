// @vitest-environment jsdom

// per-tab-storage.md "No blank gap before the start" (Work Tracker 2026): while the active page loads, the code of what
// it shows once it lands is fetched ahead: the start while /new's offer stands, else a Participant's or Viewer's
// empty-canvas card, and nothing for an Editor's page with no offer.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { offerKnowledgebaseStart } from './knowledgebase-start';

const TAB = 'tab-1';
const state = vi.hoisted(() => ({
  value: {
    documentId: 'kb-1',
    hydrated: true,
    activeTab: { id: 'tab-1', name: 'Start Here' },
    activeTabLoadState: 'loading',
    isReadOnly: false,
    can: { editPages: true },
    isStructureReadOnly: false,
    tabs: [] as unknown[],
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
vi.mock('@/lib/knowledge-setup/setup-empty', () => ({ pageIsUntouched: () => true }));
vi.mock('@/components/setup/useSetupOffered', () => ({ useSetupOffered: () => null }));
vi.mock('@/components/start/ExampleContentTray', () => ({ ExampleContentTray: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => ({ error: () => {} }) }));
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
  sessionStorage.clear();
  preloaded.length = 0;
  state.value.activeTabLoadState = 'loading';
  state.value.isReadOnly = false;
});

describe('EditorStartPanels while a page loads', () => {
  it('fetches the start for a new knowledgebase /new offered it to', () => {
    offerKnowledgebaseStart(TAB);
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['StartFromTemplates']);
  });

  it('fetches the empty-canvas card for a Participant or Viewer', () => {
    state.value.isReadOnly = true;
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['EmptyCanvasBanner']);
  });

  it('fetches nothing for an Editor with no offer, nor once the page has loaded', () => {
    render(<EditorStartPanels />);
    cleanup();
    state.value.activeTabLoadState = 'ready';
    state.value.isReadOnly = true;
    render(<EditorStartPanels />);
    expect(preloaded).toEqual([]);
  });
});
