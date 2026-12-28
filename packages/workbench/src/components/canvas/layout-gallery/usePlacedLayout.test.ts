// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePlacedLayout } from './usePlacedLayout';

const show = (onPage: readonly string[] | null) =>
  renderHook((ids: readonly string[] | null) => usePlacedLayout<'a' | 'b'>(ids), {
    initialProps: onPage,
  });

describe('the layout a gallery marks as placed', () => {
  it('goes with the layout on an undo and comes back on a redo', () => {
    const { result, rerender } = show(['old']);
    expect(result.current[0]).toBeNull();
    act(() => result.current[1]('a'));
    // Placed as pressed, before its elements land.
    expect(result.current[0]).toBe('a');
    rerender(['new-1', 'new-2']);
    expect(result.current[0]).toBe('a');
    rerender(['old']);
    expect(result.current[0]).toBeNull();
    rerender(['new-1', 'new-2']);
    expect(result.current[0]).toBe('a');
  });

  it('stays while some of what it placed is on the page, and moves with the next placing', () => {
    const { result, rerender } = show([]);
    act(() => result.current[1]('a'));
    rerender(['a-1', 'a-2']);
    rerender(['a-2', 'mine']);
    expect(result.current[0]).toBe('a');
    act(() => result.current[1]('b'));
    rerender(['b-1']);
    expect(result.current[0]).toBe('b');
    // Back to the first layout's elements: the second is gone, and the first was not the last placed.
    rerender(['a-2', 'mine']);
    expect(result.current[0]).toBeNull();
  });

  it('keeps the mark where there is no tab to read', () => {
    const { result } = show(null);
    act(() => result.current[1]('a'));
    expect(result.current[0]).toBe('a');
  });
});
