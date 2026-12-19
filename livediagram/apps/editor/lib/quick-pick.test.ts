// @vitest-environment jsdom
// Quick Pick's memory (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923).
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  forgetPick,
  isQuickPickMode,
  notePick,
  QUICK_PICK_REMOVED_MAX,
  QUICK_PICK_SLOTS,
  QUICK_PICK_STARTERS,
  quickPickIds,
  quickPickKey,
  quickPickRemovedKey,
  readQuickPicks,
  readRemovedPicks,
  rememberPick,
  removePick,
  resetQuickPicks,
  useQuickPicks,
  useRemovedPicks,
} from './quick-pick';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  resetQuickPicks();
});

const ALL = new Set([
  'shapes:square',
  'shapes:circle',
  'shapes:diamond',
  'tools:arrow',
  'tools:shape-pen',
  'tools:sticky',
  'tools:text',
  'shapes:star',
]);

describe('rememberPick', () => {
  it('puts the newest first, never twice, and drops the one used longest ago past five', () => {
    expect(rememberPick([], 'a')).toEqual(['a']);
    expect(rememberPick(['a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
    // Already there: moved to the front, nothing dropped.
    expect(rememberPick(['a', 'b', 'c', 'd', 'e'], 'c')).toEqual(['c', 'a', 'b', 'd', 'e']);
    // Full: the oldest goes.
    expect(rememberPick(['a', 'b', 'c', 'd', 'e'], 'f')).toEqual(['f', 'a', 'b', 'c', 'd']);
    expect(QUICK_PICK_SLOTS).toBe(5);
  });
});

describe('quickPickIds', () => {
  it('shows the starters with nothing used, in order', () => {
    expect(quickPickIds([], QUICK_PICK_STARTERS.diagram, ALL)).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:shape-pen',
    ]);
    expect(QUICK_PICK_STARTERS.workshop).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:sticky',
    ]);
  });

  it('puts the recents ahead of the starters, never one twice, five at most', () => {
    expect(quickPickIds(['tools:text', 'shapes:circle'], QUICK_PICK_STARTERS.diagram, ALL)).toEqual(
      ['tools:text', 'shapes:circle', 'shapes:square', 'shapes:diamond', 'tools:arrow'],
    );
  });

  it('skips what the palette does not offer, recents and starters alike, filling from what it does', () => {
    const noPen = new Set([...ALL].filter((id) => id !== 'tools:shape-pen'));
    expect(quickPickIds(['bpmn:task'], QUICK_PICK_STARTERS.diagram, noPen)).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:sticky',
    ]);
    // A palette of fewer than five shows fewer.
    expect(quickPickIds([], QUICK_PICK_STARTERS.diagram, new Set(['tools:text']))).toEqual([
      'tools:text',
    ]);
  });
});

describe('the store', () => {
  it('knows which modes have Quick Pick', () => {
    expect(isQuickPickMode('diagram')).toBe(true);
    expect(isQuickPickMode('workshop')).toBe(true);
    expect(isQuickPickMode('draw')).toBe(false);
  });

  it('keeps each mode’s recents under its own key, across a reload', () => {
    notePick('diagram', 'shapes:star');
    notePick('diagram', 'tools:text');
    notePick('workshop', 'tools:sticky');
    expect(JSON.parse(localStorage.getItem(quickPickKey('diagram'))!)).toEqual([
      'tools:text',
      'shapes:star',
    ]);
    // A reload reads storage afresh.
    resetQuickPicks();
    expect(readQuickPicks('diagram')).toEqual(['tools:text', 'shapes:star']);
    expect(readQuickPicks('workshop')).toEqual(['tools:sticky']);
  });

  it('reads a garbled or refused storage as nothing used, and keeps a use for the page when it cannot write', () => {
    localStorage.setItem(quickPickKey('diagram'), '{not json');
    expect(readQuickPicks('diagram')).toEqual([]);
    resetQuickPicks();
    localStorage.setItem(quickPickKey('diagram'), JSON.stringify(['a', 3, 'b']));
    expect(readQuickPicks('diagram')).toEqual(['a', 'b']);
    resetQuickPicks();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('refused');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('refused');
    });
    expect(readQuickPicks('workshop')).toEqual([]);
    notePick('workshop', 'tools:text');
    expect(readQuickPicks('workshop')).toEqual(['tools:text']);
  });

  it('tells its subscribers of a use, and of another tab’s', () => {
    const { result } = renderHook(() => useQuickPicks('diagram'));
    expect(result.current).toEqual([]);
    act(() => notePick('diagram', 'shapes:star'));
    expect(result.current).toEqual(['shapes:star']);
    // The same tile again first: nothing changes.
    const before = result.current;
    act(() => notePick('diagram', 'shapes:star'));
    expect(result.current).toBe(before);
    // Another tab wrote its own.
    localStorage.setItem(quickPickKey('diagram'), JSON.stringify(['tools:text']));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: quickPickKey('diagram') }));
    });
    expect(result.current).toEqual(['tools:text']);
    // Another key is none of its business.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    });
    expect(result.current).toEqual(['tools:text']);
  });
});

// Remove From Quick Pick (Work Tracker 1986).
describe('removing a pick', () => {
  it('keeps a removed recent or starter out of the slots, filling from what the palette offers', () => {
    const offered = new Set([...ALL]);
    expect(
      quickPickIds(
        ['tools:text'],
        QUICK_PICK_STARTERS.diagram,
        offered,
        new Set(['tools:text', 'shapes:square']),
      ),
    ).toEqual([
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:shape-pen',
      'tools:sticky',
    ]);
    expect(forgetPick(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  it('drops it from the recents, keeps it removed across a reload, and a use brings it back first', () => {
    notePick('diagram', 'shapes:star');
    notePick('diagram', 'tools:text');
    removePick('diagram', 'shapes:star');
    removePick('diagram', 'shapes:square');
    expect(readQuickPicks('diagram')).toEqual(['tools:text']);
    expect(JSON.parse(localStorage.getItem(quickPickRemovedKey('diagram'))!)).toEqual([
      'shapes:square',
      'shapes:star',
    ]);
    resetQuickPicks();
    expect(readRemovedPicks('diagram')).toEqual(['shapes:square', 'shapes:star']);
    // Another mode's are its own.
    expect(readRemovedPicks('workshop')).toEqual([]);
    notePick('diagram', 'shapes:star');
    expect(readQuickPicks('diagram')).toEqual(['shapes:star', 'tools:text']);
    expect(readRemovedPicks('diagram')).toEqual(['shapes:square']);
  });

  it('brings back one already first in the recents', () => {
    notePick('diagram', 'tools:text');
    localStorage.setItem(quickPickRemovedKey('diagram'), JSON.stringify(['tools:text']));
    resetQuickPicks();
    notePick('diagram', 'tools:text');
    expect(readRemovedPicks('diagram')).toEqual([]);
  });

  it('keeps at most its cap, the newest first, and removing one twice keeps it once', () => {
    for (let i = 0; i < QUICK_PICK_REMOVED_MAX + 5; i++) removePick('diagram', `tile:${i}`);
    removePick('diagram', `tile:${QUICK_PICK_REMOVED_MAX + 4}`);
    const removed = readRemovedPicks('diagram');
    expect(removed).toHaveLength(QUICK_PICK_REMOVED_MAX);
    expect(removed[0]).toBe(`tile:${QUICK_PICK_REMOVED_MAX + 4}`);
  });

  it('tells its subscribers, and reads another tab’s removal', () => {
    const { result } = renderHook(() => useRemovedPicks('diagram'));
    expect(result.current).toEqual([]);
    act(() => removePick('diagram', 'shapes:circle'));
    expect(result.current).toEqual(['shapes:circle']);
    localStorage.setItem(quickPickRemovedKey('diagram'), JSON.stringify(['tools:arrow']));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: quickPickRemovedKey('diagram') }));
    });
    expect(result.current).toEqual(['tools:arrow']);
  });
});
