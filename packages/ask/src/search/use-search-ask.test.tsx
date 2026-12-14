// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { ASK_NOT_SET_UP } from '../wire';
import type { SearchAskDoor, SearchAskFound, SearchAskOutcome } from './find';
import { SEARCH_ASK_ANNOUNCE, SEARCH_ASK_PLACEHOLDER, useSearchAsk } from './use-search-ask';

const key = (k: string, shiftKey = false) => {
  const e = { key: k, shiftKey, preventDefault: vi.fn() };
  return e as unknown as KeyboardEvent<HTMLElement> & { preventDefault: ReturnType<typeof vi.fn> };
};

const find = (k: string, number: number): SearchAskFound => ({
  key: k,
  label: k,
  kind: 'Folder',
  number,
  open: vi.fn(),
});

/** A door whose questions the test answers by hand. */
function doorOf(over: Partial<SearchAskDoor> = {}) {
  const calls: {
    question: string;
    onDelta: (t: string) => void;
    signal: AbortSignal;
    settle: (o: SearchAskOutcome) => void;
    fail: () => void;
  }[] = [];
  const door: SearchAskDoor = {
    unavailable: null,
    ask: (question, { onDelta, signal }) =>
      new Promise((resolve, reject) =>
        calls.push({
          question,
          onDelta,
          signal,
          settle: resolve,
          fail: () => reject(new Error('x')),
        }),
      ),
    ...over,
  };
  return { door, calls };
}

const base = {
  label: 'Search',
  placeholder: 'Search…',
  controls: 'results',
  expanded: true,
  activeDescendant: 'opt-0',
};

const flush = () => act(async () => {});

describe('Ask from Search with No AI on', () => {
  it('has no mode, takes no key, and an open one goes back to search; AI back, it returns', () => {
    const { door, calls } = doorOf();
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 2));
    act(() => void result.current.keyDown(key('Tab'), true));
    expect(result.current.mode).toBe('ask');
    act(() => setAiOff(true));
    expect(result.current).toMatchObject({ on: false, mode: 'search', rowShown: false });
    const tab = key('Tab');
    expect(result.current.keyDown(tab, true)).toBe(false);
    expect(tab.preventDefault).not.toHaveBeenCalled();
    expect(result.current.field(base)).toMatchObject({
      'aria-label': 'Search',
      enterKeyHint: 'search',
    });
    act(() => setAiOff(false));
    expect(result.current).toMatchObject({ on: true, rowShown: false, mode: 'ask' });
    expect(calls).toHaveLength(1);
  });
});

describe('Ask from Search without a door', () => {
  it('never shows and takes no key', () => {
    const { result } = renderHook(() => useSearchAsk(null, 'plan', 3));
    expect(result.current.on).toBe(false);
    expect(result.current.rowShown).toBe(false);
    expect(result.current.keyDown(key('Tab'), true)).toBe(false);
    expect(result.current.unavailable).toBeNull();
    expect(result.current.field(base)).toMatchObject({
      'aria-label': 'Search',
      enterKeyHint: 'search',
    });
  });
});

describe('Ask from Search in search mode', () => {
  it('shows the row with words typed; the highlight stays on the first result until ArrowUp', () => {
    const { door } = doorOf();
    const { result, rerender } = renderHook(({ q, n }) => useSearchAsk(door, q, n), {
      initialProps: { q: '', n: 0 },
    });
    expect(result.current.rowShown).toBe(false);
    expect(result.current.keyDown(key('ArrowUp'), true)).toBe(false);
    rerender({ q: ' plan ', n: 2 });
    expect(result.current.rowShown).toBe(true);
    expect(result.current.rowLit).toBe(false);
    expect(result.current.field(base)['aria-activedescendant']).toBe('opt-0');
    // ArrowUp below the first result is the panel's.
    expect(result.current.keyDown(key('ArrowUp'), false)).toBe(false);
    expect(result.current.keyDown(key('Enter'), true)).toBe(false);
    act(() => void result.current.keyDown(key('ArrowUp'), true));
    expect(result.current.rowLit).toBe(true);
    expect(result.current.field(base)['aria-activedescendant']).toBe(result.current.rowId);
    act(() => void result.current.keyDown(key('ArrowUp'), false));
    expect(result.current.rowLit).toBe(true);
    act(() => void result.current.keyDown(key('ArrowDown'), false));
    expect(result.current.rowLit).toBe(false);
    expect(result.current.keyDown(key('ArrowDown'), true)).toBe(false);
    expect(result.current.keyDown(key('x'), true)).toBe(false);
    // New words: the highlight is the first result's again.
    act(() => result.current.lightRow(true));
    rerender({ q: 'plans', n: 2 });
    expect(result.current.rowLit).toBe(false);
  });

  it('lights the row when there are no results, and ArrowDown keeps it', () => {
    const { door } = doorOf();
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 0));
    expect(result.current.rowLit).toBe(true);
    expect(result.current.field({ ...base, expanded: false })['aria-expanded']).toBe(true);
    act(() => void result.current.keyDown(key('ArrowDown'), true));
    expect(result.current.rowLit).toBe(true);
  });

  it('leaves Tab alone with Shift, an empty field or no AI here', () => {
    const { door } = doorOf({ unavailable: 'Sign in to ask AI.' });
    const { result, rerender } = renderHook(({ q }) => useSearchAsk(door, q, 1), {
      initialProps: { q: 'plan' },
    });
    expect(result.current.unavailable).toBe('Sign in to ask AI.');
    expect(result.current.keyDown(key('Tab'), true)).toBe(false);
    act(() => result.current.ask());
    expect(result.current.mode).toBe('search');
    const open = doorOf();
    rerender({ q: '' });
    const { result: r2 } = renderHook(() => useSearchAsk(open.door, 'plan', 1));
    expect(r2.current.keyDown(key('Tab', true), true)).toBe(false);
    const { result: r3 } = renderHook(() => useSearchAsk(open.door, '  ', 1));
    expect(r3.current.keyDown(key('Tab'), true)).toBe(false);
    act(() => r3.current.ask());
    expect(open.calls).toHaveLength(0);
  });
});

describe('Ask from Search asking', () => {
  it('Tab asks the words, the answer streams, ends with its finds, and Enter opens the highlighted one', async () => {
    const { door, calls } = doorOf();
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 2));
    const tab = key('Tab');
    act(() => void result.current.keyDown(tab, true));
    expect(tab.preventDefault).toHaveBeenCalled();
    expect(result.current.mode).toBe('ask');
    expect(result.current.announcement).toBe(SEARCH_ASK_ANNOUNCE.ask);
    expect(result.current.field(base)).toMatchObject({
      'aria-label': 'Ask AI',
      placeholder: SEARCH_ASK_PLACEHOLDER,
      'aria-controls': result.current.listId,
      'aria-expanded': false,
      'aria-activedescendant': undefined,
      enterKeyHint: 'send',
    });
    expect(calls[0]!.question).toBe('plan');
    expect(result.current.turn).toMatchObject({ status: 'asking', text: '' });
    // Enter while it streams asks nothing new.
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(calls).toHaveLength(1);
    act(() => calls[0]!.onDelta('It is '));
    act(() => calls[0]!.onDelta('there.'));
    expect(result.current.turn?.text).toBe('It is there.');
    const a = find('a', 1);
    const b = find('b', 2);
    await act(async () =>
      calls[0]!.settle({ type: 'done', text: 'It is [1][2].', found: [a, b], by: 'Built-In AI' }),
    );
    expect(result.current.turn).toMatchObject({ status: 'done', by: 'Built-In AI' });
    expect(result.current.announcement).toBe(SEARCH_ASK_ANNOUNCE.done(2));
    expect(result.current.field(base)['aria-activedescendant']).toBe(result.current.optionId(0));
    act(() => void result.current.keyDown(key('ArrowDown'), true));
    act(() => void result.current.keyDown(key('ArrowDown'), true));
    expect(result.current.active).toBe(1);
    act(() => void result.current.keyDown(key('ArrowUp'), true));
    act(() => void result.current.keyDown(key('ArrowUp'), true));
    expect(result.current.active).toBe(0);
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(a.open).toHaveBeenCalled();
    act(() => result.current.pick(5));
    expect(result.current.keyDown(key('x'), true)).toBe(false);
    // A piece arriving late, for an answer already ended, changes nothing.
    act(() => calls[0]!.onDelta('late'));
    expect(result.current.turn?.text).toBe('It is [1][2].');
  });

  it('Tab or Shift Tab goes back to search with the words kept; the same words show the answer again', async () => {
    const { door, calls } = doorOf();
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 2));
    act(() => result.current.ask());
    await act(async () => calls[0]!.settle({ type: 'done', text: 'None.', found: [], by: null }));
    expect(result.current.announcement).toBe(SEARCH_ASK_ANNOUNCE.done(0));
    act(() => void result.current.keyDown(key('Tab', true), true));
    expect(result.current.mode).toBe('search');
    expect(result.current.announcement).toBe(SEARCH_ASK_ANNOUNCE.search);
    act(() => void result.current.keyDown(key('Tab'), true));
    expect(result.current.mode).toBe('ask');
    expect(calls).toHaveLength(1);
    act(() => void result.current.keyDown(key('Tab'), true));
    expect(result.current.mode).toBe('search');
  });

  it('Enter asks again once the words change, stopping the answer on its way', async () => {
    const { door, calls } = doorOf();
    const { result, rerender } = renderHook(({ q }) => useSearchAsk(door, q, 1), {
      initialProps: { q: 'plan' },
    });
    act(() => result.current.ask());
    rerender({ q: 'plans' });
    expect(result.current.fresh).toBe(true);
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(calls[1]!.question).toBe('plans');
    // The first one's end comes after it was stopped: nothing changes.
    await act(async () => calls[0]!.settle({ type: 'done', text: 'Old.', found: [], by: null }));
    expect(result.current.turn).toMatchObject({ question: 'plans', status: 'asking' });
    await act(async () => calls[1]!.fail());
    expect(result.current.turn?.status).toBe('asking');
  });

  it('says a failure, and a server with no AI keeps saying so on the row', async () => {
    const { door, calls } = doorOf();
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 1));
    act(() => result.current.ask());
    await act(async () =>
      calls[0]!.settle({ type: 'error', kind: 'ask_built_in_limit', message: 'Used.' }),
    );
    expect(result.current.turn).toMatchObject({ status: 'failed', message: 'Used.' });
    expect(result.current.announcement).toBe('Used.');
    expect(result.current.unavailable).toBeNull();
    // A failed question is asked again on Enter.
    act(() => void result.current.keyDown(key('Enter'), true));
    await act(async () =>
      calls[1]!.settle({ type: 'error', kind: 'ask_unavailable', message: ASK_NOT_SET_UP }),
    );
    expect(result.current.unavailable).toBe(ASK_NOT_SET_UP);
  });

  it('carries the conversation on where the host has Open in Ask', async () => {
    const openInAsk = vi.fn();
    const { door, calls } = doorOf({ openInAsk });
    const { result } = renderHook(() => useSearchAsk(door, 'plan', 1));
    expect(result.current.openInAsk).toBeNull();
    act(() => result.current.ask());
    await act(async () =>
      calls[0]!.settle({ type: 'done', text: 'A [1].', found: [find('p', 1)], by: null }),
    );
    expect(result.current.openInAsk).toBe(openInAsk);
    act(() => void result.current.keyDown(key('ArrowDown'), true));
    act(() => void result.current.keyDown(key('ArrowDown'), true));
    expect(result.current.active).toBe(1);
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(openInAsk).toHaveBeenCalled();
  });

  it('the toggle goes to Ask AI (asking words typed) and back', async () => {
    const { door, calls } = doorOf();
    const { result, rerender } = renderHook(({ q }) => useSearchAsk(door, q, 1), {
      initialProps: { q: '' },
    });
    act(() => result.current.toggle());
    expect(result.current.mode).toBe('ask');
    expect(calls).toHaveLength(0);
    act(() => result.current.toggle());
    expect(result.current.mode).toBe('search');
    rerender({ q: 'plan' });
    act(() => result.current.toggle());
    expect(calls).toHaveLength(1);
    // Enter in Ask AI with an empty field asks nothing.
    rerender({ q: '' });
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(calls).toHaveLength(1);
    await flush();
  });

  it('stops the answer on its way when the panel closes', () => {
    const { door, calls } = doorOf();
    const { result, unmount } = renderHook(() => useSearchAsk(door, 'plan', 1));
    act(() => void result.current.keyDown(key('Enter'), true));
    act(() => void result.current.keyDown(key('ArrowUp'), true));
    act(() => void result.current.keyDown(key('Enter'), true));
    expect(calls).toHaveLength(1);
    unmount();
    expect(calls[0]!.signal.aborted).toBe(true);
  });
});
