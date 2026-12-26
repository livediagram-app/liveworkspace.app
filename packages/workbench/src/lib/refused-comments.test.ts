// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  commentFieldKey,
  keepRefusedComment,
  resetRefusedCommentsForTests,
  useRefusedComment,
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
