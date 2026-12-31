// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveplanner/project';

// docs/specs/006-project/offline-mode.md "Warm open of a cloud project": a Dashboard first tab warm-opened from the
// last seen copy draws its page before hydration, handed the shown tabs' kept bodies as its tiles' stand-ins; any other
// Dashboard still waits for hydration.
afterEach(cleanup);

const ctx = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
// The lazy panels whose code was fetched ahead.
const preloaded = vi.hoisted((): string[] => []);
vi.mock('@/app/project/[id]/EditorContext', () => ({ useEditorContext: () => ctx.current }));
vi.mock('@/app/project/[id]/useSelectTab', () => ({ useSelectTab: () => vi.fn() }));
vi.mock('@/components/start/useTemplatePickMove', () => ({ useTemplatePickMove: () => vi.fn() }));
vi.mock('@/hooks/persistence/useIsOfflineProject', () => ({ useIsOfflineProject: () => false }));
// Only the Dashboard page draws here (a Viewer sees no Start Planning; no Form tab): it names what it was handed.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Page(props: { tab?: Tab; standIns?: readonly Tab[] }) {
      return (
        <p>
          Page {props.tab?.id} with {props.standIns?.map((t) => t.name).join(', ')}
        </p>
      );
    },
}));
// The empty-canvas card, a lazy panel as Start Planning is, is drawn for real (it takes a tab's name, not the tab);
// Start Planning stands in as a page that names itself.
vi.mock('@liveworkspace/ui/lazy-panel', async () => {
  const { EmptyCanvasBanner } = await vi.importActual<
    typeof import('@/components/canvas/EmptyCanvasBanner')
  >('@/components/canvas/EmptyCanvasBanner');
  const StartPlanning = () => <p>Page Start Planning</p>;
  return {
    lazyPanel: (name: string) =>
      Object.assign(name === 'EmptyCanvasBanner' ? EmptyCanvasBanner : StartPlanning, {
        preload: () => {
          preloaded.push(name);
          return Promise.resolve();
        },
      }),
  };
});

import { EditorStartPanels } from './EditorStartPanels';

const dashboard = {
  id: 'd1',
  name: 'Overview',
  kind: 'dashboard',
  elements: [],
  dashboard: {
    rows: [
      {
        id: 'r1',
        height: 300,
        slots: [{ id: 'a', span: 12, content: { type: 'tab', tabId: 'b1' } }],
      },
    ],
  },
} as unknown as Tab;
const kept = [{ id: 'b1', name: 'Timeline', kind: 'board', elements: [] } as unknown as Tab];

function mount(over: Record<string, unknown>) {
  ctx.current = {
    hydrated: false,
    zenMode: false,
    embedMode: false,
    activeTab: dashboard,
    isReadOnly: true,
    tabs: [dashboard],
    loadAllTabs: vi.fn(),
    deleteTab: vi.fn(),
    renameTab: vi.fn(),
    projectId: null,
    activeTabConnected: false,
    activeTabLoadState: 'ready',
    can: { level: 'view', addContent: false },
    createBlocked: false,
    activeTabLocked: false,
    loadedTabIds: new Set(),
    warmTabId: null,
    warmRefTabs: [],
    ...over,
  };
  return render(<EditorStartPanels />);
}

describe('EditorStartPanels, a warm-opened Dashboard', () => {
  it('draws the warm-painted Dashboard before hydration, with the tabs its tiles show as kept', () => {
    mount({ warmTabId: 'd1', warmRefTabs: kept });
    expect(screen.getByText('Page d1 with Timeline')).toBeTruthy();
  });

  it('waits for hydration on a Dashboard that is not the warm-painted tab', () => {
    mount({ warmTabId: 'other' });
    expect(screen.queryByText(/^Page/)).toBeNull();
  });

  it('draws it once hydrated, as always', () => {
    mount({ hydrated: true });
    expect(screen.getByText(/^Page d1/)).toBeTruthy();
  });
});

// An empty tab for someone who cannot edit: the empty-canvas card every editor shares, in place of Start Planning
// (liveworkspace/docs/specs/011-workbench/first-edit.md "The empty-canvas card"; plan-mode.md).
describe('EditorStartPanels, an empty tab', () => {
  const empty = { id: 'e1', name: 'Board', kind: 'board', elements: [] } as unknown as Tab;

  it("shows a Viewer the card with the Viewer's line", () => {
    localStorage.clear();
    mount({ hydrated: true, activeTab: empty, tabs: [empty] });
    expect(screen.getByRole('region', { name: 'Board is empty' })).toBeTruthy();
    expect(screen.getByText(/The owner can build it out/)).toBeTruthy();
  });

  const participant = {
    hydrated: true,
    activeTab: empty,
    tabs: [empty],
    can: { level: 'participate', addContent: true },
  };

  it('tells a Participant how to add text', () => {
    localStorage.clear();
    mount(participant);
    expect(screen.getByText(/Double-click an empty spot to add text/)).toBeTruthy();
  });

  // The line follows what a double-click does there now: nothing on a locked tab or layer, before the room has said
  // who they are, or on a tab that is a page of its own.
  it.each([
    ['a locked tab', { createBlocked: true }],
    ['a session with no adder key yet', { can: { level: 'participate', addContent: false } }],
    ['an empty Dashboard tab', { activeTab: { ...empty, kind: 'dashboard' } }],
    ['a Form tab not made yet', { activeTab: { ...empty, kind: 'form' } }],
    ['a Session tab not made yet', { activeTab: { ...empty, kind: 'session' } }],
  ])("gives a Participant the Viewer's line on %s", (_where, over) => {
    localStorage.clear();
    mount({ ...participant, ...over });
    expect(screen.getByText(/The owner can build it out/)).toBeTruthy();
    expect(screen.queryByText(/Double-click/)).toBeNull();
  });

  it('shows an Editor no card (their empty tab is Start Planning)', () => {
    mount({
      hydrated: true,
      activeTab: empty,
      tabs: [empty],
      isReadOnly: false,
      can: { level: 'edit' },
      planTabs: {},
      forms: {},
      trackerImport: {},
      plan: {},
    });
    expect(screen.queryByRole('region', { name: /is empty/ })).toBeNull();
  });

  // per-tab-storage.md "No start over a loading tab": a tab whose content has not landed, or failed to, shows the
  // tab loader or its error card from the first frame, never Start Planning nor the empty-canvas card.
  it('shows neither Start Planning nor the card over a tab still loading or whose load failed', () => {
    const editor = {
      hydrated: true,
      activeTab: empty,
      tabs: [empty],
      isReadOnly: false,
      can: { level: 'edit' },
      planTabs: {},
      forms: {},
      trackerImport: {},
      plan: {},
    };
    mount(editor);
    expect(screen.getByText(/^Page/)).toBeTruthy();
    for (const activeTabLoadState of ['loading', 'error']) {
      cleanup();
      mount({ ...editor, activeTabLoadState });
      expect(screen.queryByText(/^Page/), activeTabLoadState).toBeNull();
      cleanup();
      mount({ hydrated: true, activeTab: empty, tabs: [empty], activeTabLoadState });
      expect(screen.queryByRole('region', { name: /is empty/ }), activeTabLoadState).toBeNull();
    }
  });
});

// per-tab-storage.md "No blank gap before the start": while the tab loads, the code of what it shows once it lands is
// fetched, by role.
describe('EditorStartPanels while a tab loads', () => {
  const empty = { id: 'e1', name: 'Board', kind: 'board', elements: [] } as unknown as Tab;
  const loading = {
    hydrated: true,
    activeTab: empty,
    tabs: [empty],
    activeTabLoadState: 'loading',
  };

  it('fetches Start Planning for an Editor and the empty-canvas card for a Viewer', () => {
    preloaded.length = 0;
    mount({ ...loading, isReadOnly: false, can: { level: 'edit' } });
    expect(preloaded).toEqual(['PlanBoardPicker']);
    cleanup();
    preloaded.length = 0;
    mount(loading);
    expect(preloaded).toEqual(['EmptyCanvasBanner']);
  });

  it('fetches nothing for a tab already loaded', () => {
    preloaded.length = 0;
    mount({ hydrated: true, activeTab: empty, tabs: [empty] });
    expect(preloaded).toEqual([]);
  });
});
