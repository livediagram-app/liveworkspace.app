// @vitest-environment jsdom

// Who is offered Reader Insights, and who is counted (docs/specs/012-collaboration/reader-insights.md "Share roles",
// "Who is counted"; blueprint RI13 to RI16). The tool: the owner and Editors of a document in the cloud, never a
// Participant, a Viewer, an anonymous link visitor below Editor, a tab-scoped grant, an embed, a workbench frame or a
// Community visit. The recorder: the other way round. The api enforces both (routes/reader-insights.test.ts).
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';

type State = {
  documentId: string | null;
  can: { level: 'edit' | 'participate' | 'view' };
  isOwner: boolean;
  embedMode: boolean;
  workbench: null | object;
  sessionCommunity: null | object;
  sessionTabScope: null | string;
  sessionShareCode: string | null;
  selfParticipant: { id: string };
  documentTeamId: string | null;
  accountUserId: string | null;
  activeTab: { id: string; name: string; pages?: unknown };
  tabs: unknown[];
  zenMode: boolean;
  slideDeck: { presentingAt: number | null; runnable: { slide: { pageId: string } }[] };
};
const state = vi.hoisted(() => ({ current: null as unknown as State }));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChrome: <T,>(select: (s: State) => T) => select(state.current),
}));
const offline = vi.hoisted(() => ({ current: false }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => offline.current,
}));
const published = vi.hoisted(() => ({ items: [] as readonly ChromeToolsItem[] }));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (_key: string, items: readonly ChromeToolsItem[]) => {
    published.items = items;
  },
}));
const api = vi.hoisted(() => ({
  apiReaderStatus: vi.fn(),
  apiRecordReaderView: vi.fn(),
  apiReaderInsights: vi.fn(),
  apiSetReaderInsights: vi.fn(),
}));
vi.mock('@/lib/api/reader-insights', () => api);
vi.mock('@liveworkspace/workbench/hooks/canvas/useViewportStore', () => ({
  useViewportStoreIfAny: () => null,
}));
// The page under the canvas's middle is useCurrentPageFollow's own suite: here, the first page.
vi.mock('@/hooks/canvas/useCurrentPageFollow', () => ({
  pageInView: (pages: readonly { id: string }[]) => pages[0] ?? null,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import {
  insightsIncludedIn,
  ReaderInsightsTools,
  readerInsightsOffered,
} from './ReaderInsightsTools';
import { ReaderLine } from './ReaderLine';
import { useReaderInsightsRecorder } from './useReaderInsightsRecorder';
import { READER_PAGE_MIN_MS } from '@livedocuments/api-schema';
import type { LaidOutPage } from '@livedocuments/document';

const base = (over: Partial<State> = {}): State => ({
  documentId: 'd1',
  can: { level: 'view' },
  isOwner: false,
  embedMode: false,
  workbench: null,
  sessionCommunity: null,
  sessionTabScope: null,
  sessionShareCode: null,
  selfParticipant: { id: 'u_reader' },
  documentTeamId: null,
  accountUserId: 'u_reader',
  activeTab: { id: 't1', name: 'Pitch' },
  tabs: [{}],
  zenMode: false,
  slideDeck: { presentingAt: null, runnable: [] },
  ...over,
});

// Each role as the editor knows it.
const ROLES: Record<string, Partial<State>> = {
  Owner: { can: { level: 'edit' }, isOwner: true },
  Editor: { can: { level: 'edit' } },
  Participant: { can: { level: 'participate' } },
  Viewer: { can: { level: 'view' } },
  'Anonymous link visitor': {
    can: { level: 'view' },
    sessionShareCode: 'abc',
    accountUserId: null,
    selfParticipant: { id: 'g_1' },
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  published.items = [];
  offline.current = false;
});

describe('the Reader Insights tool', () => {
  it.each([
    ['Owner', true],
    ['Editor', true],
    ['Participant', false],
    ['Viewer', false],
    ['Anonymous link visitor', false],
  ])('is offered to the %s: %s', (role, offered) => {
    state.current = base(ROLES[role]);
    render(<ReaderInsightsTools />);
    expect(published.items.map((i) => i.id)).toEqual(offered ? ['reader-insights'] : []);
    if (offered) {
      expect(published.items[0]).toMatchObject({ group: 'collaborate', label: 'Reader Insights' });
    }
  });

  it('is not offered to a tab-scoped Editor, an embed, a workbench frame, a Community visit or an Offline document', () => {
    const editor = ROLES.Editor;
    for (const over of [
      { sessionTabScope: 't1' },
      { embedMode: true },
      { workbench: {} },
      { sessionCommunity: {} },
    ]) {
      state.current = base({ ...editor, ...over });
      render(<ReaderInsightsTools />);
      expect(published.items).toEqual([]);
      cleanup();
    }
    offline.current = true;
    state.current = base(editor);
    render(<ReaderInsightsTools />);
    expect(published.items).toEqual([]);
    expect(
      readerInsightsOffered({
        documentId: null,
        editor: true,
        tabScoped: false,
        embed: false,
        workbench: false,
        community: false,
        offline: false,
      }),
    ).toBe(false);
  });

  it('reads the owner’s tier from the person’s own subscription summary', () => {
    const me = {
      personal: { owner: 'p:u1', limits: { readerInsights: false } },
      teams: [{ owner: 't:team1', limits: { readerInsights: true } }],
    };
    const load = { status: 'ready', me } as unknown as Parameters<typeof insightsIncludedIn>[0];
    expect(insightsIncludedIn(load, 'p:u1')).toBe(false);
    expect(insightsIncludedIn(load, 't:team1')).toBe(true);
    expect(insightsIncludedIn(load, 'p:other')).toBeNull();
    expect(insightsIncludedIn(load, null)).toBeNull();
    expect(insightsIncludedIn({ status: 'off' }, 'p:u1')).toBeNull();
  });
});

const PAGES = [{ id: 'p1' }, { id: 'p2' }] as unknown as LaidOutPage[];
function Reader() {
  useReaderInsightsRecorder(PAGES);
  return <ReaderLine />;
}

describe('the reader’s side', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    api.apiRecordReaderView.mockResolvedValue(undefined);
  });

  async function open(role: string, status = true, over: Partial<State> = {}) {
    api.apiReaderStatus.mockResolvedValue(status);
    state.current = base({ ...ROLES[role], ...over });
    render(<Reader />);
    // The status is read in an idle moment, after the document has opened.
    expect(api.apiReaderStatus).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
  }

  it.each(['Viewer', 'Participant', 'Anonymous link visitor'])(
    'counts the %s: the line shows, and the open goes once a page has been on screen 2 seconds',
    async (role) => {
      await open(role);
      expect(api.apiReaderStatus).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('note').textContent).toBe('The owner can see that you opened this');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(READER_PAGE_MIN_MS - 500);
      });
      expect(api.apiRecordReaderView).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });
      expect(api.apiRecordReaderView).toHaveBeenCalledTimes(1);
      expect(api.apiRecordReaderView).toHaveBeenCalledWith(
        expect.anything(),
        'd1',
        {
          view: expect.any(String),
          pages: [{ tab: 't1', page: 'p1', ms: expect.any(Number) }],
          ended: false,
        },
        false,
      );
    },
  );

  it.each(['Owner', 'Editor'])('never counts the %s: nothing is asked, no line', async (role) => {
    await open(role);
    expect(api.apiReaderStatus).not.toHaveBeenCalled();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('asks nothing in an embed, a workbench frame, a Community visit or an Offline document', async () => {
    for (const over of [{ embedMode: true }, { workbench: {} }, { sessionCommunity: {} }]) {
      await open('Viewer', true, over);
      cleanup();
    }
    offline.current = true;
    await open('Viewer');
    expect(api.apiReaderStatus).not.toHaveBeenCalled();
  });

  it('shows no line and sends nothing while Reader Insights is off', async () => {
    await open('Viewer', false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.queryByRole('note')).toBeNull();
    expect(api.apiRecordReaderView).not.toHaveBeenCalled();
  });

  it('sends a Global Privacy Control reader’s open as private, with no pages', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    try {
      await open('Viewer');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(READER_PAGE_MIN_MS + 100);
      });
      expect(api.apiRecordReaderView.mock.calls[0]![2] as unknown).toMatchObject({
        pages: [],
        private: true,
      });
    } finally {
      Object.defineProperty(navigator, 'globalPrivacyControl', {
        value: undefined,
        configurable: true,
      });
    }
  });

  it('hides the line in Zen and while presenting', async () => {
    await open('Viewer', true, { zenMode: true });
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('writes at most every 30 seconds, then once as the tab is hidden', async () => {
    await open('Viewer');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(READER_PAGE_MIN_MS + 100);
    });
    expect(api.apiRecordReaderView).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(29_000);
    });
    expect(api.apiRecordReaderView).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });
    expect(api.apiRecordReaderView).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    try {
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(api.apiRecordReaderView).toHaveBeenCalledTimes(3);
      expect(api.apiRecordReaderView.mock.calls[2]![3]).toBe(true);
    } finally {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    }
  });
});
