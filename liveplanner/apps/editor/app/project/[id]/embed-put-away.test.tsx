// @vitest-environment jsdom
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorSurface } from '@liveworkspace/workbench/lib/editor-surface';
import { lazyDynamic, stubSlice } from '@liveworkspace/workbench/lib/testing/embed-put-away';

// A plan archived or deleted while it is open in an embed (liveworkspace/docs/specs/004-index/one-explorer.md "Put
// away while open in an embed", Work Tracker 2121): the embed stays where it is, leaves the room, and shows the dead
// link's card with nothing of the file in it. The full editor still leaves for the Explorer.

type RoomOptions = {
  enabled: boolean;
  embed: boolean;
  onItemArchived: () => void;
  resyncFromServer: (scope?: object) => Promise<void>;
};
const harness = vi.hoisted(() => ({
  room: null as unknown,
  state: {} as Record<string, unknown>,
  // Stand-ins for what a resync asks again.
  again: {} as {
    cards?: () => void;
    sheets?: () => void;
    tabs?: (scope?: object) => Promise<void>;
  },
}));
vi.mock('@/hooks/plan/usePlanItems', async (original) => {
  const real = await original<typeof import('@/hooks/plan/usePlanItems')>();
  const usePlanItems: typeof real.usePlanItems = (options) => {
    const items = real.usePlanItems(options);
    return { ...items, refetch: harness.again.cards ?? items.refetch };
  };
  return { ...real, usePlanItems };
});
vi.mock('@/hooks/sheets/useSheetsBridge', async (original) => {
  const real = await original<typeof import('@/hooks/sheets/useSheetsBridge')>();
  const useSheetsBridge: typeof real.useSheetsBridge = (options) => {
    const sheets = real.useSheetsBridge(options);
    return { ...sheets, resync: harness.again.sheets ?? sheets.resync };
  };
  return { ...real, useSheetsBridge };
});
vi.mock('./useRoomConnection', () => ({
  useRoomConnection: (options: unknown) => {
    harness.room = options;
  },
}));
vi.mock('./usePresenceBroadcast', () => ({ usePresenceBroadcast: () => {} }));
vi.mock('./usePerTabLoad', () => ({ usePerTabLoad: () => ({}) }));
vi.mock('./useEditorState', () => ({ useEditorState: () => harness.state }));
vi.mock('./useWorkbenchMessages', () => ({ useWorkbenchMessages: () => {} }));
vi.mock('./EditorView', () => ({ EditorView: () => <button>Secret file on its canvas</button> }));
vi.mock('@/components/dialogs/ConversionHandoff', () => ({ ConversionHandoff: () => null }));
vi.mock('@/components/chrome/EditorHeader', () => ({ EditorHeader: () => <header /> }));
vi.mock('@liveworkspace/workbench/lib/icon-registry', async (original) => ({
  ...(await original<object>()),
  ensureCoreIconCatalogs: async () => {},
}));
vi.mock('@liveworkspace/workbench/lib/idle-prefetch', () => ({
  prefetchWhenIdle: () => undefined,
}));
vi.mock('next/dynamic', () => ({ default: lazyDynamic }));

const { useEditorPlanData } = await import('./editor-state/useEditorPlanData');
const { useEditorShortcuts } = await import('./editor-state/useEditorShortcuts');
const { buildEditorView } = await import('./editor-state/editor-view');
const { default: LivePage } = await import('./editor-page');

const assign = vi.fn();
const room = () => harness.room as RoomOptions;

beforeEach(() => {
  harness.room = null;
  harness.again = {};
  document.title = '';
  vi.stubGlobal('location', {
    ...window.location,
    pathname: '/embed',
    search: '?s=code',
    origin: 'https://liveplanner.app',
    host: 'liveplanner.app',
    assign,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  assign.mockReset();
});

type Slices = Parameters<typeof useEditorPlanData>;

const TAB = { id: 't1', name: 'Tab', elements: [] };

// The room slice, on slices that hold only what decides this.
function mountRoom(surface: EditorSurface) {
  const env = stubSlice<Slices[0]>({
    embedMode: surface === 'embed',
    surface,
    workbench: null,
    hydrated: false,
  });
  const selection = stubSlice<Slices[1]>({ activeId: 't1' });
  const project = stubSlice<Slices[2]>({
    tabs: [TAB],
    tabsRef: { current: [TAB] },
    projectId: 'f1',
    hydrated: false,
  });
  const dialogs = stubSlice<Slices[3]>();
  const persistence = stubSlice<Slices[5]>(
    harness.again.tabs ? { resyncFromServer: harness.again.tabs } : {},
  );
  return renderHook(
    ({ trashed }) => {
      const collaboration = stubSlice<Slices[4]>({
        livePresence: [],
        projectTeamId: null,
        sessionShareCode: 'code',
        realtime: stubSlice({ isOwner: false, sessionCommunity: null }),
        projectTrashed: { trashed },
        tabsRef: { current: [TAB] },
      });
      return useEditorPlanData(env, selection, project, dialogs, collaboration, persistence)
        .embedUnavailable;
    },
    { initialProps: { trashed: false } },
  );
}

describe('the plan’s room once the file is put away', () => {
  it('keeps an embed in place when archived, and leaves the room for good', () => {
    const { result } = mountRoom('embed');
    expect(room()).toMatchObject({ enabled: true, embed: true });
    act(() => room().onItemArchived());
    expect(result.current).toBe(true);
    expect(room().enabled).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('does the same when deleted', () => {
    const { result, rerender } = mountRoom('embed');
    rerender({ trashed: true });
    expect(result.current).toBe(true);
    expect(room().enabled).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('leaves the full editor for the Explorer when archived, and its deleted card when deleted', () => {
    const { result, rerender } = mountRoom('app');
    expect(room()).toMatchObject({ enabled: true, embed: false });
    act(() => room().onItemArchived());
    expect(assign).toHaveBeenCalledWith('/explorer?ended=archived');
    rerender({ trashed: true });
    expect(result.current).toBe(false);
  });

  it('reaches the page through the editor’s view', () => {
    const slices = { planDataSlice: stubSlice({ embedUnavailable: true }) };
    expect(buildEditorView(stubSlice(slices)).embedUnavailable).toBe(true);
  });

  it('keeps the Inbox’s card page in place too', () => {
    const { result } = mountRoom('inbox-card');
    act(() => room().onItemArchived());
    expect(result.current).toBe(true);
    expect(assign).not.toHaveBeenCalled();
  });

  it('leaves a developer tool’s workbench as the full editor', () => {
    mountRoom('workbench');
    act(() => room().onItemArchived());
    expect(assign).toHaveBeenCalledWith('/explorer?ended=archived');
  });
});

describe('a live embed’s frame of a put away plan', () => {
  // useEditorShortcuts, which ends a workbench page, on slices that hold only what decides this.
  const endsOf = (embedMode: boolean) => {
    const end = vi.fn();
    type All = Parameters<typeof useEditorShortcuts>;
    const env = stubSlice<All[0]>({ embedMode, workbench: { end } });
    const collaboration = stubSlice<All[4]>({ projectTrashed: { trashed: false } });
    const planData = stubSlice<All[6]>({ embedUnavailable: true });
    renderHook(() =>
      useEditorShortcuts(
        env,
        stubSlice(),
        stubSlice({ tabs: [TAB] }),
        stubSlice(),
        collaboration,
        stubSlice(),
        planData,
        stubSlice(),
        stubSlice(),
        stubSlice(),
        stubSlice(),
        stubSlice(),
        stubSlice(),
      ),
    );
    return end;
  };

  it('tells its host, which takes the frame away', () => {
    expect(endsOf(true)).toHaveBeenCalledWith('trashed');
  });

  it('leaves the Inbox’s card page to say why itself', () => {
    expect(endsOf(false)).not.toHaveBeenCalled();
  });
});

describe('the embed of a put away plan', () => {
  const stateOf = (over: object) => ({
    projectName: 'Secret file',
    activeTab: { name: 'Secret tab' },
    projectNotFound: false,
    loadError: null,
    sharePasswordGate: null,
    loadingProject: false,
    projectTrashed: { trashed: false, restorable: null, restore: async () => {} },
    commentMentions: null,
    commentReactions: null,
    embedUnavailable: false,
    ...over,
  });

  it.each(['archived', 'deleted'])(
    'says it is no longer shared, naming nothing: %s',
    async (how) => {
      harness.state = stateOf({
        embedUnavailable: true,
        // Someone who could restore it is offered nothing here either.
        projectTrashed: {
          trashed: how === 'deleted',
          restorable: { trashedAt: 1, reason: null },
          restore: async () => {},
        },
      });
      render(<LivePage surface="embed" />);
      expect(await screen.findByRole('heading', { name: 'No Longer Shared' })).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toContain(
        'This plan is no longer shared at this link.',
      );
      expect(document.title).toBe('No Longer Shared | liveplanner');
      expect(document.body.textContent).not.toContain('Secret');
      // Nothing the keyboard can reach.
      expect(document.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
    },
  );

  it('shows the same card after a reload, when its link opens nothing', async () => {
    harness.state = stateOf({ projectNotFound: true });
    render(<LivePage surface="embed" />);
    expect(await screen.findByRole('heading', { name: 'No Longer Shared' })).toBeTruthy();
    expect(document.title).toBe('No Longer Shared | liveplanner');
    expect(document.querySelectorAll('button, a')).toHaveLength(0);
  });

  it('leaves the full editor its deleted card', async () => {
    harness.state = stateOf({
      projectTrashed: { trashed: true, restorable: null, restore: async () => {} },
    });
    render(<LivePage />);
    expect(await screen.findByRole('heading', { name: 'This plan was deleted' })).toBeTruthy();
  });

  it('says so on the Inbox’s card page, as for one already gone', async () => {
    harness.state = stateOf({ embedUnavailable: true });
    render(<LivePage surface="inbox-card" />);
    expect(document.body.textContent).not.toContain('Secret');
    expect(document.body.textContent).not.toBe('');
  });
});

// docs/specs/012-collaboration/resync-without-reload.md: what a resync reads besides the tabs.
describe('the plan’s cards in a resync', () => {
  it('are read again after a gap, not as it joins or for one tab', async () => {
    const cards = vi.fn();
    const sheets = vi.fn();
    const resync = vi.fn(async (_scope?: object) => undefined);
    harness.again = { cards, sheets, tabs: resync };
    mountRoom('app');
    await room().resyncFromServer({ joined: true });
    await room().resyncFromServer({ tabIds: ['t1'] });
    expect(cards).not.toHaveBeenCalled();
    expect(sheets).not.toHaveBeenCalled();
    await room().resyncFromServer();
    expect(cards).toHaveBeenCalledTimes(1);
    expect(sheets).toHaveBeenCalledTimes(1);
    expect(resync.mock.calls).toEqual([[{ joined: true }], [{ tabIds: ['t1'] }], [undefined]]);
  });
});
