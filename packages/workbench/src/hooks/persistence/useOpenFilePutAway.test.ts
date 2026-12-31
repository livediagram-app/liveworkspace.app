// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOpenFilePutAway } from './useOpenFilePutAway';

// one-explorer.md "Put away while open in an embed" (Work Tracker 2121): an embed never leaves for the Explorer.
const assign = vi.fn();
beforeEach(() => {
  vi.stubGlobal('location', { ...window.location, assign });
});
afterEach(() => {
  vi.unstubAllGlobals();
  assign.mockReset();
  window.sessionStorage.clear();
});

const mount = (embed: boolean) =>
  renderHook(({ trashed }) => useOpenFilePutAway({ app: 'liveplanner', embed, trashed }), {
    initialProps: { trashed: false },
  });

describe('an open file put away elsewhere', () => {
  it.each([true, false])(
    'keeps an embed in place when archived (in its space: %s), handing nothing over',
    (inItsSpace) => {
      const { result } = mount(true);
      expect(result.current.unavailable).toBe(false);
      act(() => result.current.archivedElsewhere({ id: 'p1', title: 'Secret plan' }, inItsSpace));
      expect(result.current.unavailable).toBe(true);
      expect(assign).not.toHaveBeenCalled();
      expect(window.sessionStorage.length).toBe(0);
    },
  );

  it('keeps an embed in place when deleted', () => {
    const { result, rerender } = mount(true);
    rerender({ trashed: true });
    expect(result.current.unavailable).toBe(true);
    expect(assign).not.toHaveBeenCalled();
  });

  it('leaves the full editor for the Explorer when archived, as its reader stands', () => {
    const { result } = mount(false);
    act(() => result.current.archivedElsewhere({ id: 'p1', title: 'Plan' }, true));
    expect(assign).toHaveBeenLastCalledWith('/explorer?archived=p1&title=Plan');
    act(() => result.current.archivedElsewhere({ id: 'p1', title: 'Plan' }, false));
    expect(assign).toHaveBeenLastCalledWith('/explorer?ended=archived');
    expect(result.current.unavailable).toBe(false);
  });

  it('leaves the full editor its deleted card', () => {
    const { result, rerender } = mount(false);
    rerender({ trashed: true });
    expect(result.current.unavailable).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });
});
