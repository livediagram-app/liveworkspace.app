// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TabDraftEvent } from '../../lib/api/tab-drafts';
import type { ToastOptions } from '../ui/useToast';
import {
  draftDroppedMessage,
  draftRestoredMessage,
  wordsOf,
  useTabDrafts,
  withDraft,
  type TabDraftDoors,
} from './useTabDrafts';

// The editor's side of the drafts (each product's docs/specs/006-*/delta-saves.md "Drafts of unsaved changes"): a
// draft a load put back goes on screen over its stored tab for an Editor, and one overtaken is said.

type Tab = { id: string; name: string; elements: unknown[]; folder?: string; folderColor?: string };

const listeners = new Set<(e: TabDraftEvent) => void>();
const replays = new Map<string, Tab>();
const discarded: string[] = [];
const drafts: TabDraftDoors<Tab> = {
  onDraft: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  discard: (ownerId, itemId, tabId) => void discarded.push(`${ownerId}/${itemId}/${tabId}`),
  takeReplay: (ownerId, itemId, tabId) => {
    const key = `${ownerId}/${itemId}/${tabId}`;
    const tab = replays.get(key) ?? null;
    replays.delete(key);
    return tab;
  },
};

const el = (id: string, label: string) => ({ id, type: 'text', x: 0, y: 0, label });
const storedTab: Tab = { id: 't1', name: 'Board', elements: [el('a', 'stored')], folder: 'F' };
const draftTab: Tab = { id: 't1', name: 'Board', elements: [el('a', 'draft')] };

describe('withDraft', () => {
  it('puts the draft over the stored tab, keeping the local folder', () => {
    const next = withDraft([storedTab], [storedTab], draftTab);
    expect(next[0]).toEqual({ ...draftTab, folder: 'F' });
    // The folder was given a new colour after the draft was kept: the colour is the folder's, never the draft's.
    const recoloured = { ...storedTab, folderColor: '#00ff00' };
    const old = { ...draftTab, folder: 'F', folderColor: '#ff0000' };
    expect(withDraft([recoloured], [recoloured], old)[0]!.folderColor).toBe('#00ff00');
  });

  it('leaves a tab edited since the load, a tab not on screen, or one with no baseline', () => {
    const edited = { ...storedTab, elements: [el('a', 'typed')] };
    const tabs = [edited];
    expect(withDraft(tabs, [storedTab], draftTab)).toBe(tabs);
    expect(withDraft([], [storedTab], draftTab)).toEqual([]);
    const shown = [storedTab];
    expect(withDraft(shown, [], draftTab)).toBe(shown);
  });
});

describe('the messages', () => {
  it('name the tab, or say this tab', () => {
    expect(draftDroppedMessage('Board')).toBe(
      "Couldn't apply your last unsaved edit to “Board”: the tab changed since.",
    );
    expect(draftDroppedMessage(null)).toContain('to this tab:');
    expect(draftRestoredMessage('Board')).toBe('Restored your last unsaved edit to “Board”.');
    expect(draftRestoredMessage('')).toBe('Restored your last unsaved edit to this tab.');
  });
});

describe('useTabDrafts', () => {
  beforeEach(() => {
    listeners.clear();
    replays.clear();
    discarded.length = 0;
  });

  function mount(
    over: {
      mayEdit?: boolean;
      loaded?: string[];
      itemId?: string | null;
      whileShut?: (draft: Tab) => void;
    } = {},
  ) {
    const tabsRef = { current: [storedTab] };
    const lastSavedTabsRef = { current: [storedTab] };
    const applied: Tab[][] = [];
    const applyLoaded = vi.fn((apply: (tabs: Tab[]) => Tab[]) => {
      tabsRef.current = apply(tabsRef.current);
      applied.push(tabsRef.current);
    });
    const toast = { info: vi.fn(), warning: vi.fn() };
    const props = {
      drafts,
      hydrated: true,
      itemId: over.itemId === undefined ? 'd1' : over.itemId,
      selfId: 'me',
      mayEdit: over.mayEdit ?? true,
      tabsRef,
      lastSavedTabsRef,
      loadedTabIds: new Set(over.loaded ?? ['t1']) as ReadonlySet<string>,
      applyLoaded,
      toast,
      copyOf: (els: unknown[]) => JSON.stringify(els),
      whileShut: over.whileShut ?? null,
    };
    const hook = renderHook((p: typeof props) => useTabDrafts(p), { initialProps: props });
    const emit = (e: Partial<TabDraftEvent>) =>
      act(() => {
        for (const listener of listeners) {
          listener({ kind: 'replay', ownerId: 'me', itemId: 'd1', tabId: 't1', name: null, ...e });
        }
      });
    return { hook, props, emit, applyLoaded, toast, tabsRef };
  }

  it('puts a draft back on screen for an Editor, once, and says so', () => {
    const { emit, applyLoaded, toast, tabsRef } = mount();
    replays.set('me/d1/t1', draftTab);
    emit({});
    expect(applyLoaded).toHaveBeenCalledTimes(1);
    expect(tabsRef.current[0]!.elements).toEqual(draftTab.elements);
    expect(toast.info).toHaveBeenCalledWith(draftRestoredMessage('Board'));
    expect(discarded).toEqual([]);
    emit({});
    expect(applyLoaded).toHaveBeenCalledTimes(1);
  });

  it('waits for the tab to load, then takes the draft', () => {
    const { hook, props, emit, applyLoaded } = mount({ loaded: [] });
    replays.set('me/d1/t1', draftTab);
    emit({});
    expect(applyLoaded).not.toHaveBeenCalled();
    hook.rerender({ ...props, loadedTabIds: new Set(['t1']) });
    expect(applyLoaded).toHaveBeenCalledTimes(1);
  });

  it('a session that may not edit leaves the draft waiting', () => {
    const { emit, applyLoaded } = mount({ mayEdit: false });
    replays.set('me/d1/t1', draftTab);
    emit({});
    expect(applyLoaded).not.toHaveBeenCalled();
    expect(replays.has('me/d1/t1')).toBe(true);
  });

  it('while the item takes no edits, a draft goes to whoever keeps it, one overtaken too', () => {
    const whileShut = vi.fn();
    const { emit, applyLoaded, toast } = mount({ mayEdit: false, whileShut });
    replays.set('me/d1/t1', draftTab);
    emit({});
    expect(whileShut).toHaveBeenCalledWith(draftTab);
    emit({ kind: 'stale', name: 'Board', tab: storedTab });
    expect(whileShut).toHaveBeenLastCalledWith(storedTab);
    expect(applyLoaded).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('no item, nothing taken', () => {
    const { emit, applyLoaded } = mount({ itemId: null });
    replays.set('me/d1/t1', draftTab);
    emit({});
    expect(applyLoaded).not.toHaveBeenCalled();
  });

  it('a tab edited since its load keeps its edits, and the draft goes with a way to copy it', () => {
    const { emit, applyLoaded, toast, tabsRef } = mount();
    tabsRef.current = [{ ...storedTab, elements: [el('a', 'typed')] }];
    replays.set('me/d1/t1', { ...draftTab, name: 7 as never });
    emit({});
    expect(applyLoaded).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      draftDroppedMessage(null),
      expect.objectContaining({ sticky: true }),
    );
    expect(discarded).toEqual(['me/d1/t1']);
  });

  it('a dropped draft that only renamed its tab names it, with nothing to copy', () => {
    const { emit, toast, tabsRef } = mount();
    tabsRef.current = [{ ...storedTab, elements: [el('a', 'typed')] }];
    replays.set('me/d1/t1', { ...draftTab, name: 'Plan', elements: undefined as never });
    emit({});
    expect(toast.warning).toHaveBeenCalledWith(draftDroppedMessage('Plan'), undefined);
  });

  it('a restored draft with no name says this tab', () => {
    const { emit, toast } = mount();
    replays.set('me/d1/t1', { ...draftTab, name: 7 as never });
    emit({});
    expect(toast.info).toHaveBeenCalledWith(draftRestoredMessage(null));
  });

  it('says when a draft was overtaken, for this item and person only', () => {
    const { emit, toast } = mount();
    emit({ kind: 'stale', name: 'Board', itemId: 'other' });
    emit({ kind: 'stale', name: 'Board', ownerId: 'someone' });
    expect(toast.warning).not.toHaveBeenCalled();
    emit({ kind: 'stale', name: 'Board' });
    expect(toast.warning).toHaveBeenCalledWith(draftDroppedMessage('Board'), undefined);
  });

  it('says a draft dropped before the item id is known, once it is', () => {
    const { hook, props, emit, toast } = mount({ itemId: null });
    emit({ kind: 'stale', name: 'Board' });
    expect(toast.warning).not.toHaveBeenCalled();
    hook.rerender({ ...props, itemId: 'd1' });
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(draftDroppedMessage('Board'), undefined);
    hook.rerender({ ...props, itemId: 'd1', hydrated: false });
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('an overtaken draft can be copied: what it changed, as the editor copies elements', async () => {
    const written: string[] = [];
    const writeText = vi.fn(async (text: string) => void written.push(text));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { emit, toast } = mount();
    emit({ kind: 'stale', name: 'Board', changed: [el('b', 'mine')] });
    const [, options] = toast.warning.mock.calls[0]! as [string, ToastOptions];
    expect(options.action?.label).toBe('Copy Edit');
    options.action!.onSelect();
    expect(written).toEqual([JSON.stringify([el('b', 'mine')])]);
    writeText.mockRejectedValueOnce(new Error('denied'));
    options.action!.onSelect();
    await Promise.resolve();
    vi.unstubAllGlobals();
  });
});

describe('wordsOf', () => {
  it('reads the words of elements, one a line, and nothing that is not words', () => {
    expect(
      wordsOf([
        { id: 'a', type: 'text', label: 'Hello', fill: 'red' },
        { id: 'b', rows: [{ cells: [{ text: 'World' }, { text: ' ' }] }], x: 4, note: null },
      ]),
    ).toBe('Hello\nWorld');
  });
});
