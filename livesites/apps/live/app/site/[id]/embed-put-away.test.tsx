// @vitest-environment jsdom
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyDynamic, stubSlice } from '@liveworkspace/workbench/lib/testing/embed-put-away';

// A site archived or deleted while it is open in an embed (liveworkspace/docs/specs/004-index/one-explorer.md "Put
// away while open in an embed", Work Tracker 2121): the embed stays where it is, leaves the room, and shows the dead
// link's card with nothing of the file in it. The full editor still leaves for the Explorer.

type RoomOptions = {
  enabled: boolean;
  embed: boolean;
  onItemArchived: () => void;
};
const harness = vi.hoisted(() => ({
  room: null as unknown,
  state: {} as Record<string, unknown>,
}));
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

const { useEditorCollaboration } = await import('./editor-state/useEditorCollaboration');
const { editorView } = await import('./editor-state/editor-view');
const { useEditorWorkbench } = await import('./editor-state/useEditorWorkbench');
const { default: LivePage } = await import('./editor-page');

const assign = vi.fn();
const room = () => harness.room as RoomOptions;

beforeEach(() => {
  harness.room = null;
  document.title = '';
  vi.stubGlobal('location', {
    ...window.location,
    pathname: '/embed',
    search: '?s=code',
    origin: 'https://livesites.app',
    host: 'livesites.app',
    assign,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  assign.mockReset();
});

type Slices = Parameters<typeof useEditorCollaboration>[0];

const TAB = { id: 't1', name: 'Tab', elements: [] };

// The room slice, on slices that hold only what decides this.
function mountRoom(embed: boolean) {
  const siteSlice = stubSlice<Slices['siteSlice']>({
    embedMode: embed,
    tabs: [TAB],
    workbench: null,
    hydrated: false,
  });
  const selectionSlice = stubSlice<Slices['selectionSlice']>({ activeId: 't1' });
  const toolsSlice = stubSlice<Slices['toolsSlice']>();
  const persistenceSlice = stubSlice<Slices['persistenceSlice']>();
  return renderHook(
    ({ trashed }) => {
      const sessionSlice = stubSlice<Slices['sessionSlice']>({
        siteId: 'f1',
        hydrated: false,
        siteTeamId: null,
        livePresence: [],
        sessionShareCode: 'code',
        realtime: stubSlice({ isOwner: false, sessionCommunity: null }),
        siteTrashed: { trashed },
        tabsRef: { current: [TAB] },
      });
      return useEditorCollaboration({
        siteSlice,
        selectionSlice,
        toolsSlice,
        sessionSlice,
        persistenceSlice,
      }).embedUnavailable;
    },
    { initialProps: { trashed: false } },
  );
}

describe('the site’s room once the file is put away', () => {
  it('keeps an embed in place when archived, and leaves the room for good', () => {
    const { result } = mountRoom(true);
    expect(room()).toMatchObject({ enabled: true, embed: true });
    act(() => room().onItemArchived());
    expect(result.current).toBe(true);
    expect(room().enabled).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('does the same when deleted', () => {
    const { result, rerender } = mountRoom(true);
    rerender({ trashed: true });
    expect(result.current).toBe(true);
    expect(room().enabled).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('leaves the full editor for the Explorer when archived, and its deleted card when deleted', () => {
    const { result, rerender } = mountRoom(false);
    expect(room()).toMatchObject({ enabled: true, embed: false });
    act(() => room().onItemArchived());
    expect(assign).toHaveBeenCalledWith('/explorer?ended=archived');
    rerender({ trashed: true });
    expect(result.current).toBe(false);
  });

  it('reaches the page through the editor’s view', () => {
    const slices = { collaborationSlice: stubSlice({ embedUnavailable: true }) };
    expect(editorView(stubSlice(slices)).embedUnavailable).toBe(true);
  });
});

describe('a live embed’s frame of a put away site', () => {
  it('tells its host, which takes the frame away', () => {
    const end = vi.fn();
    const workbench = { end, port: null };
    renderHook(() =>
      useEditorWorkbench({
        siteSlice: stubSlice({ workbench }),
        selectionSlice: stubSlice(),
        sessionSlice: stubSlice({ siteTrashed: { trashed: false } }),
        persistenceSlice: stubSlice({ tabRevisions: stubSlice() }),
        collaborationSlice: stubSlice({ changesetFeed: stubSlice(), embedUnavailable: true }),
      }),
    );
    expect(end).toHaveBeenCalledWith('trashed');
  });
});

describe('the embed of a put away site', () => {
  const stateOf = (over: object) => ({
    siteName: 'Secret file',
    activeTab: { name: 'Secret tab' },
    siteNotFound: false,
    loadError: null,
    sharePasswordGate: null,
    loadingSite: false,
    siteTrashed: { trashed: false, restorable: null, restore: async () => {} },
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
        siteTrashed: {
          trashed: how === 'deleted',
          restorable: { trashedAt: 1, reason: null },
          restore: async () => {},
        },
      });
      render(<LivePage surface="embed" />);
      expect(await screen.findByRole('heading', { name: 'No Longer Shared' })).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toContain(
        'This site is no longer shared at this link.',
      );
      expect(document.title).toBe('No Longer Shared | livesites');
      expect(document.body.textContent).not.toContain('Secret');
      // Nothing the keyboard can reach.
      expect(document.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
    },
  );

  it('shows the same card after a reload, when its link opens nothing', async () => {
    harness.state = stateOf({ siteNotFound: true });
    render(<LivePage surface="embed" />);
    expect(await screen.findByRole('heading', { name: 'No Longer Shared' })).toBeTruthy();
    expect(document.title).toBe('No Longer Shared | livesites');
    expect(document.querySelectorAll('button, a')).toHaveLength(0);
  });

  it('leaves the full editor its deleted card', async () => {
    harness.state = stateOf({
      siteTrashed: { trashed: true, restorable: null, restore: async () => {} },
    });
    render(<LivePage />);
    expect(await screen.findByRole('heading', { name: 'This site was deleted' })).toBeTruthy();
  });
});
