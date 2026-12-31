// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubKeepView } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import type { ToastActionSpec } from '@liveworkspace/ui/toast';
import { reloadAfterRevert, resetRevertReload } from '@liveworkspace/snapshots/client';
import { registerSettle } from '@liveworkspace/workbench/lib/settle';
import { onLeaveSave } from '@liveworkspace/workbench/lib/page-leave';
import { registerOpenEdit } from '@liveworkspace/workbench/lib/open-edit';
import { hasUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';

const api = vi.hoisted(() => ({
  late: vi.fn<(typeof import('@/lib/api-client'))['apiGithubLate']>(),
  discard: vi.fn(),
  meta: vi.fn(),
}));
const toast = vi.hoisted(() => ({
  action: vi.fn<(spec: ToastActionSpec) => void>(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/lib/api-client', () => ({
  apiGithubLate: api.late,
  apiDiscardDraft: api.discard,
  apiSaveDocumentMeta: api.meta,
}));
vi.mock('@liveworkspace/ui/toast', () => ({ useToast: () => toast }));

import {
  githubShutNow,
  noteGithubSummary,
  resetGithubKeep,
  setGithubSending,
  setGithubView,
} from '@/lib/github-keep-store';
import { leaveLateNote, takeLateNote } from '@/lib/late-edits';
import { LATE_OPEN_WAIT_MS, useLateEdits, type UnsavedDeck } from './useLateEdits';

// A diagram that locks under somebody (github-diagrams.md "Unsaved when it locks"): whichever way it locks, whatever
// they had in hand is sent for History or offered to copy, and the screen goes back to the diagram.

const view = (over: Partial<GithubKeepView> = {}) =>
  ({ state: 'locked', locking: false, holder: null, ...over }) as GithubKeepView;
const editing = view({ state: 'editing', holder: { name: 'Ana', since: 1, you: true } });

const el = (label: string) => ({ id: 'a', type: 'rectangle', x: 0, y: 0, label });
const board = (label: string, name = 'One') =>
  [{ id: 't1', name, elements: [el(label)] }] as unknown as Tab[];

type Over = {
  edits?: boolean;
  editsWhole?: boolean;
  documentName?: string;
  hydrated?: boolean;
  deck?: string | null;
};

function editor(over: Over = {}) {
  const calls = { drop: vi.fn(), resync: vi.fn(async () => {}), letGo: vi.fn(), saved: vi.fn() };
  const hook = renderHook(() => {
    const [saved] = useState(() => board('Saved'));
    const [tabs, setTabs] = useState(saved);
    const tabsRef = useRef(tabs);
    tabsRef.current = tabs;
    const deckRef = useRef<UnsavedDeck | null>(null);
    deckRef.current = {
      unsaved: () => (over.deck === undefined ? null : { presentation: over.deck }),
      drop: calls.drop,
    };
    const late = useLateEdits({
      documentId: 'd1',
      hydrated: over.hydrated ?? true,
      selfId: 'ana',
      shareCode: 'code',
      edits: over.edits ?? true,
      editsWhole: over.editsWhole ?? true,
      documentName: over.documentName ?? 'Board',
      tabsRef,
      lastSavedTabsRef: useRef(saved),
      lastSavedNameRef: useRef('Board'),
      loadedTabIdsRef: useRef(new Set(['t1'])),
      deckRef,
      resetTabs: setTabs,
      resync: calls.resync,
      letGo: calls.letGo,
      setSaved: calls.saved,
    });
    return { late, tabs, setTabs };
  });
  const label = () => (hook.result.current.tabs[0]!.elements[0] as { label?: string }).label;
  return { hook, calls, label, type: (words: string) => hook.result.current.setTabs(board(words)) };
}
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const sent = () => api.late.mock.calls[0]![3];
const sentLabel = () => (sent().tabs[0]!.elements[0] as { label?: string }).label;
const said = () => toast.action.mock.lastCall![0];
const button = (name: string) => said().actions.find((a) => a.label === name)!;

beforeEach(() => {
  api.late.mockResolvedValue('history');
  api.meta.mockResolvedValue(undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  resetGithubKeep();
  resetRevertReload();
  window.sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const m of [...Object.values(api), ...Object.values(toast)]) m.mockReset();
});

const WAYS: [string, () => void, () => void][] = [
  ['the first lock', () => {}, () => noteGithubSummary('d1', { state: 'locked' })],
  [
    'Give Up, or the idle hour',
    () => setGithubView('d1', editing),
    () => setGithubView('d1', view()),
  ],
  [
    'a lock from another tab',
    () => setGithubView('d1', editing),
    () => setGithubView('d1', view({ state: 'review' })),
  ],
  [
    'a pull request being made elsewhere',
    () => setGithubView('d1', editing),
    () => setGithubView('d1', { ...editing, locking: true }),
  ],
  [
    'a merge that landed while away',
    () => setGithubView('d1', editing),
    () => setGithubView('d1', view({ notice: { id: 'n', kind: 'merged', at: 1 } } as never)),
  ],
  ['this page’s own lock', () => setGithubView('d1', editing), () => setGithubSending('d1', true)],
];

describe('every way it locks', () => {
  it.each(WAYS)(
    '%s: an open edit is committed, kept and said, and the screen put back',
    async (_way, before, lock) => {
      act(before);
      const e = editor();
      const off = registerOpenEdit(() => e.type('Typed late'));
      act(lock);
      off();
      expect(githubShutNow('d1')).toBe(true);
      expect(e.calls.letGo).toHaveBeenCalled();
      expect(hasUnsavedWork()).toBe(true);
      await settle();
      expect(api.late).toHaveBeenCalledTimes(1);
      expect(api.late.mock.calls[0]!.slice(0, 3)).toEqual(['ana', 'd1', 'code']);
      expect(sentLabel()).toBe('Typed late');
      expect(said()).toMatchObject({ sticky: true, important: true });
      expect(said().message).toContain('in History');
      expect(api.discard).toHaveBeenCalledWith('ana', 'd1', 't1');
      expect(e.label()).toBe('Saved');
      expect(e.calls.resync).toHaveBeenCalled();
      expect(hasUnsavedWork()).toBe(false);
    },
  );
});

describe('what was in hand', () => {
  const lock = () => act(() => noteGithubSummary('d1', { state: 'locked' }));

  it('a field waiting for a pause, a tab’s name and a save still waiting', async () => {
    const e = editor();
    act(() => e.hook.result.current.setTabs(board('Waiting')));
    const off = onLeaveSave(() => e.hook.result.current.setTabs(board('Waiting', 'Renamed')));
    lock();
    off();
    await settle();
    expect(sentLabel()).toBe('Waiting');
    expect(sent().order).toEqual([{ id: 't1', name: 'Renamed', folder: null }]);
  });

  it('slides not saved', async () => {
    const e = editor({ deck: '{"decks":[]}' });
    lock();
    await settle();
    expect(sent()).toEqual({ tabs: [], presentation: '{"decks":[]}' });
    expect(e.calls.drop).toHaveBeenCalled();
  });

  it('the diagram’s own name is saved as ever, not kept', async () => {
    editor({ documentName: 'New name' });
    lock();
    await settle();
    expect(api.meta).toHaveBeenCalledWith('ana', { id: 'd1', name: 'New name' }, 'code');
    expect(api.late).not.toHaveBeenCalled();
  });

  it('nothing at all: nothing is sent or said', async () => {
    const e = editor();
    lock();
    await settle();
    expect(api.late).not.toHaveBeenCalled();
    expect(toast.action).not.toHaveBeenCalled();
    expect(e.calls.letGo).toHaveBeenCalled();
  });

  it('a Viewer has nothing in hand, and a diagram still opening neither', async () => {
    const viewer = editor({ edits: false });
    act(() => viewer.type('x'));
    lock();
    await settle();
    expect(viewer.calls.letGo).not.toHaveBeenCalled();
    act(() => resetGithubKeep());
    const opening = editor({ hydrated: false });
    act(() => opening.type('x'));
    lock();
    await settle();
    expect(api.late).not.toHaveBeenCalled();
  });

  it('a comment being written keeps its caret', async () => {
    const field = document.body.appendChild(document.createElement('textarea'));
    field.focus();
    editor();
    lock();
    await settle();
    expect(document.activeElement).toBe(field);
    field.remove();
  });
});

describe('what can’t be kept', () => {
  const lose = async (over: Over = {}) => {
    const e = editor(over);
    act(() => e.type('Typed late'));
    act(() => noteGithubSummary('d1', { state: 'locked' }));
    await settle();
    return e;
  };

  it('a Participant’s is offered to copy, asked of nobody', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const e = await lose({ editsWhole: false });
    expect(api.late).not.toHaveBeenCalled();
    expect(said()).toMatchObject({ tone: 'warning', sticky: true });
    expect(said().actions.map((a) => a.label)).toEqual(['Copy', 'Copy Text']);
    expect(e.label()).toBe('Saved');
    button('Copy Text').onSelect();
    await settle();
    expect(writeText).toHaveBeenCalledWith('Typed late');
    expect(toast.success).toHaveBeenCalled();
    // Still offered: closing it is the person's.
    expect(toast.action).toHaveBeenCalledTimes(2);
  });

  it('a clipboard that refuses says so and keeps offering', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('no')) } });
    await lose({ editsWhole: false });
    button('Copy').onSelect();
    await settle();
    expect(toast.error).toHaveBeenCalled();
    expect(toast.action).toHaveBeenCalledTimes(2);
  });

  it('a refusal offers a copy, and a lost answer another try', async () => {
    api.late.mockResolvedValueOnce('refused');
    await lose();
    expect(said().actions.map((a) => a.label)).toEqual(['Copy', 'Copy Text']);
    cleanup();
    act(() => resetGithubKeep());
    api.late.mockRejectedValueOnce(new Error('offline'));
    await lose();
    expect(said().message).toContain("didn't answer");
    button('Try Again').onSelect();
    await settle();
    expect(said().message).toContain('in History');
  });

  it('with nothing to copy, says it was not kept', async () => {
    editor({ editsWhole: false, deck: null });
    act(() => noteGithubSummary('d1', { state: 'locked' }));
    await settle();
    expect(said()).toMatchObject({ actions: [] });
    expect(said().message).toContain("weren't kept");
  });
});

describe('a form nobody had finished', () => {
  const form = (words: string | undefined) => registerSettle(() => words);

  it('alone, is offered to copy and asked of nobody', async () => {
    editor();
    const off = form('Half an action');
    act(() => noteGithubSummary('d1', { state: 'locked' }));
    off();
    await settle();
    expect(api.late).not.toHaveBeenCalled();
    expect(said()).toMatchObject({ tone: 'warning', sticky: true });
    expect(said().actions.map((a) => a.label)).toEqual(['Copy']);
  });

  it.each([
    ['history', ['Open History', 'Copy Text']],
    ['same', ['Copy']],
  ] as const)(
    'beside edits that are kept (%s), is still offered, across a reload too',
    async (kept, buttons) => {
      api.late.mockResolvedValue(kept);
      const e = editor();
      act(() => e.type('Typed late'));
      const off = form('Half an action');
      const reload = vi.fn();
      act(() => reloadAfterRevert(reload));
      await settle();
      expect(reload).toHaveBeenCalledTimes(1);
      cleanup();
      editor();
      expect(said().actions.map((a) => a.label)).toEqual(buttons);
      act(() => {
        resetGithubKeep();
        resetRevertReload();
      });
      const again = editor();
      act(() => again.type('Typed later'));
      act(() => noteGithubSummary('d1', { state: 'locked' }));
      off();
      await settle();
      expect(said().actions.map((a) => a.label)).toEqual(buttons);
    },
  );
});

describe('while the api still counts them as editing', () => {
  it('a lock that fails gives the edits back to the editor', async () => {
    act(() => setGithubView('d1', editing));
    const e = editor();
    act(() => e.type('Typed late'));
    api.late.mockResolvedValue('open');
    vi.useFakeTimers();
    act(() => setGithubSending('d1', true));
    await act(() => vi.advanceTimersByTimeAsync(LATE_OPEN_WAIT_MS * 1.5));
    expect(api.late).toHaveBeenCalledTimes(2);
    act(() => setGithubSending('d1', false));
    await act(() => vi.advanceTimersByTimeAsync(LATE_OPEN_WAIT_MS));
    expect(e.label()).toBe('Typed late');
    expect(toast.action).not.toHaveBeenCalled();
  });

  it('one that lands keeps them, and one that never settles offers a copy', async () => {
    act(() => setGithubView('d1', editing));
    const e = editor();
    act(() => e.type('Typed late'));
    api.late.mockResolvedValue('open');
    vi.useFakeTimers();
    act(() => setGithubSending('d1', true));
    await act(() => vi.advanceTimersByTimeAsync(LATE_OPEN_WAIT_MS * 30));
    expect(said()).toMatchObject({ tone: 'warning' });
    expect(e.label()).toBe('Saved');
  });
});

describe('a page about to load again', () => {
  it('waits, takes no more edits, and says it once back', async () => {
    const e = editor();
    act(() => e.type('Typed late'));
    const reload = vi.fn();
    act(() => reloadAfterRevert(reload));
    expect(reload).not.toHaveBeenCalled();
    expect(githubShutNow('d1')).toBe(true);
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(toast.action).not.toHaveBeenCalled();
    cleanup();
    editor();
    expect(said().message).toContain('in History');
    expect(takeLateNote('d1')).toBeNull();
  });

  it('an ordinary diagram reverted loads again as ever, its own drafts left to it', async () => {
    api.late.mockResolvedValue('open');
    const e = editor();
    const reload = vi.fn();
    act(() => reloadAfterRevert(reload));
    expect(reload).toHaveBeenCalledTimes(1);
    act(() => resetRevertReload());
    act(() => e.type('Typed late'));
    act(() => reloadAfterRevert(reload));
    await settle();
    expect(reload).toHaveBeenCalledTimes(2);
    expect(githubShutNow('d1')).toBe(false);
    expect(takeLateNote('d1')).toBeNull();
  });

  it('takes over from a lock already being answered, sending once', async () => {
    const e = editor();
    act(() => e.type('Typed late'));
    const reload = vi.fn();
    act(() => {
      noteGithubSummary('d1', { state: 'locked' });
      reloadAfterRevert(reload);
    });
    await settle();
    expect(api.late).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(toast.action).not.toHaveBeenCalled();
  });

  it('carries what was refused across the load to be copied, and stays when it can’t', async () => {
    api.late.mockResolvedValue('refused');
    const e = editor();
    act(() => e.type('Typed late'));
    const reload = vi.fn();
    act(() => reloadAfterRevert(reload));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(takeLateNote('d1')).toMatchObject({
      outcome: 'refused',
      edits: { copy: { words: 'Typed late' } },
    });

    act(() => {
      resetGithubKeep();
      resetRevertReload();
    });
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    act(() => reloadAfterRevert(reload));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(said()).toMatchObject({ tone: 'warning', sticky: true });
    full.mockRestore();
  });

  it('says a note left for it as it opens', () => {
    leaveLateNote({
      documentId: 'd1',
      outcome: 'refused',
      tabIds: [],
      edits: { body: { tabs: [] }, copy: { elements: null, words: 'Typed' } },
    });
    editor();
    expect(said().actions.map((a) => a.label)).toEqual(['Copy']);
  });
});

describe('a draft found with the diagram shut', () => {
  it('goes to History, without where its tab sits, and leaves the screen alone', async () => {
    const e = editor();
    act(() => e.hook.result.current.late.sendDraft(board('Drafted', 'Renamed')[0]!));
    await settle();
    expect(sentLabel()).toBe('Drafted');
    expect(sent()).not.toHaveProperty('order');
    expect(api.discard).toHaveBeenCalledWith('ana', 'd1', 't1');
    expect(e.calls.resync).not.toHaveBeenCalled();
  });
});
