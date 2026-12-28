// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  commentFieldKey,
  hasRefusedComment,
  keepRefusedComment,
  resetRefusedCommentsForTests,
  useRefusedComment,
  useUnsentComment,
  withRefusedWords,
} from './refused-comments';

// Each product's "Comments" spec: a comment the server did not take goes back into its thread's field.
afterEach(resetRefusedCommentsForTests);

describe('refused comments', () => {
  it('wait for their thread’s field, joined, and are handed over once', () => {
    const key = commentFieldKey('el');
    keepRefusedComment(key, { text: 'one', mentions: ['a'] });
    keepRefusedComment(key, { text: 'two', mentions: ['b'] });
    const onBack = vi.fn();
    const field = renderHook(({ k }) => useRefusedComment(k, onBack), {
      initialProps: { k: undefined as string | undefined },
    });
    expect(onBack).not.toHaveBeenCalled();
    field.rerender({ k: key });
    expect(onBack).toHaveBeenCalledExactlyOnceWith({ text: 'one\ntwo', mentions: ['a', 'b'] });
    act(() =>
      keepRefusedComment(commentFieldKey('el', 'r1:c1'), { text: 'a cell’s', mentions: [] }),
    );
    expect(onBack).toHaveBeenCalledTimes(1);
    field.unmount();
    keepRefusedComment(key, { text: 'later', mentions: [] });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('go ahead of what has been typed since', () => {
    expect(withRefusedWords('mine', '')).toBe('mine');
    expect(withRefusedWords('mine', 'more')).toBe('mine\nmore');
  });
});

describe('unsent comments', () => {
  const field = (key: string | undefined, current: string) =>
    renderHook(() =>
      useUnsentComment(key, { current }, (text) => (text.includes('@sam') ? ['sam'] : [])),
    );

  it('wait for their thread’s field when the one they were typed in goes away', async () => {
    field('a', ' half a thought @sam ').unmount();
    await Promise.resolve();
    const onBack = vi.fn();
    renderHook(() => useRefusedComment('a', onBack));
    expect(onBack).toHaveBeenCalledExactlyOnceWith({
      text: 'half a thought @sam',
      mentions: ['sam'],
    });
  });

  it('are not taken by a field on the same thread that is leaving too', async () => {
    const both = renderHook(() => {
      useUnsentComment('a', { current: 'mine' }, () => []);
      useRefusedComment('a', () => {});
    });
    both.unmount();
    await Promise.resolve();
    expect(hasRefusedComment('a')).toBe(true);
  });

  it('are nothing once sent, or with no thread to keep them for', async () => {
    field('a', '').unmount();
    field(undefined, 'words').unmount();
    await Promise.resolve();
    expect(hasRefusedComment('a')).toBe(false);
  });
});
